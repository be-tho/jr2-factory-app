import { useMemo, useRef, useState } from 'react'
import { IconCash, IconLoader2, IconPlus, IconSearch, IconUser } from '@tabler/icons-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useProfileQuery } from '../../account/hooks/useProfile'
import {
  useBolsasQuery,
  useCloseVivoMutation,
  useConfiguracionQuery,
  useRegisterSenaMutation,
  useVivosQuery,
} from '../hooks/useVivos'
import { formatARS } from '../lib/pricing'

const inputClass =
  'w-full rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-blush/50'

export function VivoDetailPage() {
  const { vivoId } = useParams<{ vivoId: string }>()
  const { data: profile } = useProfileQuery()
  const { data: vivos = [] } = useVivosQuery()
  const { data: bolsas = [], isPending } = useBolsasQuery(vivoId)
  const { data: config = [] } = useConfiguracionQuery()
  const registerSena = useRegisterSenaMutation()
  const closeVivo = useCloseVivoMutation()
  const [showSena, setShowSena] = useState(false)
  const [search, setSearch] = useState('')
  const senaIdempotencyKeyRef = useRef<string | null>(null)
  const [form, setForm] = useState({
    usuario_tiktok: '',
    clienta_nombre: '',
    telefono: '',
    direccion: '',
    notas: '',
    monto: '',
    metodo: 'transferencia' as 'transferencia' | 'efectivo' | 'otro',
    referencia: '',
  })

  const vivo = vivos.find((item) => item.id === vivoId)
  const sena = config.find((item) => item.clave === 'monto_sena_apertura')?.valor ?? 20000
  const isAdmin = profile?.role === 'admin'
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return query
      ? bolsas.filter((bolsa) =>
          `${bolsa.usuario_tiktok} ${bolsa.clienta_nombre ?? ''}`.toLowerCase().includes(query),
        )
      : bolsas
  }, [bolsas, search])

  if (!vivoId) return <Navigate to="/vivos" replace />

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const monto = Number(form.monto)
    if (!vivoId || !form.usuario_tiktok.trim() || !Number.isFinite(monto) || monto <= 0) return
    senaIdempotencyKeyRef.current ??= crypto.randomUUID()
    registerSena.mutate(
      {
        vivoId,
        usuarioTikTok: form.usuario_tiktok,
        monto,
        metodo: form.metodo,
        referencia: form.referencia,
        clientaNombre: form.clienta_nombre,
        telefono: form.telefono,
        direccion: form.direccion,
        notas: form.notas,
        idempotencyKey: senaIdempotencyKeyRef.current,
      },
      {
        onSuccess: () => {
          senaIdempotencyKeyRef.current = null
          setForm({
            usuario_tiktok: '',
            clienta_nombre: '',
            telefono: '',
            direccion: '',
            notas: '',
            monto: '',
            metodo: 'transferencia',
            referencia: '',
          })
          setShowSena(false)
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">Vivo TikTok</p>
          <h1 className="mt-1 text-3xl font-semibold text-brand-ink">{vivo?.nombre ?? 'Cargando vivo…'}</h1>
          <p className="mt-1 text-sm text-brand-ink-muted">
            Seña mínima: <strong>{formatARS(sena)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {vivo && (
            <Link
              to={`/vivos/${vivo.id}/resumen`}
              className="rounded-xl border border-brand-border-strong px-4 py-2.5 text-sm font-semibold text-brand-ink-muted hover:bg-brand-canvas"
            >
              Resumen y faltantes
            </Link>
          )}
          {isAdmin && vivo?.estado === 'abierto' && (
            <button
              type="button"
              onClick={() => closeVivo.mutate(vivo.id)}
              disabled={closeVivo.isPending}
              className="rounded-xl border border-brand-border-strong px-4 py-2.5 text-sm font-semibold text-brand-ink-muted hover:bg-brand-canvas disabled:opacity-60"
            >
              Cerrar vivo
            </button>
          )}
        </div>
      </div>

      {isAdmin && vivo?.estado === 'abierto' && (
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-brand-ink">Nueva bolsa</p>
              <p className="text-sm text-brand-ink-muted">La bolsa se abre solo cuando la seña alcanza el mínimo.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowSena((value) => !value)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary"
            >
              <IconPlus size={17} stroke={1.5} aria-hidden />
              Registrar seña
            </button>
          </div>

          {showSena && (
            <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Usuario TikTok *</span>
                <input
                  value={form.usuario_tiktok}
                  onChange={(event) => setForm((value) => ({ ...value, usuario_tiktok: event.target.value }))}
                  placeholder="@usuario"
                  className={inputClass}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Nombre</span>
                <input
                  value={form.clienta_nombre}
                  onChange={(event) => setForm((value) => ({ ...value, clienta_nombre: event.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Seña *</span>
                <input
                  type="number"
                  min={1}
                  value={form.monto}
                  onChange={(event) => setForm((value) => ({ ...value, monto: event.target.value }))}
                  className={inputClass}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Método *</span>
                <select
                  value={form.metodo}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      metodo: event.target.value as 'transferencia' | 'efectivo' | 'otro',
                    }))
                  }
                  className={inputClass}
                >
                  <option value="transferencia">Transferencia</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="otro">Otro</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Teléfono</span>
                <input
                  value={form.telefono}
                  onChange={(event) => setForm((value) => ({ ...value, telefono: event.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Referencia</span>
                <input
                  value={form.referencia}
                  onChange={(event) => setForm((value) => ({ ...value, referencia: event.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-medium">Dirección / notas</span>
                <textarea
                  value={`${form.direccion}${form.direccion && form.notas ? ' — ' : ''}${form.notas}`}
                  onChange={(event) => setForm((value) => ({ ...value, notas: event.target.value }))}
                  className={`${inputClass} min-h-20`}
                />
              </label>
              <button
                type="submit"
                disabled={registerSena.isPending}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-on-primary disabled:opacity-60"
              >
                {registerSena.isPending ? <IconLoader2 size={18} className="animate-spin" aria-hidden /> : <IconCash size={18} aria-hidden />}
                Confirmar seña
              </button>
            </form>
          )}
        </div>
      )}

      <div className="relative">
        <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink-faint" aria-hidden />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar usuario o clienta…"
          className={`${inputClass} pl-10`}
        />
      </div>

      {isPending ? (
        <div className="flex justify-center py-12"><IconLoader2 size={22} className="animate-spin" aria-hidden /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-border-strong px-6 py-12 text-center text-sm text-brand-ink-muted">
          Todavía no hay bolsas.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((bolsa) => (
            <Link
              key={bolsa.id}
              to={`/vivos/${vivoId}/bolsas/${bolsa.id}`}
              className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm hover:border-brand-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-semibold text-brand-ink">
                    <IconUser size={17} stroke={1.5} aria-hidden />
                    {bolsa.usuario_tiktok}
                  </p>
                  {bolsa.clienta_nombre && <p className="mt-1 text-sm text-brand-ink-muted">{bolsa.clienta_nombre}</p>}
                </div>
                <span className="rounded-full bg-brand-canvas px-2.5 py-1 text-xs font-semibold text-brand-ink-muted">
                  {bolsa.estado}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-brand-ink-muted">Total</span>
                <strong className="text-brand-ink">{formatARS(bolsa.total)}</strong>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="text-brand-ink-faint">Pago</span>
                <span className={bolsa.estado_pago === 'pagada' ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                  {bolsa.estado_pago}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
