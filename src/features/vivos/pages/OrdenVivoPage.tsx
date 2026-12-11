import { IconArrowLeft, IconPrinter } from '@tabler/icons-react'
import { Link, useParams } from 'react-router-dom'
import { useBolsaQuery, useOrdenQuery } from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

export function OrdenVivoPage() {
  const { vivoId, bolsaId } = useParams<{ vivoId: string; bolsaId: string }>()
  const { data: bolsa } = useBolsaQuery(bolsaId)
  const { data, isPending } = useOrdenQuery(bolsaId)

  if (isPending) return <p className="py-16 text-center text-brand-ink-muted">Cargando orden…</p>
  if (!data || !bolsa) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <p className="font-semibold text-amber-900">La orden todavía no existe.</p>
        <Link to={`/vivos/${vivoId}/bolsas/${bolsaId}`} className="mt-3 inline-block text-sm font-semibold text-brand-primary">
          Volver a la bolsa
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link to={`/vivos/${vivoId}/bolsas/${bolsaId}`} className="inline-flex items-center gap-2 text-sm text-brand-ink-muted hover:text-brand-primary">
          <IconArrowLeft size={16} aria-hidden />
          Volver
        </Link>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary">
          <IconPrinter size={17} aria-hidden />
          Imprimir
        </button>
      </div>

      <article className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 border-b border-brand-border pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-primary">JR2 Moda</p>
            <h1 className="mt-1 text-2xl font-bold text-brand-ink">Orden de pedido</h1>
            <p className="mt-1 text-sm text-brand-ink-muted">{data.orden.numero}</p>
          </div>
          <span className="rounded-full bg-brand-canvas px-3 py-1 text-xs font-semibold text-brand-ink-muted">{data.orden.estado}</span>
        </div>

        <div className="py-5 text-sm">
          <p><strong>Clienta:</strong> {bolsa.usuario_tiktok}</p>
          {bolsa.clienta_nombre && <p><strong>Nombre:</strong> {bolsa.clienta_nombre}</p>}
          {bolsa.telefono && <p><strong>Teléfono:</strong> {bolsa.telefono}</p>}
          {bolsa.direccion && <p><strong>Dirección:</strong> {bolsa.direccion}</p>}
        </div>

        <div className="divide-y divide-brand-border border-y border-brand-border">
          {data.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold text-brand-ink">{item.codigo_articulo} · {item.nombre_articulo}</p>
                <p className="text-xs text-brand-ink-muted">
                  {item.combo_cantidad && item.combo_precio != null
                    ? `Combo ${item.combo_cantidad} × ${formatARS(item.combo_precio)}`
                    : `${formatARS(item.precio_unitario)} por unidad`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">x {item.cantidad}</p>
                <p className="text-brand-ink-muted">{formatARS(item.subtotal)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <span className="font-semibold text-brand-ink">Total</span>
          <strong className="text-xl text-brand-primary">{formatARS(bolsa.total)}</strong>
        </div>
        <p className="mt-2 text-right text-xs text-brand-ink-muted">
          Pagado: {formatARS(bolsa.pagado_total)} · Saldo: {formatARS(Math.max(bolsa.total - bolsa.pagado_total, 0))}
        </p>
      </article>
    </div>
  )
}
