import { useMemo, useState } from 'react'
import { IconHistory, IconLoader2, IconSearch } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { useTodasBolsasQuery } from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

export function HistorialVivosPage() {
  const { data: bolsas = [], isPending } = useTodasBolsasQuery()
  const [search, setSearch] = useState('')
  const [estado, setEstado] = useState('todos')

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return bolsas.filter((bolsa) => {
      const matchesSearch =
        !query ||
        `${bolsa.usuario_tiktok} ${bolsa.clienta_nombre ?? ''}`.toLowerCase().includes(query)
      const matchesState = estado === 'todos' || bolsa.estado === estado || bolsa.estado_pago === estado
      return matchesSearch && matchesState
    })
  }, [bolsas, estado, search])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Ventas</p>
        <h1 className="mt-1 text-3xl font-semibold text-brand-ink">Historial de vivos</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink-faint" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar usuario o clienta…"
            className="w-full rounded-xl border border-brand-border-strong bg-brand-surface py-3 pl-10 pr-3 text-sm outline-none focus:border-brand-primary"
          />
        </div>
        <select
          value={estado}
          onChange={(event) => setEstado(event.target.value)}
          className="rounded-xl border border-brand-border-strong bg-brand-surface px-3 py-3 text-sm"
        >
          <option value="todos">Todos los estados</option>
          <option value="abierta">Abiertas</option>
          <option value="cerrada">Cerradas</option>
          <option value="pagada">Pagadas</option>
          <option value="armada">Armadas</option>
          <option value="enviada">Enviadas</option>
          <option value="cancelada">Canceladas</option>
          <option value="parcial">Pago parcial</option>
          <option value="pendiente">Pago pendiente</option>
        </select>
      </div>

      {isPending ? (
        <div className="flex justify-center py-16"><IconLoader2 size={24} className="animate-spin" aria-hidden /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-border-strong px-6 py-14 text-center">
          <IconHistory size={28} className="mx-auto text-brand-ink-faint" aria-hidden />
          <p className="mt-3 font-semibold text-brand-ink">Sin resultados</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-brand-border bg-brand-surface">
          <div className="divide-y divide-brand-border">
            {filtered.map((bolsa) => (
              <Link
                key={bolsa.id}
                to={`/vivos/${bolsa.vivo_id}/bolsas/${bolsa.id}`}
                className="flex flex-col gap-3 px-4 py-4 transition hover:bg-brand-primary-ghost/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-brand-ink">{bolsa.usuario_tiktok}</p>
                  <p className="mt-0.5 text-xs text-brand-ink-muted">
                    {bolsa.clienta_nombre ?? 'Sin nombre'} · {new Date(bolsa.created_at).toLocaleDateString('es-AR')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-brand-canvas px-2.5 py-1 font-semibold text-brand-ink-muted">{bolsa.estado}</span>
                  <span className="rounded-full bg-brand-canvas px-2.5 py-1 font-semibold text-brand-ink-muted">{bolsa.estado_pago}</span>
                  <strong className="text-sm text-brand-ink">{formatARS(bolsa.total)}</strong>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
