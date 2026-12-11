begin;

create or replace function public.vivos_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger vivos_updated_at before update on public.vivos
for each row execute function public.vivos_set_updated_at();

create trigger vivos_promos_updated_at before update on public.vivos_promos
for each row execute function public.vivos_set_updated_at();

create trigger vivos_bolsas_updated_at before update on public.vivos_bolsas
for each row execute function public.vivos_set_updated_at();

create trigger vivos_bolsa_items_updated_at before update on public.vivos_bolsa_items
for each row execute function public.vivos_set_updated_at();

create trigger vivos_ordenes_updated_at before update on public.vivos_ordenes
for each row execute function public.vivos_set_updated_at();

create or replace function public.vivos_current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role::text
  from public.profiles p
  where p.id = auth.uid()
  limit 1;
$$;

create or replace function public.vivos_require_role(p_roles text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Iniciá sesión para continuar.';
  end if;
  if not (public.vivos_current_role() = any(p_roles)) then
    raise exception 'No tenés permisos para realizar esta acción.';
  end if;
end;
$$;

create or replace function public.vivos_audit(
  p_entidad text,
  p_entidad_id uuid,
  p_accion text,
  p_antes jsonb,
  p_despues jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.vivos_auditoria (
    entidad,
    entidad_id,
    accion,
    datos_antes,
    datos_despues,
    usuario
  ) values (
    p_entidad,
    p_entidad_id,
    p_accion,
    p_antes,
    p_despues,
    auth.uid()
  );
end;
$$;

create or replace function public.vivos_calcular_subtotal(
  p_cantidad integer,
  p_precio_unitario bigint,
  p_combo_cantidad integer,
  p_combo_precio bigint
)
returns bigint
language sql
immutable
set search_path = public
as $$
  select case
    when p_combo_cantidad is null or p_combo_precio is null then p_cantidad * p_precio_unitario
    else
      (p_cantidad / p_combo_cantidad) * p_combo_precio
      + (p_cantidad % p_combo_cantidad) * p_precio_unitario
  end;
$$;

create or replace function public.vivos_recalcular_bolsa(p_bolsa_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total bigint;
  v_pagado bigint;
  v_saldo bigint;
  v_estado_pago text;
begin
  select coalesce(sum(subtotal), 0)
  into v_total
  from public.vivos_bolsa_items
  where bolsa_id = p_bolsa_id;

  select coalesce(sum(monto), 0)
  into v_pagado
  from public.vivos_pagos
  where bolsa_id = p_bolsa_id
    and estado = 'aplicado'
    and anulado_at is null;

  v_saldo := greatest(v_total - v_pagado, 0);

  if v_pagado >= v_total then
    v_estado_pago := 'pagada';
  elsif v_pagado > 0 then
    v_estado_pago := 'parcial';
  else
    v_estado_pago := 'pendiente';
  end if;

  update public.vivos_bolsas
  set
    total = v_total,
    pagado_total = v_pagado,
    saldo_a_favor = greatest(v_pagado - v_total, 0),
    estado_pago = v_estado_pago
  where id = p_bolsa_id;
end;
$$;

create or replace function public.vivos_generar_orden(p_bolsa_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_orden_id uuid;
  v_numero text;
  v_estado text;
begin
  select id into v_orden_id
  from public.vivos_ordenes
  where bolsa_id = p_bolsa_id;

  if v_orden_id is not null then
    return v_orden_id;
  end if;

  select estado into v_estado
  from public.vivos_bolsas
  where id = p_bolsa_id;

  if v_estado <> 'pagada' then
    raise exception 'La bolsa debe estar pagada para generar la orden.';
  end if;

  v_numero := 'VP-' || extract(year from now())::text || '-' ||
    lpad(nextval('public.vivos_ordenes_numero_seq')::text, 6, '0');

  insert into public.vivos_ordenes (
    numero,
    bolsa_id,
    generated_by
  ) values (
    v_numero,
    p_bolsa_id,
    auth.uid()
  )
  returning id into v_orden_id;

  insert into public.vivos_orden_items (
    orden_id,
    articulo_id,
    nombre_articulo,
    codigo_articulo,
    cantidad,
    precio_unitario,
    combo_cantidad,
    combo_precio,
    subtotal
  )
  select
    v_orden_id,
    i.articulo_id,
    a.nombre,
    a.codigo,
    i.cantidad,
    i.precio_unitario,
    i.combo_cantidad,
    i.combo_precio,
    i.subtotal
  from public.vivos_bolsa_items i
  join public.articulos a on a.id = i.articulo_id
  where i.bolsa_id = p_bolsa_id;

  perform public.vivos_audit(
    'vivos_ordenes',
    v_orden_id,
    'generada',
    null,
    jsonb_build_object('bolsa_id', p_bolsa_id, 'numero', v_numero)
  );

  return v_orden_id;
end;
$$;


select routine_name from information_schema.routines where routine_schema = 'public' and routine_name like 'vivos_%' order by routine_name;

commit;

