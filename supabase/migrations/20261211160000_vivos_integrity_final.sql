begin;

alter table public.vivos
  add column if not exists idempotency_key text;

create unique index if not exists vivos_idempotencia_unica
  on public.vivos (created_by, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.vivos_bolsa_item_intentos (
  id uuid primary key default gen_random_uuid(),
  added_by uuid not null references auth.users(id),
  idempotency_key text not null,
  item_id uuid references public.vivos_bolsa_items(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (added_by, idempotency_key)
);

create or replace function public.vivos_crear_vivo(
  p_nombre text,
  p_fecha date,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  perform public.vivos_require_role(array['admin']);

  if btrim(coalesce(p_nombre, '')) = '' then
    raise exception 'Ingresá el nombre del vivo.';
  end if;
  if btrim(coalesce(p_idempotency_key, '')) = '' then
    raise exception 'Falta la clave de identificación del vivo.';
  end if;

  select id into v_id
  from public.vivos
  where created_by = auth.uid()
    and idempotency_key = p_idempotency_key;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.vivos (
    nombre,
    fecha,
    idempotency_key,
    created_by
  ) values (
    btrim(p_nombre),
    coalesce(p_fecha, current_date),
    p_idempotency_key,
    auth.uid()
  )
  returning id into v_id;

  perform public.vivos_audit(
    'vivos',
    v_id,
    'creado',
    null,
    jsonb_build_object('nombre', p_nombre, 'fecha', p_fecha)
  );

  return v_id;
end;
$$;

create or replace function public.vivos_agregar_item(
  p_bolsa_id uuid,
  p_articulo_id uuid,
  p_cantidad integer,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item_id uuid;
  v_bolsa_estado text;
  v_articulo record;
  v_promo record;
  v_unitario bigint;
  v_combo_cantidad integer;
  v_combo_precio bigint;
  v_cantidad_total integer;
  v_subtotal bigint;
  v_intento_id uuid;
  v_existing_unitario bigint;
  v_existing_combo_cantidad integer;
  v_existing_combo_precio bigint;
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  if p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero.';
  end if;
  if btrim(coalesce(p_idempotency_key, '')) = '' then
    raise exception 'Falta la clave de identificación del ítem.';
  end if;

  insert into public.vivos_bolsa_item_intentos (
    added_by,
    idempotency_key
  ) values (
    auth.uid(),
    p_idempotency_key
  )
  on conflict (added_by, idempotency_key) do nothing
  returning id into v_intento_id;

  if v_intento_id is null then
    select item_id into v_item_id
    from public.vivos_bolsa_item_intentos
    where added_by = auth.uid()
      and idempotency_key = p_idempotency_key;

    if v_item_id is null then
      raise exception 'El ítem se está procesando. Intentá nuevamente.';
    end if;
    return v_item_id;
  end if;

  select estado into v_bolsa_estado
  from public.vivos_bolsas
  where id = p_bolsa_id
  for update;

  if v_bolsa_estado is null then
    raise exception 'No se encontró la bolsa.';
  end if;
  if v_bolsa_estado <> 'abierta' then
    raise exception 'Solo se pueden cargar ítems en bolsas abiertas.';
  end if;

  select id, nombre, codigo, precio_lista, precio_promocional, activo
  into v_articulo
  from public.articulos
  where id = p_articulo_id;

  if v_articulo.id is null or not v_articulo.activo then
    raise exception 'El artículo no existe o está inactivo.';
  end if;

  select id, cantidad_combo, precio_combo
  into v_promo
  from public.vivos_promos
  where articulo_id = p_articulo_id
    and activa
  limit 1;

  v_unitario := coalesce(v_articulo.precio_promocional, v_articulo.precio_lista);
  v_combo_cantidad := v_promo.cantidad_combo;
  v_combo_precio := v_promo.precio_combo;

  select id, cantidad, precio_unitario, combo_cantidad, combo_precio
  into
    v_item_id,
    v_cantidad_total,
    v_existing_unitario,
    v_existing_combo_cantidad,
    v_existing_combo_precio
  from public.vivos_bolsa_items
  where bolsa_id = p_bolsa_id
    and articulo_id = p_articulo_id
  for update;

  if v_item_id is not null then
    v_unitario := v_existing_unitario;
    v_combo_cantidad := v_existing_combo_cantidad;
    v_combo_precio := v_existing_combo_precio;
    v_cantidad_total := v_cantidad_total + p_cantidad;
    v_subtotal := public.vivos_calcular_subtotal(
      v_cantidad_total,
      v_unitario,
      v_combo_cantidad,
      v_combo_precio
    );

    update public.vivos_bolsa_items
    set
      cantidad = v_cantidad_total,
      subtotal = v_subtotal
    where id = v_item_id;
  else
    v_cantidad_total := p_cantidad;
    v_subtotal := public.vivos_calcular_subtotal(
      v_cantidad_total,
      v_unitario,
      v_combo_cantidad,
      v_combo_precio
    );

    insert into public.vivos_bolsa_items (
      bolsa_id,
      articulo_id,
      cantidad,
      precio_unitario,
      combo_cantidad,
      combo_precio,
      subtotal,
      added_by
    ) values (
      p_bolsa_id,
      p_articulo_id,
      v_cantidad_total,
      v_unitario,
      v_combo_cantidad,
      v_combo_precio,
      v_subtotal,
      auth.uid()
    )
    returning id into v_item_id;
  end if;

  perform public.vivos_recalcular_bolsa(p_bolsa_id);

  perform public.vivos_audit(
    'vivos_bolsa_items',
    v_item_id,
    'agregado',
    null,
    jsonb_build_object(
      'bolsa_id', p_bolsa_id,
      'articulo_id', p_articulo_id,
      'cantidad', v_cantidad_total,
      'subtotal', v_subtotal
    )
  );

  update public.vivos_bolsa_item_intentos
  set item_id = v_item_id
  where id = v_intento_id;

  return v_item_id;
end;
$$;

create or replace function public.vivos_cerrar_bolsa(p_bolsa_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb;
  v_estado_pago text;
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  select to_jsonb(b) into v_antes
  from public.vivos_bolsas b
  where id = p_bolsa_id
    and estado = 'abierta'
  for update;

  if v_antes is null then
    raise exception 'La bolsa no existe o ya fue cerrada.';
  end if;
  if not exists (
    select 1
    from public.vivos_bolsa_items
    where bolsa_id = p_bolsa_id
  ) then
    raise exception 'No se puede cerrar una bolsa sin ítems.';
  end if;

  update public.vivos_bolsas
  set
    estado = case when estado_pago = 'pagada' then 'pagada' else 'cerrada' end,
    cerrada_at = now(),
    cerrada_by = auth.uid()
  where id = p_bolsa_id;

  select estado_pago into v_estado_pago
  from public.vivos_bolsas
  where id = p_bolsa_id;

  if v_estado_pago = 'pagada' then
    perform public.vivos_generar_orden(p_bolsa_id);
  end if;

  perform public.vivos_audit(
    'vivos_bolsas',
    p_bolsa_id,
    'cerrada',
    v_antes,
    jsonb_build_object(
      'estado', case when v_estado_pago = 'pagada' then 'pagada' else 'cerrada' end
    )
  );
end;
$$;

drop policy if exists "Usuarios autenticados pueden consultar vivos" on public.vivos;
drop policy if exists "Usuarios autenticados pueden consultar configuración" on public.vivos_configuracion;
drop policy if exists "Usuarios autenticados pueden consultar promos" on public.vivos_promos;
drop policy if exists "Usuarios autenticados pueden consultar bolsas" on public.vivos_bolsas;
drop policy if exists "Usuarios autenticados pueden consultar ítems" on public.vivos_bolsa_items;
drop policy if exists "Usuarios autenticados pueden consultar pagos" on public.vivos_pagos;
drop policy if exists "Usuarios autenticados pueden consultar órdenes" on public.vivos_ordenes;
drop policy if exists "Usuarios autenticados pueden consultar ítems de órdenes" on public.vivos_orden_items;
drop policy if exists "Usuarios autenticados pueden consultar auditoría" on public.vivos_auditoria;

create policy "Admin y operador pueden consultar vivos"
on public.vivos for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar configuración"
on public.vivos_configuracion for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar promos"
on public.vivos_promos for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar bolsas"
on public.vivos_bolsas for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar ítems"
on public.vivos_bolsa_items for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar pagos"
on public.vivos_pagos for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar órdenes"
on public.vivos_ordenes for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar ítems de órdenes"
on public.vivos_orden_items for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

create policy "Admin y operador pueden consultar auditoría"
on public.vivos_auditoria for select to authenticated
using (public.vivos_current_role() = any(array['admin'::text, 'operador'::text]));

commit;
