import { useMemo, useRef, useState } from 'react'
import { IconCheck, IconClipboardCheck, IconLoader2 } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { useProfileQuery } from '../../account/hooks/useProfile'
import { useProductsQuery } from '../../inventory/hooks/useProducts'
import {
  useItemsPorBolsasQuery,
  useMarkItemPreparedMutation,
  useMarkPaidMutation,
  useTodasBolsasQuery,
} from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

export function ArmadoVivosPage() {
  const { data: profile } = useProfileQuery()
  const { data: products = [] } = useProductsQuery()
  const { data: bolsas = [], isPending } = useTodasBolsasQuery()
  const pendientes = useMemo(
    () =>
      bolsas.filter((bolsa) =>
        ['cerrada', 'pagada', 'armada'].includes(bolsa.estado),
      ),
    [bolsas],
  )
  const bolsaIds = pendientes.map((bolsa) => bolsa.id)
  const { data: items = [] } = useItemsPorBolsasQuery(bolsaIds)
  const markPaid = useMarkPaidMutation()
  const markPrepared = useMarkItemPreparedMutation()
  const [metodos, setMetodos] = useState<Record<string, 'transferencia' | 'efectivo' | 'otro'>>({})
  const paymentIdempotencyKeysRef = useRef<Record<string, string>>({})
  const isAdmin = profile?.role === 'admin'
  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  )

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Preparación</p>
        <h1 className="mt-1 text-3xl font-semibold text-brand-ink">Lista para armar</h1>
        <p className="mt-1 text-sm text-brand-ink-muted">
          Confirmá el pago y marcá cada artículo como armado. El envío o retiro queda bloqueado hasta pagar.
        </p>
      </div>

      {isPending ? (
        <div className="flex justify-center py-16"><IconLoader2 size={24} className="animate-spin" aria-hidden /></div>
      ) : pendientes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-border-strong px-6 py-14 text-center">
          <IconClipboardCheck size={28} className="mx-auto text-brand-ink-faint" aria-hidden />
          <p className="mt-3 font-semibold text-brand-ink">No hay pedidos para armar</p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {pendientes.map((bolsa) => {
            const bolsaItems = items.filter((item) => item.bolsa_id === bolsa.id)
            const saldo = Math.max(bolsa.total - bolsa.pagado_total, 0)
            const metodo = metodos[bolsa.id] ?? 'transferencia'
            return (
              <article
                key={bolsa.id}
                className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-brand-ink">{bolsa.usuario_tiktok}</p>
                    {bolsa.clienta_nombre && <p className="text-sm text-brand-ink-muted">{bolsa.clienta_nombre}</p>}
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${bolsa.estado_pago === 'pagada' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {bolsa.estado_pago}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-brand-ink-muted">Total / saldo</span>
                  <strong>{formatARS(bolsa.total)} / {formatARS(saldo)}</strong>
                </div>

                <div className="mt-4 divide-y divide-brand-border rounded-xl border border-brand-border-subtle">
                  {bolsaItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-brand-ink">
                          {productById.get(item.articulo_id)?.name ?? 'Artículo'}
                        </p>
                        <p className="text-xs text-brand-ink-faint">Cantidad: {item.cantidad}</p>
                      </div>
                      <button
                        type="button"
                        disabled={item.armado || markPrepared.isPending}
                        onClick={() => markPrepared.mutate({ itemId: item.id, bolsaId: bolsa.id })}
                        className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-2.5 py-2 text-xs font-semibold disabled:text-emerald-700"
                      >
                        <IconCheck size={15} aria-hidden />
                        {item.armado ? 'Armado' : 'Marcar'}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  {isAdmin && bolsa.estado_pago !== 'pagada' && (
                    <>
                      <select
                        value={metodo}
                        onChange={(event) =>
                          setMetodos((current) => ({
                            ...current,
                            [bolsa.id]: event.target.value as 'transferencia' | 'efectivo' | 'otro',
                          }))
                        }
                        className="rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm"
                      >
                        <option value="transferencia">Transferencia</option>
                        <option value="efectivo">Efectivo</option>
                        <option value="otro">Otro</option>
                      </select>
                      <button
                        type="button"
                        disabled={markPaid.isPending || saldo <= 0}
                        onClick={() => {
                          paymentIdempotencyKeysRef.current[bolsa.id] ??= crypto.randomUUID()
                          markPaid.mutate({
                            bolsaId: bolsa.id,
                            metodo,
                            idempotencyKey: paymentIdempotencyKeysRef.current[bolsa.id],
                          }, {
                            onSuccess: () => {
                              delete paymentIdempotencyKeysRef.current[bolsa.id]
                            },
                          })
                        }}
                        className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary disabled:opacity-60"
                      >
                        Confirmar pago
                      </button>
                    </>
                  )}
                  <Link
                    to={`/vivos/${bolsa.vivo_id}/bolsas/${bolsa.id}`}
                    className="rounded-lg border border-brand-border-strong px-4 py-2 text-center text-sm font-semibold text-brand-primary"
                  >
                    Ver bolsa
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
