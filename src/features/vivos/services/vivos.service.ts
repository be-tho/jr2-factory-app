import { supabase } from '../../../lib/supabase/client'
import type {
  VivoBolsaItemRow,
  VivoBolsaRow,
  VivoConfiguracionRow,
  VivoMetodoPago,
  VivoOrdenItemRow,
  VivoOrdenRow,
  VivoPagoRow,
  VivoPromoRow,
  VivoRow,
} from '../../../types/database'

function numberValue(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function parseVivo(raw: Record<string, unknown>): VivoRow {
  return {
    id: stringValue(raw.id),
    nombre: stringValue(raw.nombre),
    fecha: stringValue(raw.fecha),
    estado: raw.estado === 'cerrado' ? 'cerrado' : 'abierto',
    created_by: stringValue(raw.created_by),
    created_at: stringValue(raw.created_at),
    updated_at: stringValue(raw.updated_at),
  }
}

function parseBolsa(raw: Record<string, unknown>): VivoBolsaRow {
  const estado = raw.estado
  const estadoPago = raw.estado_pago
  return {
    id: stringValue(raw.id),
    vivo_id: stringValue(raw.vivo_id),
    usuario_tiktok: stringValue(raw.usuario_tiktok),
    clienta_nombre: nullableString(raw.clienta_nombre),
    telefono: nullableString(raw.telefono),
    direccion: nullableString(raw.direccion),
    notas: nullableString(raw.notas),
    estado:
      estado === 'cerrada' ||
      estado === 'pagada' ||
      estado === 'armada' ||
      estado === 'enviada' ||
      estado === 'cancelada'
        ? estado
        : 'abierta',
    estado_pago:
      estadoPago === 'parcial' || estadoPago === 'pagada' ? estadoPago : 'pendiente',
    sena_requerida: numberValue(raw.sena_requerida),
    total: numberValue(raw.total),
    pagado_total: numberValue(raw.pagado_total),
    saldo_a_favor: numberValue(raw.saldo_a_favor),
    decision_sena:
      raw.decision_sena === 'retenida' || raw.decision_sena === 'devuelta'
        ? raw.decision_sena
        : null,
    motivo_cancelacion: nullableString(raw.motivo_cancelacion),
    cerrada_at: nullableString(raw.cerrada_at),
    cerrada_by: nullableString(raw.cerrada_by),
    reabierta_at: nullableString(raw.reabierta_at),
    reabierta_by: nullableString(raw.reabierta_by),
    enviada_at: nullableString(raw.enviada_at),
    enviada_by: nullableString(raw.enviada_by),
    datos_envio: nullableString(raw.datos_envio),
    created_by: stringValue(raw.created_by),
    created_at: stringValue(raw.created_at),
    updated_at: stringValue(raw.updated_at),
  }
}

function parseItem(raw: Record<string, unknown>): VivoBolsaItemRow {
  return {
    id: stringValue(raw.id),
    bolsa_id: stringValue(raw.bolsa_id),
    articulo_id: stringValue(raw.articulo_id),
    cantidad: numberValue(raw.cantidad),
    precio_unitario: numberValue(raw.precio_unitario),
    combo_cantidad: raw.combo_cantidad == null ? null : numberValue(raw.combo_cantidad),
    combo_precio: raw.combo_precio == null ? null : numberValue(raw.combo_precio),
    subtotal: numberValue(raw.subtotal),
    armado: raw.armado === true,
    armado_at: nullableString(raw.armado_at),
    armado_by: nullableString(raw.armado_by),
    added_by: stringValue(raw.added_by),
    created_at: stringValue(raw.created_at),
    updated_at: stringValue(raw.updated_at),
  }
}

function parsePago(raw: Record<string, unknown>): VivoPagoRow {
  const metodo = raw.metodo
  const estado = raw.estado
  return {
    id: stringValue(raw.id),
    vivo_id: stringValue(raw.vivo_id),
    bolsa_id: nullableString(raw.bolsa_id),
    usuario_tiktok: stringValue(raw.usuario_tiktok),
    tipo: raw.tipo === 'pago' ? 'pago' : 'sena',
    monto: numberValue(raw.monto),
    metodo:
      metodo === 'efectivo' || metodo === 'otro' ? metodo : 'transferencia',
    referencia: nullableString(raw.referencia),
    fecha: stringValue(raw.fecha),
    estado:
      estado === 'aplicado' || estado === 'anulado' ? estado : 'provisional',
    idempotency_key: stringValue(raw.idempotency_key),
    registrado_por: stringValue(raw.registrado_por),
    anulado_at: nullableString(raw.anulado_at),
    anulado_por: nullableString(raw.anulado_por),
    motivo_anulacion: nullableString(raw.motivo_anulacion),
    created_at: stringValue(raw.created_at),
  }
}

function parsePromo(raw: Record<string, unknown>): VivoPromoRow {
  return {
    id: stringValue(raw.id),
    articulo_id: stringValue(raw.articulo_id),
    cantidad_combo: numberValue(raw.cantidad_combo),
    precio_combo: numberValue(raw.precio_combo),
    activa: raw.activa === true,
    created_by: stringValue(raw.created_by),
    created_at: stringValue(raw.created_at),
    updated_at: stringValue(raw.updated_at),
  }
}

function parseConfiguracion(raw: Record<string, unknown>): VivoConfiguracionRow {
  return {
    clave: stringValue(raw.clave),
    valor: numberValue(raw.valor),
    updated_by: stringValue(raw.updated_by),
    updated_at: stringValue(raw.updated_at),
  }
}

function errorFrom(error: { message: string }): Error {
  return new Error(error.message)
}

function idempotencyKey(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`
}

type RpcResponse = {
  data: unknown
  error: { message: string } | null
}

async function rpc<T>(
  functionName: string,
  args: Record<string, unknown>,
): Promise<{ data: T | null; error: Error | null }> {
  const response = (await supabase.rpc(functionName, args)) as unknown as RpcResponse
  if (response.error) return { data: null, error: errorFrom(response.error) }
  return { data: response.data as T | null, error: null }
}

export async function listVivos(): Promise<{ data: VivoRow[]; error: Error | null }> {
  const { data, error } = await supabase
    .from('vivos')
    .select('*')
    .order('fecha', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<VivoRow[]>()
  if (error) return { data: [], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseVivo(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function createVivo(input: {
  nombre: string
  fecha: string
  idempotencyKey?: string
}) {
  return rpc<string>('vivos_crear_vivo', {
    p_nombre: input.nombre.trim(),
    p_fecha: input.fecha,
    p_idempotency_key: input.idempotencyKey ?? idempotencyKey('vivo'),
  })
}

export async function closeVivo(vivoId: string) {
  const result = await rpc<null>('vivos_cerrar_vivo', { p_vivo_id: vivoId })
  return { error: result.error }
}

export async function listBolsas(vivoId: string) {
  const { data, error } = await supabase
    .from('vivos_bolsas')
    .select('*')
    .eq('vivo_id', vivoId)
    .order('created_at', { ascending: false })
    .returns<VivoBolsaRow[]>()
  if (error) return { data: [] as VivoBolsaRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseBolsa(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function listTodasBolsas() {
  const { data, error } = await supabase
    .from('vivos_bolsas')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<VivoBolsaRow[]>()
  if (error) return { data: [] as VivoBolsaRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseBolsa(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function getBolsa(bolsaId: string) {
  const { data, error } = await supabase
    .from('vivos_bolsas')
    .select('*')
    .eq('id', bolsaId)
    .maybeSingle<VivoBolsaRow>()
  if (error) return { data: null, error: errorFrom(error) }
  return {
    data: data ? parseBolsa(data as unknown as Record<string, unknown>) : null,
    error: null,
  }
}

export async function registerSena(input: {
  vivoId: string
  usuarioTikTok: string
  monto: number
  metodo: VivoMetodoPago
  referencia: string
  clientaNombre: string
  telefono: string
  direccion: string
  notas: string
  idempotencyKey?: string
}) {
  return rpc<string>('vivos_registrar_sena', {
    p_vivo_id: input.vivoId,
    p_usuario_tiktok: input.usuarioTikTok.trim(),
    p_monto: input.monto,
    p_metodo: input.metodo,
    p_referencia: input.referencia.trim() || null,
    p_clienta_nombre: input.clientaNombre.trim() || null,
    p_telefono: input.telefono.trim() || null,
    p_direccion: input.direccion.trim() || null,
    p_notas: input.notas.trim() || null,
    p_idempotency_key: input.idempotencyKey ?? idempotencyKey('sena'),
  })
}

export async function listItems(bolsaId: string) {
  const { data, error } = await supabase
    .from('vivos_bolsa_items')
    .select('*')
    .eq('bolsa_id', bolsaId)
    .order('created_at', { ascending: true })
    .returns<VivoBolsaItemRow[]>()
  if (error) return { data: [] as VivoBolsaItemRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseItem(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function listItemsPorBolsas(bolsaIds: string[]) {
  if (bolsaIds.length === 0) return { data: [] as VivoBolsaItemRow[], error: null }
  const { data, error } = await supabase
    .from('vivos_bolsa_items')
    .select('*')
    .in('bolsa_id', bolsaIds)
    .order('created_at', { ascending: true })
    .returns<VivoBolsaItemRow[]>()
  if (error) return { data: [] as VivoBolsaItemRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseItem(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function addItem(
  bolsaId: string,
  articuloId: string,
  cantidad: number,
  idempotencyKeyValue?: string,
) {
  return rpc<string>('vivos_agregar_item', {
    p_bolsa_id: bolsaId,
    p_articulo_id: articuloId,
    p_cantidad: cantidad,
    p_idempotency_key: idempotencyKeyValue ?? idempotencyKey('item'),
  })
}

export async function updateItem(itemId: string, cantidad: number) {
  const result = await rpc<null>('vivos_actualizar_item', {
    p_item_id: itemId,
    p_cantidad: cantidad,
  })
  return { error: result.error }
}

export async function deleteItem(itemId: string) {
  const result = await rpc<null>('vivos_eliminar_item', { p_item_id: itemId })
  return { error: result.error }
}

export async function closeBolsa(bolsaId: string) {
  const result = await rpc<null>('vivos_cerrar_bolsa', { p_bolsa_id: bolsaId })
  return { error: result.error }
}

export async function reopenBolsa(bolsaId: string) {
  const result = await rpc<null>('vivos_reabrir_bolsa', { p_bolsa_id: bolsaId })
  return { error: result.error }
}

export async function listPagos(bolsaId: string) {
  const { data, error } = await supabase
    .from('vivos_pagos')
    .select('*')
    .eq('bolsa_id', bolsaId)
    .order('created_at', { ascending: true })
    .returns<VivoPagoRow[]>()
  if (error) return { data: [] as VivoPagoRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parsePago(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function registerPago(input: {
  bolsaId: string
  monto: number
  metodo: VivoMetodoPago
  referencia: string
  idempotencyKey?: string
}) {
  return rpc<string>('vivos_registrar_pago', {
    p_bolsa_id: input.bolsaId,
    p_monto: input.monto,
    p_metodo: input.metodo,
    p_referencia: input.referencia.trim() || null,
    p_idempotency_key: input.idempotencyKey ?? idempotencyKey('pago'),
  })
}

export async function markPaid(
  bolsaId: string,
  metodo: VivoMetodoPago,
  idempotencyKeyValue?: string,
) {
  return rpc<string>('vivos_marcar_pagada', {
    p_bolsa_id: bolsaId,
    p_metodo: metodo,
    p_idempotency_key: idempotencyKeyValue ?? idempotencyKey('pagada'),
  })
}

export async function cancelBolsa(input: {
  bolsaId: string
  decision: 'retenida' | 'devuelta'
  motivo: string
}) {
  const result = await rpc<null>('vivos_cancelar_bolsa', {
    p_bolsa_id: input.bolsaId,
    p_decision_sena: input.decision,
    p_motivo: input.motivo,
  })
  return { error: result.error }
}

export async function markItemPrepared(itemId: string) {
  const result = await rpc<null>('vivos_marcar_item_armado', { p_item_id: itemId })
  return { error: result.error }
}

export async function registerShipment(bolsaId: string, datos: string) {
  const result = await rpc<null>('vivos_registrar_envio', {
    p_bolsa_id: bolsaId,
    p_datos_envio: datos,
  })
  return { error: result.error }
}

function parseOrden(raw: Record<string, unknown>): VivoOrdenRow {
  return {
    id: stringValue(raw.id),
    numero: stringValue(raw.numero),
    bolsa_id: stringValue(raw.bolsa_id),
    estado:
      raw.estado === 'en_revision' ||
      raw.estado === 'armada' ||
      raw.estado === 'enviada' ||
      raw.estado === 'anulada'
        ? raw.estado
        : 'generada',
    generated_by: stringValue(raw.generated_by),
    generated_at: stringValue(raw.generated_at),
    updated_at: stringValue(raw.updated_at),
  }
}

function parseOrdenItem(raw: Record<string, unknown>): VivoOrdenItemRow {
  return {
    id: stringValue(raw.id),
    orden_id: stringValue(raw.orden_id),
    articulo_id: stringValue(raw.articulo_id),
    nombre_articulo: stringValue(raw.nombre_articulo),
    codigo_articulo: stringValue(raw.codigo_articulo),
    cantidad: numberValue(raw.cantidad),
    precio_unitario: numberValue(raw.precio_unitario),
    combo_cantidad: raw.combo_cantidad == null ? null : numberValue(raw.combo_cantidad),
    combo_precio: raw.combo_precio == null ? null : numberValue(raw.combo_precio),
    subtotal: numberValue(raw.subtotal),
  }
}

export async function getOrdenByBolsa(bolsaId: string) {
  const { data, error } = await supabase
    .from('vivos_ordenes')
    .select('*')
    .eq('bolsa_id', bolsaId)
    .maybeSingle<VivoOrdenRow>()
  if (error) return { data: null, error: errorFrom(error) }
  return {
    data: data ? parseOrden(data as unknown as Record<string, unknown>) : null,
    error: null,
  }
}

export async function listOrdenItems(ordenId: string) {
  const { data, error } = await supabase
    .from('vivos_orden_items')
    .select('*')
    .eq('orden_id', ordenId)
    .order('codigo_articulo', { ascending: true })
    .returns<VivoOrdenItemRow[]>()
  if (error) return { data: [] as VivoOrdenItemRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseOrdenItem(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function listPromos() {
  const { data, error } = await supabase
    .from('vivos_promos')
    .select('*')
    .eq('activa', true)
    .order('created_at', { ascending: false })
    .returns<VivoPromoRow[]>()
  if (error) return { data: [] as VivoPromoRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parsePromo(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function savePromo(input: {
  articuloId: string
  cantidad: number
  precio: number
}) {
  return rpc<string>('vivos_guardar_promo', {
    p_articulo_id: input.articuloId,
    p_cantidad: input.cantidad,
    p_precio: input.precio,
  })
}

export async function disablePromo(promoId: string) {
  const result = await rpc<null>('vivos_desactivar_promo', { p_promo_id: promoId })
  return { error: result.error }
}

export async function getConfiguracion() {
  const { data, error } = await supabase
    .from('vivos_configuracion')
    .select('*')
    .in('clave', ['monto_sena_apertura', 'umbral_stock_bajo'])
    .returns<VivoConfiguracionRow[]>()
  if (error) return { data: [] as VivoConfiguracionRow[], error: errorFrom(error) }
  return {
    data: (data ?? []).map((row) =>
      parseConfiguracion(row as unknown as Record<string, unknown>),
    ),
    error: null,
  }
}

export async function updateConfiguracion(clave: string, valor: number) {
  const result = await rpc<null>('vivos_actualizar_configuracion', {
    p_clave: clave,
    p_valor: valor,
  })
  return { error: result.error }
}
