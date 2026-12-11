begin;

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

  select id into v_id
  from public.vivos
  where created_by = auth.uid()
    and nombre = btrim(p_nombre)
    and fecha = p_fecha;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.vivos (nombre, fecha, created_by)
  values (btrim(p_nombre), coalesce(p_fecha, current_date), auth.uid())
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

create or replace function public.vivos_cerrar_vivo(p_vivo_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb;
begin
  perform public.vivos_require_role(array['admin']);

  select to_jsonb(v) into v_antes
  from public.vivos v
  where id = p_vivo_id
  for update;

  if v_antes is null then
    raise exception 'No se encontró el vivo.';
  end if;

  update public.vivos
  set estado = 'cerrado'
  where id = p_vivo_id
    and estado = 'abierto';

  perform public.vivos_audit('vivos', p_vivo_id, 'cerrado', v_antes,
    jsonb_build_object('estado', 'cerrado'));
end;
$$;

create or replace function public.vivos_registrar_sena(
  p_vivo_id uuid,
  p_usuario_tiktok text,
  p_monto bigint,
  p_metodo text,
  p_referencia text,
  p_clienta_nombre text,
  p_telefono text,
  p_direccion text,
  p_notas text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pago_id uuid;
  v_bolsa_id uuid;
  v_sena_minima bigint;
  v_acumulado bigint;
  v_usuario text;
begin
  perform public.vivos_require_role(array['admin']);

  v_usuario := lower(btrim(coalesce(p_usuario_tiktok, '')));
  if v_usuario = '' then
    raise exception 'Ingresá el usuario de TikTok.';
  end if;
  if p_monto <= 0 then
    raise exception 'El monto de la seña debe ser mayor a cero.';
  end if;
  if p_metodo not in ('transferencia', 'efectivo', 'otro') then
    raise exception 'Método de pago inválido.';
  end if;

  select id into v_pago_id
  from public.vivos_pagos
  where registrado_por = auth.uid()
    and idempotency_key = p_idempotency_key;

  if v_pago_id is not null then
    select bolsa_id into v_bolsa_id
    from public.vivos_pagos
    where id = v_pago_id;
    return v_bolsa_id;
  end if;

  if not exists (
    select 1 from public.vivos
    where id = p_vivo_id and estado = 'abierto'
  ) then
    raise exception 'El vivo está cerrado.';
  end if;

  if exists (
    select 1
    from public.vivos_bolsas
    where vivo_id = p_vivo_id
      and lower(usuario_tiktok) = v_usuario
      and estado in ('abierta', 'cerrada', 'pagada', 'armada')
  ) then
    raise exception 'Esta clienta ya tiene una bolsa activa en este vivo.';
  end if;

  select valor into v_sena_minima
  from public.vivos_configuracion
  where clave = 'monto_sena_apertura';

  insert into public.vivos_pagos (
    vivo_id,
    usuario_tiktok,
    tipo,
    monto,
    metodo,
    referencia,
    idempotency_key,
    registrado_por
  ) values (
    p_vivo_id,
    v_usuario,
    'sena',
    p_monto,
    p_metodo,
    nullif(btrim(coalesce(p_referencia, '')), ''),
    p_idempotency_key,
    auth.uid()
  )
  returning id into v_pago_id;

  select coalesce(sum(monto), 0)
  into v_acumulado
  from public.vivos_pagos
  where vivo_id = p_vivo_id
    and lower(usuario_tiktok) = v_usuario
    and tipo = 'sena'
    and estado = 'provisional'
    and anulado_at is null;

  if v_acumulado < v_sena_minima then
    perform public.vivos_audit(
      'vivos_pagos',
      v_pago_id,
      'sena_provisional',
      null,
      jsonb_build_object('monto', p_monto, 'acumulado', v_acumulado, 'minimo', v_sena_minima)
    );
    return null;
  end if;

  insert into public.vivos_bolsas (
    vivo_id,
    usuario_tiktok,
    clienta_nombre,
    telefono,
    direccion,
    notas,
    sena_requerida,
    pagado_total,
    created_by
  ) values (
    p_vivo_id,
    v_usuario,
    nullif(btrim(coalesce(p_clienta_nombre, '')), ''),
    nullif(btrim(coalesce(p_telefono, '')), ''),
    nullif(btrim(coalesce(p_direccion, '')), ''),
    nullif(btrim(coalesce(p_notas, '')), ''),
    v_sena_minima,
    v_acumulado,
    auth.uid()
  )
  returning id into v_bolsa_id;

  update public.vivos_pagos
  set bolsa_id = v_bolsa_id, estado = 'aplicado'
  where vivo_id = p_vivo_id
    and lower(usuario_tiktok) = v_usuario
    and tipo = 'sena'
    and estado = 'provisional'
    and anulado_at is null;

  perform public.vivos_audit(
    'vivos_bolsas',
    v_bolsa_id,
    'creada_con_sena',
    null,
    jsonb_build_object('usuario_tiktok', v_usuario, 'sena', v_acumulado)
  );

  return v_bolsa_id;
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
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  if p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero.';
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

  select id, cantidad into v_item_id, v_cantidad_total
  from public.vivos_bolsa_items
  where bolsa_id = p_bolsa_id
    and articulo_id = p_articulo_id
  for update;

  if v_item_id is not null then
    v_cantidad_total := v_cantidad_total + p_cantidad;
    v_combo_cantidad := null;
    v_combo_precio := null;

    select combo_cantidad, combo_precio
    into v_combo_cantidad, v_combo_precio
    from public.vivos_bolsa_items
    where id = v_item_id;

    v_subtotal := public.vivos_calcular_subtotal(
      v_cantidad_total,
      v_unitario,
      v_combo_cantidad,
      v_combo_precio
    );

    update public.vivos_bolsa_items
    set cantidad = v_cantidad_total, subtotal = v_subtotal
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

  return v_item_id;
end;
$$;

create or replace function public.vivos_actualizar_item(
  p_item_id uuid,
  p_cantidad integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.vivos_bolsa_items%rowtype;
  v_subtotal bigint;
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  if p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero.';
  end if;

  select i.* into v_item
  from public.vivos_bolsa_items i
  join public.vivos_bolsas b on b.id = i.bolsa_id
  where i.id = p_item_id
    and b.estado = 'abierta'
  for update of i;

  if v_item.id is null then
    raise exception 'El ítem no existe o la bolsa ya no está abierta.';
  end if;

  v_subtotal := public.vivos_calcular_subtotal(
    p_cantidad,
    v_item.precio_unitario,
    v_item.combo_cantidad,
    v_item.combo_precio
  );

  update public.vivos_bolsa_items
  set cantidad = p_cantidad, subtotal = v_subtotal
  where id = p_item_id;

  perform public.vivos_recalcular_bolsa(v_item.bolsa_id);
  perform public.vivos_audit(
    'vivos_bolsa_items',
    p_item_id,
    'cantidad_actualizada',
    jsonb_build_object('cantidad', v_item.cantidad, 'subtotal', v_item.subtotal),
    jsonb_build_object('cantidad', p_cantidad, 'subtotal', v_subtotal)
  );
end;
$$;

create or replace function public.vivos_eliminar_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.vivos_bolsa_items%rowtype;
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  select i.* into v_item
  from public.vivos_bolsa_items i
  join public.vivos_bolsas b on b.id = i.bolsa_id
  where i.id = p_item_id
    and b.estado = 'abierta'
  for update of i;

  if v_item.id is null then
    raise exception 'El ítem no existe o la bolsa ya no está abierta.';
  end if;

  delete from public.vivos_bolsa_items where id = p_item_id;
  perform public.vivos_recalcular_bolsa(v_item.bolsa_id);
  perform public.vivos_audit(
    'vivos_bolsa_items',
    p_item_id,
    'eliminado',
    to_jsonb(v_item),
    null
  );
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
  if not exists (select 1 from public.vivos_bolsa_items where bolsa_id = p_bolsa_id) then
    raise exception 'No se puede cerrar una bolsa sin ítems.';
  end if;

  update public.vivos_bolsas
  set estado = 'cerrada', cerrada_at = now(), cerrada_by = auth.uid()
  where id = p_bolsa_id;

  perform public.vivos_audit(
    'vivos_bolsas',
    p_bolsa_id,
    'cerrada',
    v_antes,
    jsonb_build_object('estado', 'cerrada')
  );
end;
$$;

create or replace function public.vivos_reabrir_bolsa(p_bolsa_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb;
begin
  perform public.vivos_require_role(array['admin']);

  select to_jsonb(b) into v_antes
  from public.vivos_bolsas b
  where id = p_bolsa_id
    and estado = 'cerrada'
  for update;

  if v_antes is null then
    raise exception 'Solo se pueden reabrir bolsas cerradas.';
  end if;

  update public.vivos_bolsas
  set
    estado = 'abierta',
    reabierta_at = now(),
    reabierta_by = auth.uid()
  where id = p_bolsa_id;

  perform public.vivos_audit(
    'vivos_bolsas',
    p_bolsa_id,
    'reabierta',
    v_antes,
    jsonb_build_object('estado', 'abierta')
  );
end;
$$;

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
  v_total bigint;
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

  select estado, total into v_estado, v_total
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

  select estado into v_estado
  from public.vivos_bolsas
  where id = p_bolsa_id;

  if v_estado = 'pagada' then
    update public.vivos_bolsas set estado = 'pagada' where id = p_bolsa_id;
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
    and estado = 'cerrada'
  for update;

  if v_saldo is null then
    raise exception 'La bolsa no existe o no está cerrada.';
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

create or replace function public.vivos_anular_pago(
  p_pago_id uuid,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pago public.vivos_pagos%rowtype;
  v_orden_id uuid;
begin
  perform public.vivos_require_role(array['admin']);

  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'Ingresá el motivo de la anulación.';
  end if;

  select * into v_pago
  from public.vivos_pagos
  where id = p_pago_id
    and estado = 'aplicado'
  for update;

  if v_pago.id is null then
    raise exception 'No se encontró el pago activo.';
  end if;
  if v_pago.tipo = 'sena' then
    raise exception 'Para anular la seña primero cancelá la bolsa.';
  end if;

  update public.vivos_pagos
  set
    estado = 'anulado',
    anulado_at = now(),
    anulado_por = auth.uid(),
    motivo_anulacion = btrim(p_motivo)
  where id = p_pago_id;

  perform public.vivos_recalcular_bolsa(v_pago.bolsa_id);

  select id into v_orden_id
  from public.vivos_ordenes
  where bolsa_id = v_pago.bolsa_id;

  if v_orden_id is not null then
    update public.vivos_ordenes
    set estado = 'en_revision'
    where id = v_orden_id;
  end if;

  perform public.vivos_audit(
    'vivos_pagos',
    p_pago_id,
    'anulado',
    to_jsonb(v_pago),
    jsonb_build_object('motivo', btrim(p_motivo), 'orden_id', v_orden_id)
  );
end;
$$;

create or replace function public.vivos_cancelar_bolsa(
  p_bolsa_id uuid,
  p_decision_sena text,
  p_motivo text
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

  if p_decision_sena not in ('retenida', 'devuelta') then
    raise exception 'Indicá si la seña se retiene o se devuelve.';
  end if;
  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'Ingresá el motivo de la cancelación.';
  end if;

  select to_jsonb(b) into v_antes
  from public.vivos_bolsas b
  where id = p_bolsa_id
    and estado <> 'enviada'
    and estado <> 'cancelada'
  for update;

  if v_antes is null then
    raise exception 'La bolsa no se puede cancelar.';
  end if;

  update public.vivos_bolsas
  set
    estado = 'cancelada',
    decision_sena = p_decision_sena,
    motivo_cancelacion = btrim(p_motivo)
  where id = p_bolsa_id;

  update public.vivos_ordenes
  set estado = 'anulada'
  where bolsa_id = p_bolsa_id;

  perform public.vivos_audit(
    'vivos_bolsas',
    p_bolsa_id,
    'cancelada',
    v_antes,
    jsonb_build_object(
      'estado', 'cancelada',
      'decision_sena', p_decision_sena,
      'motivo', btrim(p_motivo)
    )
  );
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
begin
  perform public.vivos_require_role(array['admin', 'operador']);

  select i.bolsa_id into v_bolsa_id
  from public.vivos_bolsa_items i
  join public.vivos_bolsas b on b.id = i.bolsa_id
  where i.id = p_item_id
    and b.estado = 'pagada'
  for update of i;

  if v_bolsa_id is null then
    raise exception 'Solo se pueden armar ítems de bolsas pagadas.';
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
    where id = v_bolsa_id;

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
  for update;

  if v_antes is null then
    raise exception 'La bolsa debe estar armada.';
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

create or replace function public.vivos_guardar_promo(
  p_articulo_id uuid,
  p_cantidad integer,
  p_precio bigint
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

  if p_cantidad <= 1 then
    raise exception 'El combo debe tener al menos 2 unidades.';
  end if;
  if p_precio < 0 then
    raise exception 'El precio del combo no puede ser negativo.';
  end if;

  update public.vivos_promos
  set activa = false
  where articulo_id = p_articulo_id
    and activa;

  insert into public.vivos_promos (
    articulo_id,
    cantidad_combo,
    precio_combo,
    created_by
  ) values (
    p_articulo_id,
    p_cantidad,
    p_precio,
    auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.vivos_desactivar_promo(p_promo_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.vivos_require_role(array['admin']);
  update public.vivos_promos
  set activa = false
  where id = p_promo_id;
end;
$$;

create or replace function public.vivos_actualizar_configuracion(
  p_clave text,
  p_valor bigint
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

  if p_clave not in ('monto_sena_apertura', 'umbral_stock_bajo') then
    raise exception 'Configuración desconocida.';
  end if;
  if p_valor < 0 then
    raise exception 'El valor no puede ser negativo.';
  end if;

  select to_jsonb(c) into v_antes
  from public.vivos_configuracion c
  where clave = p_clave
  for update;

  update public.vivos_configuracion
  set valor = p_valor, updated_by = auth.uid()
  where clave = p_clave;

  perform public.vivos_audit(
    'vivos_configuracion',
    gen_random_uuid(),
    'actualizada',
    v_antes,
    jsonb_build_object('clave', p_clave, 'valor', p_valor)
  );
end;
$$;


select routine_name from information_schema.routines where routine_schema = 'public' and routine_name like 'vivos_%' order by routine_name;

commit;

