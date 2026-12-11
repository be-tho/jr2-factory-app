import { IconLoader2 } from '@tabler/icons-react'
import { useParams } from 'react-router-dom'
import { useProductsQuery } from '../../inventory/hooks/useProducts'
import { useBolsasQuery, useItemsPorBolsasQuery, useVivosQuery } from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

export function ResumenVivoPage() {
  const { vivoId } = useParams<{ vivoId: string }>()
  const { data: vivos = [] } = useVivosQuery()
  const { data: bolsas = [], isPending: loadingBolsas } = useBolsasQuery(vivoId)
  const bolsaIds = bolsas.map((bolsa) => bolsa.id)
  const { data: items = [], isPending: loadingItems } = useItemsPorBolsasQuery(bolsaIds)
  const { data: products = [] } = useProductsQuery()
  const vivo = vivos.find((item) => item.id === vivoId)
  const productById = new Map(products.map((product) => [product.id, product]))

  const totalVendido = bolsas.reduce((sum, bolsa) => sum + bolsa.total, 0)
  const totalCobrado = bolsas.reduce((sum, bolsa) => sum + bolsa.pagado_total, 0)
  const totalPendiente = bolsas.reduce((sum, bolsa) => sum + Math.max(bolsa.total - bolsa.pagado_total, 0), 0)
  const agrupado = new Map<string, { cantidad: number; bolsas: Set<string> }>()

  for (const item of items) {
    const current = agrupado.get(item.articulo_id) ?? { cantidad: 0, bolsas: new Set<string>() }
    current.cantidad += item.cantidad
    current.bolsas.add(item.bolsa_id)
    agrupado.set(item.articulo_id, current)
  }

  const modelos = [...agrupado.entries()].sort((a, b) => b[1].cantidad - a[1].cantidad)
  const faltantes = modelos.filter(([articuloId, data]) => {
    const stock = productById.get(articuloId)?.stock_actual ?? 0
    return data.cantidad > stock
  })

  if (loadingBolsas || loadingItems) {
    return <div className="flex justify-center py-16"><IconLoader2 size={24} className="animate-spin" aria-hidden /></div>
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Resumen</p>
        <h1 className="mt-1 text-3xl font-semibold text-brand-ink">{vivo?.nombre ?? 'Vivo'}</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Bolsas', String(bolsas.length)],
          ['Total vendido', formatARS(totalVendido)],
          ['Total cobrado', formatARS(totalCobrado)],
          ['Pendiente', formatARS(totalPendiente)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-brand-border bg-brand-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink-faint">{label}</p>
            <p className="mt-2 text-xl font-bold text-brand-ink">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-brand-border bg-brand-surface">
        <div className="border-b border-brand-border px-5 py-4">
          <h2 className="font-semibold text-brand-ink">Modelos vendidos</h2>
        </div>
        {modelos.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-brand-ink-muted">Todavía no hay ítems.</p>
        ) : (
          <div className="divide-y divide-brand-border">
            {modelos.map(([articuloId, data]) => {
              const product = productById.get(articuloId)
              return (
                <div key={articuloId} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-semibold text-brand-ink">{product?.name ?? 'Artículo'}</p>
                    <p className="text-xs text-brand-ink-faint">{product?.codigo ?? articuloId}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-brand-ink">{data.cantidad} unidades</p>
                    <p className="text-xs text-brand-ink-muted">{data.bolsas.size} bolsa(s)</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <h2 className="font-semibold text-amber-900">Faltantes informativos</h2>
        {faltantes.length === 0 ? (
          <p className="mt-2 text-sm text-amber-800">No hay cantidades superiores al stock actual.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {faltantes.map(([articuloId, data]) => {
              const product = productById.get(articuloId)
              const stock = product?.stock_actual ?? 0
              return (
                <p key={articuloId} className="text-sm text-amber-900">
                  <strong>{product?.codigo ?? articuloId}</strong>: faltan {data.cantidad - stock} unidades ({data.cantidad} pedidas, {stock} disponibles).
                </p>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
