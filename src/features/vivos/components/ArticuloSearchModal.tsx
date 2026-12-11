import { IconSearch, IconX } from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  DEFAULT_ARTICLE_IMAGE_PUBLIC_URL,
  hasStorageCoverImage,
} from '../../../constants/defaultArticleImage'
import type { Product } from '../../../types/database'
import { getProductImagePublicUrl } from '../../media/services/storage.service'
import { formatARS } from '../lib/pricing'

type ArticuloSearchModalProps = {
  open: boolean
  products: Product[]
  onClose: () => void
  onSelect: (product: Product) => void
}

export function ArticuloSearchModal({
  open,
  products,
  onClose,
  onSelect,
}: ArticuloSearchModalProps) {
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setSearch('')
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.setTimeout(() => searchRef.current?.focus(), 0)

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const activeProducts = products.filter((product) => product.activo)
    if (!query) return activeProducts
    return activeProducts.filter((product) =>
      `${product.codigo} ${product.name} ${product.category}`.toLowerCase().includes(query),
    )
  }, [products, search])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-end justify-center bg-modal-scrim p-0 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="articulo-search-title"
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-brand-border bg-brand-surface shadow-2xl sm:max-w-4xl sm:rounded-3xl"
      >
        <header className="border-b border-brand-border px-4 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">
                Catálogo
              </p>
              <h2 id="articulo-search-title" className="mt-1 text-xl font-semibold text-brand-ink">
                Buscar artículo
              </h2>
              <p className="mt-1 text-sm text-brand-ink-muted">
                Buscá por código, nombre o categoría.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-brand-ink-muted hover:bg-brand-canvas hover:text-brand-ink"
              aria-label="Cerrar buscador"
            >
              <IconX size={22} stroke={1.5} aria-hidden />
            </button>
          </div>

          <div className="relative mt-4">
            <IconSearch
              size={20}
              stroke={1.5}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-ink-faint"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej. 12, remera, top…"
              className="w-full rounded-xl border-2 border-brand-border bg-white py-3 pl-11 pr-4 text-base text-brand-ink outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-blush/35"
            />
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-border-strong px-6 py-14 text-center">
              <p className="font-semibold text-brand-ink">No encontramos artículos</p>
              <p className="mt-1 text-sm text-brand-ink-muted">Probá con otro código o nombre.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filtered.map((product) => {
                const imageSrc = hasStorageCoverImage(product.cover_image_path)
                  ? getProductImagePublicUrl(product.cover_image_path)
                  : DEFAULT_ARTICLE_IMAGE_PUBLIC_URL
                const price = product.precio_promocional ?? product.precio_lista

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onSelect(product)}
                    className="group overflow-hidden rounded-2xl border border-brand-border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-primary/50 hover:shadow-md"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-brand-canvas">
                      <img
                        src={imageSrc}
                        alt={product.name}
                        loading="lazy"
                        className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                          hasStorageCoverImage(product.cover_image_path)
                            ? 'object-cover'
                            : 'object-contain p-3'
                        }`}
                      />
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-brand-primary-ghost px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-primary">
                          {product.codigo}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            product.stock_actual <= 5 ? 'text-amber-700' : 'text-brand-ink-muted'
                          }`}
                        >
                          Stock {product.stock_actual}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-brand-ink">
                        {product.name}
                      </p>
                      <p className="mt-1 text-base font-bold text-brand-primary">{formatARS(price)}</p>
                      {product.precio_promocional != null && (
                        <p className="text-[11px] text-brand-ink-faint line-through">
                          {formatARS(product.precio_lista)}
                        </p>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <footer className="border-t border-brand-border px-4 py-3 text-center text-xs text-brand-ink-faint sm:px-6">
          {filtered.length} artículo{filtered.length === 1 ? '' : 's'} disponible{filtered.length === 1 ? '' : 's'}
        </footer>
      </section>
    </div>,
    document.body,
  )
}
