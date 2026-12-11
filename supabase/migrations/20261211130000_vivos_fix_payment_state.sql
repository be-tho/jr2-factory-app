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
  if v_estado <> 'cerrada' then
    raise exception 'La bolsa debe estar cerrada para registrar pagos.';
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
    update public.vivos_bolsas
    set estado = 'pagada'
    where id = p_bolsa_id;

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

commit;
