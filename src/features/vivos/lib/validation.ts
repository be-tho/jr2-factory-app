import { z } from 'zod'

export const vivoFormSchema = z.object({
  nombre: z.string().trim().min(2, 'Ingresá el nombre del vivo.'),
  fecha: z.string().min(1, 'Ingresá la fecha.'),
})

export const senaBolsaFormSchema = z.object({
  usuario_tiktok: z.string().trim().min(1, 'Ingresá el usuario de TikTok.'),
  clienta_nombre: z.string().trim(),
  telefono: z.string().trim(),
  direccion: z.string().trim(),
  notas: z.string().trim(),
  monto: z.coerce.number().int().positive('La seña debe ser mayor a cero.'),
  metodo: z.enum(['transferencia', 'efectivo', 'otro']),
  referencia: z.string().trim(),
})

export const pagoFormSchema = z.object({
  monto: z.coerce.number().int().positive('El monto debe ser mayor a cero.'),
  metodo: z.enum(['transferencia', 'efectivo', 'otro']),
  referencia: z.string().trim(),
})

export const promoFormSchema = z.object({
  cantidad: z.coerce.number().int().min(2, 'El combo debe tener al menos 2 unidades.'),
  precio: z.coerce.number().int().nonnegative('El precio no puede ser negativo.'),
})

export type VivoFormValues = z.infer<typeof vivoFormSchema>
export type SenaBolsaFormValues = z.infer<typeof senaBolsaFormSchema>
export type PagoFormValues = z.infer<typeof pagoFormSchema>
export type PromoFormValues = z.infer<typeof promoFormSchema>
