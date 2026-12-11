import { describe, expect, it } from 'vitest'
import { calcularSubtotalVivo, calcularTotalVivo } from './pricing'

describe('calcularSubtotalVivo', () => {
  it('usa el precio unitario sin combo', () => {
    expect(calcularSubtotalVivo(2, 5000)).toBe(10000)
  })

  it('calcula un combo exacto', () => {
    expect(
      calcularSubtotalVivo(3, 4000, { cantidad: 3, precio: 10000 }),
    ).toBe(10000)
  })

  it('combina grupos completos y unidades sueltas', () => {
    expect(
      calcularSubtotalVivo(4, 4000, { cantidad: 3, precio: 10000 }),
    ).toBe(14000)
  })

  it('calcula varios grupos completos', () => {
    expect(
      calcularSubtotalVivo(6, 4000, { cantidad: 3, precio: 10000 }),
    ).toBe(20000)
  })

  it('no mezcla combos entre artículos', () => {
    expect(
      calcularTotalVivo([
        {
          cantidad: 2,
          precio_unitario: 4000,
          combo_cantidad: 3,
          combo_precio: 10000,
        },
        {
          cantidad: 1,
          precio_unitario: 5000,
          combo_cantidad: 3,
          combo_precio: 12000,
        },
      ]),
    ).toBe(13000)
  })
})
