import { useMemo, useState } from 'react'
import { IconSettings, IconTrash } from '@tabler/icons-react'
import { useProfileQuery } from '../../account/hooks/useProfile'
import { useProductsQuery } from '../../inventory/hooks/useProducts'
import {
  useConfiguracionQuery,
  useDisablePromoMutation,
  usePromosQuery,
  useSavePromoMutation,
  useUpdateConfiguracionMutation,
} from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

const inputClass =
  'w-full rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-blush/50'

export function ConfiguracionVivosPage() {
  const { data: profile } = useProfileQuery()
  const { data: products = [] } = useProductsQuery()
  const { data: configuracion = [] } = useConfiguracionQuery()
  const { data: promos = [] } = usePromosQuery()
  const updateConfig = useUpdateConfiguracionMutation()
  const savePromo = useSavePromoMutation()
  const disablePromo = useDisablePromoMutation()
  const [sena, setSena] = useState('')
  const [umbral, setUmbral] = useState('')
  const [articuloId, setArticuloId] = useState('')
  const [cantidad, setCantidad] = useState('3')
  const [precio, setPrecio] = useState('')

  const isAdmin = profile?.role === 'admin'
  const senaActual = configuracion.find((item) => item.clave === 'monto_sena_apertura')?.valor
  const umbralActual = configuracion.find((item) => item.clave === 'umbral_stock_bajo')?.valor
  const productsById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-brand-border bg-brand-surface p-8 text-center">
        <IconSettings size={28} className="mx-auto text-brand-ink-faint" aria-hidden />
        <p className="mt-3 font-semibold text-brand-ink">Configuración reservada para la administradora</p>
      </div>
    )
  }

  function updateValue(clave: 'monto_sena_apertura' | 'umbral_stock_bajo', value: string) {
    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < 0) return
    updateConfig.mutate({ clave, valor: parsed })
  }

  function submitPromo(event: React.FormEvent) {
    event.preventDefault()
    const qty = Number(cantidad)
    const comboPrice = Number(precio)
    if (!articuloId || !Number.isInteger(qty) || qty < 2 || !Number.isInteger(comboPrice) || comboPrice < 0) return
    savePromo.mutate(
      { articuloId, cantidad: qty, precio: comboPrice },
      {
        onSuccess: () => {
          setArticuloId('')
          setCantidad('3')
          setPrecio('')
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Administración</p>
        <h1 className="mt-1 text-3xl font-semibold text-brand-ink">Configuración de vivos</h1>
        <p className="mt-1 text-sm text-brand-ink-muted">Los combos nuevos afectan solo los ítems cargados después de activarlos.</p>
      </div>

      <section className="grid gap-4 rounded-2xl border border-brand-border bg-brand-surface p-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-brand-ink-muted">Seña mínima actual</span>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={sena}
              onChange={(event) => setSena(event.target.value)}
              placeholder={senaActual != null ? String(senaActual) : ''}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => updateValue('monto_sena_apertura', sena)}
              disabled={!sena || updateConfig.isPending}
              className="rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-on-primary disabled:opacity-50"
            >
              Guardar
            </button>
          </div>
          {senaActual != null && <p className="mt-1 text-xs text-brand-ink-faint">Actual: {formatARS(senaActual)}</p>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-brand-ink-muted">Stock bajo</span>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={umbral}
              onChange={(event) => setUmbral(event.target.value)}
              placeholder={umbralActual != null ? String(umbralActual) : ''}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => updateValue('umbral_stock_bajo', umbral)}
              disabled={!umbral || updateConfig.isPending}
              className="rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-on-primary disabled:opacity-50"
            >
              Guardar
            </button>
          </div>
          {umbralActual != null && <p className="mt-1 text-xs text-brand-ink-faint">Actual: {umbralActual} unidades</p>}
        </label>
      </section>

      <section className="rounded-2xl border border-brand-border bg-brand-surface p-5">
        <h2 className="text-lg font-semibold text-brand-ink">Crear o cambiar combo</h2>
        <p className="mt-1 text-sm text-brand-ink-muted">
          El precio unitario suelto usa el precio promocional del artículo cuando existe; si no, usa el precio normal.
        </p>
        <form onSubmit={submitPromo} className="mt-4 grid gap-3 sm:grid-cols-[1fr_120px_150px_auto]">
          <select value={articuloId} onChange={(event) => setArticuloId(event.target.value)} className={inputClass} required>
            <option value="">Elegí un artículo</option>
            {products.filter((product) => product.activo).map((product) => (
              <option key={product.id} value={product.id}>
                {product.codigo} · {product.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={2}
            value={cantidad}
            onChange={(event) => setCantidad(event.target.value)}
            placeholder="Cantidad"
            className={inputClass}
            required
          />
          <input
            type="number"
            min={0}
            value={precio}
            onChange={(event) => setPrecio(event.target.value)}
            placeholder="Precio total"
            className={inputClass}
            required
          />
          <button type="submit" disabled={savePromo.isPending} className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary disabled:opacity-50">
            Activar
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-brand-border bg-brand-surface">
        <div className="border-b border-brand-border px-5 py-4">
          <h2 className="font-semibold text-brand-ink">Combos activos</h2>
        </div>
        {promos.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-brand-ink-muted">Todavía no hay combos activos.</p>
        ) : (
          <div className="divide-y divide-brand-border">
            {promos.map((promo) => {
              const product = productsById.get(promo.articulo_id)
              return (
                <div key={promo.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-semibold text-brand-ink">{product?.name ?? 'Artículo'}</p>
                    <p className="text-sm text-brand-ink-muted">
                      {promo.cantidad_combo} × {formatARS(promo.precio_combo)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => disablePromo.mutate(promo.id)}
                    disabled={disablePromo.isPending}
                    className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    aria-label="Desactivar combo"
                  >
                    <IconTrash size={17} aria-hidden />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
