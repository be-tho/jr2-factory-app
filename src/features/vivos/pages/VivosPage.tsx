import { useRef, useState } from 'react'
import { IconCalendar, IconCirclePlus, IconLivePhoto, IconLoader2 } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useProfileQuery } from '../../account/hooks/useProfile'
import { useCreateVivoMutation, useVivosQuery } from '../hooks/useVivos'

function todayLocal(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

export function VivosPage() {
  const { data: profile } = useProfileQuery()
  const { data: vivos = [], isPending } = useVivosQuery()
  const createMutation = useCreateVivoMutation()
  const [open, setOpen] = useState(false)
  const [nombre, setNombre] = useState('')
  const [fecha, setFecha] = useState(todayLocal())
  const idempotencyKeyRef = useRef<string | null>(null)
  const isAdmin = profile?.role === 'admin'

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!nombre.trim()) return
    idempotencyKeyRef.current ??= crypto.randomUUID()
    createMutation.mutate(
      { nombre, fecha, idempotencyKey: idempotencyKeyRef.current },
      {
        onSuccess: () => {
          idempotencyKeyRef.current = null
          setNombre('')
          setOpen(false)
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title="Vivos TikTok"
          description="Creá vivos, abrí bolsas con seña y seguí los pedidos durante la transmisión."
          icon={<IconLivePhoto size={24} stroke={1.5} aria-hidden />}
        />
        {isAdmin && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-brand-on-primary shadow-sm hover:bg-brand-primary-hover"
          >
            <IconCirclePlus size={18} stroke={1.5} aria-hidden />
            Nuevo vivo
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-brand-border bg-brand-surface p-4 sm:grid-cols-[1fr_180px_auto]">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-brand-ink-muted">Nombre</span>
            <input
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              placeholder="Ej. Vivo viernes"
              className="w-full rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-blush/50"
              autoFocus
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-brand-ink-muted">Fecha</span>
            <input
              type="date"
              value={fecha}
              onChange={(event) => setFecha(event.target.value)}
              className="w-full rounded-lg border border-brand-border-strong bg-white px-3 py-2 text-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-blush/50"
            />
          </label>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="self-end rounded-lg bg-brand-primary px-5 py-2 text-sm font-semibold text-brand-on-primary disabled:opacity-60"
          >
            {createMutation.isPending ? <IconLoader2 size={18} className="animate-spin" aria-hidden /> : 'Crear'}
          </button>
        </form>
      )}

      {isPending ? (
        <div className="flex items-center justify-center py-16 text-brand-ink-muted">
          <IconLoader2 size={22} className="animate-spin" aria-hidden />
        </div>
      ) : vivos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-border-strong bg-brand-surface px-6 py-14 text-center">
          <p className="font-semibold text-brand-ink">Todavía no hay vivos</p>
          <p className="mt-1 text-sm text-brand-ink-muted">Creá el primero para empezar a registrar bolsas.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {vivos.map((vivo) => (
            <Link
              key={vivo.id}
              to={`/vivos/${vivo.id}`}
              className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-sm transition hover:border-brand-primary/50 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-brand-ink">{vivo.nombre}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-brand-ink-muted">
                    <IconCalendar size={15} stroke={1.5} aria-hidden />
                    {new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' }).format(new Date(`${vivo.fecha}T12:00:00`))}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    vivo.estado === 'abierto'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {vivo.estado === 'abierto' ? 'Abierto' : 'Cerrado'}
                </span>
              </div>
              <p className="mt-4 text-xs text-brand-ink-faint">Abrir vivo →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
