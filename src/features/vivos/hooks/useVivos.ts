import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '../../../lib/supabase/client'
import {
  addItem,
  cancelBolsa,
  closeBolsa,
  closeVivo,
  createVivo,
  deleteItem,
  disablePromo,
  getBolsa,
  getConfiguracion,
  getOrdenByBolsa,
  listBolsas,
  listItems,
  listItemsPorBolsas,
  listPagos,
  listPromos,
  listTodasBolsas,
  listVivos,
  listOrdenItems,
  markItemPrepared,
  markPaid,
  registerPago,
  registerSena,
  registerShipment,
  reopenBolsa,
  savePromo,
  updateConfiguracion,
  updateItem,
} from '../services/vivos.service'

export const vivosKeys = {
  all: ['vivos'] as const,
  list: () => [...vivosKeys.all, 'list'] as const,
  detail: (id: string) => [...vivosKeys.all, 'detail', id] as const,
  bolsas: (vivoId: string) => [...vivosKeys.all, 'bolsas', vivoId] as const,
  bolsa: (id: string) => [...vivosKeys.all, 'bolsa', id] as const,
  items: (bolsaId: string) => [...vivosKeys.all, 'items', bolsaId] as const,
  pagos: (bolsaId: string) => [...vivosKeys.all, 'pagos', bolsaId] as const,
  promos: () => [...vivosKeys.all, 'promos'] as const,
  config: () => [...vivosKeys.all, 'config'] as const,
}

function invalidateVivos(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: vivosKeys.all })
}

export function useVivosQuery() {
  return useQuery({
    queryKey: vivosKeys.list(),
    queryFn: async () => {
      const result = await listVivos()
      if (result.error) throw result.error
      return result.data
    },
  })
}

export function useCreateVivoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { nombre: string; fecha: string; idempotencyKey?: string }) => {
      const result = await createVivo(input)
      if (result.error) throw result.error
      if (!result.data) throw new Error('No se pudo crear el vivo.')
      return result.data
    },
    onSuccess: () => {
      invalidateVivos(queryClient)
      toast.success('Vivo creado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo crear el vivo.'),
  })
}

export function useCloseVivoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (vivoId: string) => {
      const result = await closeVivo(vivoId)
      if (result.error) throw result.error
    },
    onSuccess: () => {
      invalidateVivos(queryClient)
      toast.success('Vivo cerrado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo cerrar el vivo.'),
  })
}

export function useBolsasQuery(vivoId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!vivoId) return
    const channel = supabase
      .channel(`vivos-bolsas-${vivoId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vivos_bolsas', filter: `vivo_id=eq.${vivoId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsas(vivoId) })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient, vivoId])

  return useQuery({
    queryKey: vivosKeys.bolsas(vivoId ?? ''),
    queryFn: async () => {
      if (!vivoId) return []
      const result = await listBolsas(vivoId)
      if (result.error) throw result.error
      return result.data
    },
    enabled: Boolean(vivoId),
  })
}

export function useTodasBolsasQuery() {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel('vivos-bolsas-all')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vivos_bolsas' },
        () => {
          void queryClient.invalidateQueries({ queryKey: [...vivosKeys.all, 'todas-bolsas'] })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  return useQuery({
    queryKey: [...vivosKeys.all, 'todas-bolsas'],
    queryFn: async () => {
      const result = await listTodasBolsas()
      if (result.error) throw result.error
      return result.data
    },
  })
}

export function useItemsPorBolsasQuery(bolsaIds: string[]) {
  const key = [...bolsaIds].sort().join(',')
  const queryClient = useQueryClient()

  useEffect(() => {
    if (bolsaIds.length === 0) return
    const channel = supabase
      .channel(`vivos-items-all-${key}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vivos_bolsa_items' },
        () => {
          void queryClient.invalidateQueries({ queryKey: [...vivosKeys.all, 'items-vivo', key] })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [bolsaIds.length, key, queryClient])

  return useQuery({
    queryKey: [...vivosKeys.all, 'items-vivo', key],
    queryFn: async () => {
      const result = await listItemsPorBolsas(bolsaIds)
      if (result.error) throw result.error
      return result.data
    },
    enabled: bolsaIds.length > 0,
  })
}

export function useOrdenQuery(bolsaId: string | undefined) {
  return useQuery({
    queryKey: [...vivosKeys.all, 'orden', bolsaId ?? ''],
    queryFn: async () => {
      if (!bolsaId) throw new Error('Falta la bolsa.')
      const ordenResult = await getOrdenByBolsa(bolsaId)
      if (ordenResult.error) throw ordenResult.error
      if (!ordenResult.data) return null
      const itemsResult = await listOrdenItems(ordenResult.data.id)
      if (itemsResult.error) throw itemsResult.error
      return { orden: ordenResult.data, items: itemsResult.data }
    },
    enabled: Boolean(bolsaId),
  })
}

export function useBolsaQuery(bolsaId: string | undefined) {
  return useQuery({
    queryKey: vivosKeys.bolsa(bolsaId ?? ''),
    queryFn: async () => {
      if (!bolsaId) throw new Error('Falta la bolsa.')
      const result = await getBolsa(bolsaId)
      if (result.error) throw result.error
      if (!result.data) throw new Error('No se encontró la bolsa.')
      return result.data
    },
    enabled: Boolean(bolsaId),
  })
}

export function useRegisterSenaMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: registerSena,
    onSuccess: (result) => {
      if (result.error) throw result.error
      invalidateVivos(queryClient)
      toast.success(result.data ? 'Seña registrada y bolsa abierta' : 'Seña registrada; falta completar el mínimo')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo registrar la seña.'),
  })
}

export function useItemsQuery(bolsaId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!bolsaId) return
    const channel = supabase
      .channel(`vivos-items-${bolsaId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vivos_bolsa_items', filter: `bolsa_id=eq.${bolsaId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: vivosKeys.items(bolsaId) })
          void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [bolsaId, queryClient])

  return useQuery({
    queryKey: vivosKeys.items(bolsaId ?? ''),
    queryFn: async () => {
      if (!bolsaId) return []
      const result = await listItems(bolsaId)
      if (result.error) throw result.error
      return result.data
    },
    enabled: Boolean(bolsaId),
  })
}

export function useAddItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      bolsaId,
      articuloId,
      cantidad,
      idempotencyKey,
    }: {
      bolsaId: string
      articuloId: string
      cantidad: number
      idempotencyKey?: string
    }) => {
      const result = await addItem(bolsaId, articuloId, cantidad, idempotencyKey)
      if (result.error) throw result.error
      return result.data
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.items(variables.bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(variables.bolsaId) })
      toast.success('Modelo agregado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo agregar el modelo.'),
  })
}

