begin;

create or replace function public.vivos_registrar_pago(
  p_bolsa_id uuid,
  p_monto bigint,
  p_metodo text,
  p_referencia text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pago_id uuid;
  v_estado text;
begin
  perform public.vivos_require_role(array['admin']);

  if p_monto <= 0 then
    raise exception 'El monto debe ser mayor a cero.';
  end if;
  if p_metodo not in ('transferencia', 'efectivo', 'otro') then
    raise exception 'Método de pago inválido.';
  end if;

  select id into v_pago_id
  from public.vivos_pagos
  where registrado_por = auth.uid()
    and idempotency_key = p_idempotency_key;

  if v_pago_id is not null then
    return v_pago_id;
  end if;

  select estado into v_estado
  from public.vivos_bolsas
  where id = p_bolsa_id
  for update;

  if v_estado is null then
    raise exception 'No se encontró la bolsa.';
  end if;
  if v_estado not in ('cerrada', 'armada') then
    raise exception 'La bolsa debe estar cerrada o armada para registrar pagos.';
  end if;

  insert into public.vivos_pagos (
    vivo_id,
    bolsa_id,
    usuario_tiktok,
    tipo,
    monto,
    metodo,
    referencia,
    estado,
    idempotency_key,
    registrado_por
  )
  select
    b.vivo_id,
    b.id,
    b.usuario_tiktok,
    'pago',
    p_monto,
    p_metodo,
    nullif(btrim(coalesce(p_referencia, '')), ''),
    'aplicado',
    p_idempotency_key,
    auth.uid()
  from public.vivos_bolsas b
  where b.id = p_bolsa_id
  returning id into v_pago_id;

  perform public.vivos_recalcular_bolsa(p_bolsa_id);

  select estado_pago into v_estado
  from public.vivos_bolsas
  where id = p_bolsa_id;

  if v_estado = 'pagada' then
    perform public.vivos_generar_orden(p_bolsa_id);
  end if;

  perform public.vivos_audit(
    'vivos_pagos',
    v_pago_id,
    'registrado',
    null,
    jsonb_build_object('bolsa_id', p_bolsa_id, 'monto', p_monto, 'metodo', p_metodo)
  );

  return v_pago_id;
end;
$$;

create or replace function public.vivos_marcar_pagada(
  p_bolsa_id uuid,
  p_metodo text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo bigint;
  v_pago_id uuid;
begin
  perform public.vivos_require_role(array['admin']);

  select greatest(total - pagado_total, 0)
  into v_saldo
  from public.vivos_bolsas
  where id = p_bolsa_id
    and estado in ('cerrada', 'armada')
  for update;

  if v_saldo is null then
    raise exception 'La bolsa no existe o no está disponible para cobrar.';
  end if;
  if v_saldo = 0 then
    raise exception 'La bolsa ya está cubierta.';
  end if;

  v_pago_id := public.vivos_registrar_pago(
    p_bolsa_id,
    v_saldo,
    p_metodo,
    'Pago completo',
    p_idempotency_key
  );

  return v_pago_id;
end;
$$;

create or replace function public.vivos_marcar_item_armado(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bolsa_id uuid;
  v_bolsa_estado text;
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  select i.bolsa_id, b.estado
  into v_bolsa_id, v_bolsa_estado
  from public.vivos_bolsa_items i
  join public.vivos_bolsas b on b.id = i.bolsa_id
  where i.id = p_item_id
    and b.estado in ('cerrada', 'pagada', 'armada')
  for update of i;

  if v_bolsa_id is null then
    raise exception 'Solo se pueden armar ítems de bolsas cerradas o pagadas.';
  end if;

  update public.vivos_bolsa_items
  set armado = true, armado_at = now(), armado_by = auth.uid()
  where id = p_item_id;

  if not exists (
    select 1
    from public.vivos_bolsa_items
    where bolsa_id = v_bolsa_id
      and not armado
  ) then
    update public.vivos_bolsas
    set estado = 'armada'
    where id = v_bolsa_id
      and estado in ('cerrada', 'pagada');

    update public.vivos_ordenes
    set estado = 'armada'
    where bolsa_id = v_bolsa_id;
  end if;
end;
$$;

create or replace function public.vivos_registrar_envio(
  p_bolsa_id uuid,
  p_datos_envio text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb;
begin
  perform public.vivos_require_role(array['admin']);

  if btrim(coalesce(p_datos_envio, '')) = '' then
    raise exception 'Ingresá los datos de envío o retiro.';
  end if;

  select to_jsonb(b) into v_antes
  from public.vivos_bolsas b
  where id = p_bolsa_id
    and estado = 'armada'
    and estado_pago = 'pagada'
  for update;

  if v_antes is null then
    raise exception 'La bolsa debe estar armada y pagada.';
  end if;

  update public.vivos_bolsas
  set
    estado = 'enviada',
    datos_envio = btrim(p_datos_envio),
    enviada_at = now(),
    enviada_by = auth.uid()
  where id = p_bolsa_id;

  update public.vivos_ordenes
  set estado = 'enviada'
  where bolsa_id = p_bolsa_id;

  perform public.vivos_audit(
    'vivos_bolsas',
    p_bolsa_id,
    'enviada',
    v_antes,
    jsonb_build_object('estado', 'enviada', 'datos_envio', btrim(p_datos_envio))
  );
end;
$$;

commit;
