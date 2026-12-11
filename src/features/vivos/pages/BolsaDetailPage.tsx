import { useMemo, useRef, useState } from 'react'
import {
  IconArrowLeft,
  IconCheck,
  IconLoader2,
  IconPlus,
  IconSearch,
  IconTrash,
} from '@tabler/icons-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useProfileQuery } from '../../account/hooks/useProfile'
import { useProductsQuery } from '../../inventory/hooks/useProducts'
import {
  useAddItemMutation,
  useBolsaQuery,
  useCancelBolsaMutation,
  useCloseBolsaMutation,
  useDeleteItemMutation,
  useItemsQuery,
  useMarkItemPreparedMutation,
  usePagosQuery,
  useRegisterShipmentMutation,
  useReopenBolsaMutation,
  useUpdateItemMutation,
} from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'
import { ArticuloSearchModal } from '../components/ArticuloSearchModal'

const inputClass =
  'w-full rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-blush/50'

export function BolsaDetailPage() {
  const { vivoId, bolsaId } = useParams<{ vivoId: string; bolsaId: string }>()
  const { data: profile } = useProfileQuery()
  const { data: products = [] } = useProductsQuery()
  const { data: bolsa, isPending } = useBolsaQuery(bolsaId)
  const { data: items = [] } = useItemsQuery(bolsaId)
  const { data: pagos = [] } = usePagosQuery(bolsaId)
  const addItem = useAddItemMutation()
  const updateItem = useUpdateItemMutation()
  const deleteItem = useDeleteItemMutation()
  const closeBolsa = useCloseBolsaMutation()
  const reopenBolsa = useReopenBolsaMutation()
  const cancelBolsa = useCancelBolsaMutation()
  const markPrepared = useMarkItemPreparedMutation()
  const registerShipment = useRegisterShipmentMutation()
  const codeRef = useRef<HTMLInputElement>(null)
  const itemIdempotencyKeyRef = useRef<string | null>(null)
  const [code, setCode] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [searchMessage, setSearchMessage] = useState('')
  const [searchModalOpen, setSearchModalOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelData, setCancelData] = useState({
    decision: 'retenida' as 'retenida' | 'devuelta',
    motivo: '',
  })
  const [shipment, setShipment] = useState('')

  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const isAdmin = profile?.role === 'admin'
  const canEdit = bolsa?.estado === 'abierta'
  const saldo = bolsa ? Math.max(bolsa.total - bolsa.pagado_total, 0) : 0

  if (!vivoId || !bolsaId) return <Navigate to="/vivos" replace />

  function submitItem(event: React.FormEvent) {
    event.preventDefault()
    if (!bolsaId) return
    const product = products.find(
      (item) => item.codigo.trim().toLowerCase() === code.trim().toLowerCase(),
    )
    if (!product) {
      setSearchMessage('Modelo no encontrado.')
      codeRef.current?.focus()
      return
    }
    const qty = Number(cantidad)
    if (!Number.isInteger(qty) || qty <= 0) {
      setSearchMessage('Ingresá una cantidad válida.')
      return
    }
    setSearchMessage('')
    itemIdempotencyKeyRef.current ??= crypto.randomUUID()
    addItem.mutate(
      {
        bolsaId,
        articuloId: product.id,
        cantidad: qty,
        idempotencyKey: itemIdempotencyKeyRef.current,
      },
      {
        onSuccess: () => {
          itemIdempotencyKeyRef.current = null
          setCode('')
          setCantidad('1')
          codeRef.current?.focus()
        },
      },
    )
  }

  function submitCancel(event: React.FormEvent) {
    event.preventDefault()
    if (!bolsaId || !cancelData.motivo.trim()) return
    cancelBolsa.mutate(
      { bolsaId, decision: cancelData.decision, motivo: cancelData.motivo },
      { onSuccess: () => setCancelOpen(false) },
    )
  }

  if (isPending) {
    return <div className="flex justify-center py-16"><IconLoader2 size={24} className="animate-spin" aria-hidden /></div>
  }
  if (!bolsa) return <Navigate to={`/vivos/${vivoId}`} replace />

  return (
    <div className="space-y-6">
      <Link to={`/vivos/${vivoId}`} className="inline-flex items-center gap-2 text-sm font-medium text-brand-ink-muted hover:text-brand-primary">
        <IconArrowLeft size={16} stroke={1.5} aria-hidden />
        Volver al vivo
      </Link>

      <div className="flex flex-col gap-4 rounded-2xl border border-brand-border bg-brand-surface p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Bolsa</p>
          <h1 className="mt-1 text-3xl font-semibold text-brand-ink">{bolsa.usuario_tiktok}</h1>
          {bolsa.clienta_nombre && <p className="mt-1 text-sm text-brand-ink-muted">{bolsa.clienta_nombre}</p>}
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-brand-canvas px-2.5 py-1 font-semibold text-brand-ink-muted">{bolsa.estado}</span>
            <span className={`rounded-full px-2.5 py-1 font-semibold ${bolsa.estado_pago === 'pagada' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
              Pago: {bolsa.estado_pago}
            </span>
          </div>
        </div>
        <div className="min-w-56 rounded-xl bg-brand-primary-ghost p-4 text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink-muted">Total</p>
          <p className="mt-1 text-3xl font-bold text-brand-primary">{formatARS(bolsa.total)}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">
            Pagado {formatARS(bolsa.pagado_total)} · Saldo {formatARS(saldo)}
          </p>
        </div>
      </div>

      {canEdit && (
        <form onSubmit={submitItem} className="rounded-2xl border border-brand-border bg-brand-surface p-4">
          <p className="font-semibold text-brand-ink">Carga rápida</p>
          <p className="mt-1 text-sm text-brand-ink-muted">Escribí el código, Enter y luego la cantidad.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_130px_auto]">
            <div className="flex gap-2">
              <input
                ref={codeRef}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Código del modelo"
                className={`${inputClass} min-w-0 text-lg font-semibold`}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-brand-border-strong bg-white px-3 text-sm font-semibold text-brand-primary hover:border-brand-primary hover:bg-brand-primary-ghost"
                aria-label="Buscar artículos"
              >
                <IconSearch size={19} stroke={1.5} aria-hidden />
                <span className="hidden sm:inline">Buscar</span>
              </button>
            </div>
            <input
              type="number"
              min={1}
              value={cantidad}
              onChange={(event) => setCantidad(event.target.value)}
              className={`${inputClass} text-lg font-semibold`}
            />
            <button
              type="submit"
              disabled={addItem.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2 text-sm font-semibold text-brand-on-primary disabled:opacity-60"
            >
              {addItem.isPending ? <IconLoader2 size={18} className="animate-spin" aria-hidden /> : <IconPlus size={18} aria-hidden />}
              Agregar
            </button>
          </div>
          {searchMessage && <p className="mt-2 text-sm font-medium text-red-600">{searchMessage}</p>}
        </form>
      )}

      <ArticuloSearchModal
        open={searchModalOpen}
        products={products}
        onClose={() => setSearchModalOpen(false)}
        onSelect={(product) => {
          setCode(product.codigo)
          setSearchMessage('')
          setSearchModalOpen(false)
          window.setTimeout(() => codeRef.current?.focus(), 0)
        }}
      />

      <section className="rounded-2xl border border-brand-border bg-brand-surface">
        <div className="border-b border-brand-border px-4 py-3">
          <p className="font-semibold text-brand-ink">Ítems ({items.length})</p>
        </div>
        {items.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-brand-ink-muted">Todavía no hay modelos cargados.</div>
        ) : (
          <div className="divide-y divide-brand-border">
            {items.map((item) => {
              const product = productById.get(item.articulo_id)
              return (
                <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-ink">{product?.name ?? 'Artículo'}</p>
                    <p className="text-xs text-brand-ink-faint">{product?.codigo ?? item.articulo_id}</p>
                    <p className="mt-1 text-xs text-brand-ink-muted">
                      Stock actual: {product?.stock_actual ?? '—'}
                      {item.combo_cantidad && item.combo_precio != null
                        ? ` · Combo ${item.combo_cantidad} × ${formatARS(item.combo_precio)}`
                        : ` · ${formatARS(item.precio_unitario)} por unidad`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canEdit ? (
                      <input
                        type="number"
                        min={1}
                        defaultValue={item.cantidad}
                        onBlur={(event) => {
                          const quantity = Number(event.target.value)
                          if (quantity !== item.cantidad && quantity > 0) {
                            updateItem.mutate({ itemId: item.id, bolsaId, cantidad: quantity })
                          }
                        }}
                        className="w-20 rounded-lg border border-brand-border px-2 py-2 text-center text-sm"
                        aria-label={`Cantidad de ${product?.name ?? 'artículo'}`}
                      />
                    ) : (
                      <span className="rounded-lg bg-brand-canvas px-3 py-2 text-sm font-semibold">x {item.cantidad}</span>
                    )}
                    <strong className="min-w-24 text-right text-brand-ink">{formatARS(item.subtotal)}</strong>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => deleteItem.mutate({ itemId: item.id, bolsaId })}
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        aria-label="Eliminar ítem"
                      >
                        <IconTrash size={17} stroke={1.5} aria-hidden />
                      </button>
                    )}
                    {['cerrada', 'pagada', 'armada'].includes(bolsa.estado) && (
                      <button
                        type="button"
                        onClick={() => markPrepared.mutate({ itemId: item.id, bolsaId })}
                        disabled={item.armado}
                        className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-2.5 py-2 text-xs font-semibold disabled:text-emerald-700"
                      >
                        <IconCheck size={15} aria-hidden />
                        {item.armado ? 'Armado' : 'Marcar'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        {bolsa.estado === 'abierta' && items.length > 0 && (
          <button
            type="button"
            onClick={() => closeBolsa.mutate(bolsa.id)}
            disabled={closeBolsa.isPending}
            className="rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-brand-on-primary disabled:opacity-60"
          >
            Cerrar bolsa
          </button>
        )}
        {['cerrada', 'pagada', 'armada'].includes(bolsa.estado) && (
          <Link
            to="/vivos/armado"
            className="rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-brand-on-primary"
          >
            Ir a para armar
          </Link>
        )}
        {isAdmin && bolsa.estado === 'cerrada' && (
          <button
            type="button"
            onClick={() => reopenBolsa.mutate(bolsa.id)}
            className="rounded-xl border border-brand-border-strong px-4 py-2.5 text-sm font-semibold text-brand-ink-muted"
          >
            Reabrir
          </button>
        )}
        {isAdmin && bolsa.estado !== 'enviada' && bolsa.estado !== 'cancelada' && (
          <button
            type="button"
            onClick={() => setCancelOpen((value) => !value)}
            className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700"
          >
            Cancelar bolsa
          </button>
        )}
        {(bolsa.estado === 'pagada' || bolsa.estado === 'armada' || bolsa.estado === 'enviada') && (
          <Link
            to={`/vivos/${vivoId}/ordenes/${bolsa.id}`}
            className="rounded-xl border border-brand-border-strong px-4 py-2.5 text-sm font-semibold text-brand-primary"
          >
            Ver orden
          </Link>
        )}
      </div>

      {cancelOpen && (
        <form onSubmit={submitCancel} className="grid gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:grid-cols-[180px_1fr_auto]">
          <select
            value={cancelData.decision}
            onChange={(event) => setCancelData((value) => ({ ...value, decision: event.target.value as 'retenida' | 'devuelta' }))}
            className={inputClass}
          >
            <option value="retenida">Retener seña</option>
            <option value="devuelta">Devolver seña</option>
          </select>
          <input
            value={cancelData.motivo}
            onChange={(event) => setCancelData((value) => ({ ...value, motivo: event.target.value }))}
            placeholder="Motivo"
            className={inputClass}
            required
          />
          <button type="submit" disabled={cancelBolsa.isPending} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white">
            Confirmar
          </button>
        </form>
      )}

      {bolsa.estado === 'armada' && bolsa.estado_pago === 'pagada' && isAdmin && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!shipment.trim()) return
            registerShipment.mutate({ bolsaId: bolsa.id, datos: shipment })
          }}
          className="flex gap-3 rounded-2xl border border-brand-border bg-brand-surface p-4"
        >
          <input
            value={shipment}
            onChange={(event) => setShipment(event.target.value)}
            placeholder="Datos de envío o retiro"
            className={inputClass}
          />
          <button type="submit" className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary">
            Registrar envío
          </button>
        </form>
      )}

      <section className="rounded-2xl border border-brand-border bg-brand-surface p-4">
        <p className="font-semibold text-brand-ink">Pagos</p>
        {pagos.length === 0 ? (
          <p className="mt-2 text-sm text-brand-ink-muted">Sin pagos registrados.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {pagos.map((pago) => (
              <div key={pago.id} className="flex items-center justify-between rounded-lg bg-brand-canvas px-3 py-2 text-sm">
                <span>{pago.tipo === 'sena' ? 'Seña' : 'Pago'} · {pago.metodo}</span>
                <strong>{formatARS(pago.monto)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