export function useUpdateItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ itemId, bolsaId, cantidad }: { itemId: string; bolsaId: string; cantidad: number }) => {
      const result = await updateItem(itemId, cantidad)
      if (result.error) throw result.error
      return bolsaId
    },
    onSuccess: (bolsaId) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.items(bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo actualizar el ítem.'),
  })
}

export function useDeleteItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ itemId, bolsaId }: { itemId: string; bolsaId: string }) => {
      const result = await deleteItem(itemId)
      if (result.error) throw result.error
      return bolsaId
    },
    onSuccess: (bolsaId) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.items(bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
      toast.success('Ítem eliminado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo eliminar el ítem.'),
  })
}

export function useCloseBolsaMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (bolsaId: string) => {
      const result = await closeBolsa(bolsaId)
      if (result.error) throw result.error
    },
    onSuccess: (_data, bolsaId) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
      invalidateVivos(queryClient)
      toast.success('Bolsa cerrada')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo cerrar la bolsa.'),
  })
}

export function useReopenBolsaMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (bolsaId: string) => {
      const result = await reopenBolsa(bolsaId)
      if (result.error) throw result.error
    },
    onSuccess: (_data, bolsaId) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
      invalidateVivos(queryClient)
      toast.success('Bolsa reabierta')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo reabrir la bolsa.'),
  })
}

export function usePagosQuery(bolsaId: string | undefined) {
  return useQuery({
    queryKey: vivosKeys.pagos(bolsaId ?? ''),
    queryFn: async () => {
      if (!bolsaId) return []
      const result = await listPagos(bolsaId)
      if (result.error) throw result.error
      return result.data
    },
    enabled: Boolean(bolsaId),
  })
}

export function useRegisterPagoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: registerPago,
    onSuccess: (result, input) => {
      if (result.error) throw result.error
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(input.bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.pagos(input.bolsaId) })
      toast.success('Pago registrado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo registrar el pago.'),
  })
}

export function useMarkPaidMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      bolsaId,
      metodo,
      idempotencyKey,
    }: {
      bolsaId: string
      metodo: 'transferencia' | 'efectivo' | 'otro'
      idempotencyKey?: string
    }) => {
      const result = await markPaid(bolsaId, metodo, idempotencyKey)
      if (result.error) throw result.error
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(input.bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.pagos(input.bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.all })
      toast.success('Bolsa pagada')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo marcar como pagada.'),
  })
}

export function useCancelBolsaMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelBolsa,
    onSuccess: (result, input) => {
      if (result.error) throw result.error
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(input.bolsaId) })
      invalidateVivos(queryClient)
      toast.success('Bolsa cancelada')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo cancelar.'),
  })
}

export function useMarkItemPreparedMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ itemId, bolsaId }: { itemId: string; bolsaId: string }) => {
      const result = await markItemPrepared(itemId)
      if (result.error) throw result.error
      return bolsaId
    },
    onSuccess: (bolsaId) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.items(bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(bolsaId) })
      void queryClient.invalidateQueries({ queryKey: vivosKeys.all })
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo marcar como armado.'),
  })
}

export function useRegisterShipmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ bolsaId, datos }: { bolsaId: string; datos: string }) => {
      const result = await registerShipment(bolsaId, datos)
      if (result.error) throw result.error
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.bolsa(input.bolsaId) })
      toast.success('Envío registrado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo registrar el envío.'),
  })
}

export function usePromosQuery() {
  return useQuery({
    queryKey: vivosKeys.promos(),
    queryFn: async () => {
      const result = await listPromos()
      if (result.error) throw result.error
      return result.data
    },
  })
}

export function useSavePromoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: savePromo,
    onSuccess: (result) => {
      if (result.error) throw result.error
      void queryClient.invalidateQueries({ queryKey: vivosKeys.promos() })
      toast.success('Combo actualizado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo guardar el combo.'),
  })
}

export function useDisablePromoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (promoId: string) => {
      const result = await disablePromo(promoId)
      if (result.error) throw result.error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.promos() })
      toast.success('Combo desactivado')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo desactivar el combo.'),
  })
}

export function useConfiguracionQuery() {
  return useQuery({
    queryKey: vivosKeys.config(),
    queryFn: async () => {
      const result = await getConfiguracion()
      if (result.error) throw result.error
      return result.data
    },
  })
}

export function useUpdateConfiguracionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ clave, valor }: { clave: string; valor: number }) => {
      const result = await updateConfiguracion(clave, valor)
      if (result.error) throw result.error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vivosKeys.config() })
      toast.success('Configuración actualizada')
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'No se pudo actualizar.'),
  })
}
