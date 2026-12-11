export type VivoCombo = {
  cantidad: number
  precio: number
}

export function calcularSubtotalVivo(
  cantidad: number,
  precioUnitario: number,
  combo?: VivoCombo | null,
): number {
  const qty = Math.max(0, Math.floor(cantidad))
  const unit = Math.max(0, Math.floor(precioUnitario))
  if (!combo || combo.cantidad <= 1 || combo.precio < 0) {
    return qty * unit
  }

  const comboCantidad = Math.floor(combo.cantidad)
  const comboPrecio = Math.max(0, Math.floor(combo.precio))
  return (
    Math.floor(qty / comboCantidad) * comboPrecio +
    (qty % comboCantidad) * unit
  )
}

export function calcularTotalVivo(
  items: Array<{ cantidad: number; precio_unitario: number; combo_cantidad?: number | null; combo_precio?: number | null }>,
): number {
  return items.reduce(
    (total, item) =>
      total +
      calcularSubtotalVivo(
        item.cantidad,
        item.precio_unitario,
        item.combo_cantidad && item.combo_precio != null
          ? { cantidad: item.combo_cantidad, precio: item.combo_precio }
          : null,
      ),
    0,
  )
}

export function formatARS(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(value)
}
