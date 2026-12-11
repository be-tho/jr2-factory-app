import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { AdminRoute, ProtectedRoute, PublicRoute, VivosRoute } from './guards'

const APP_NAME = 'JR2-MODA'

const ROUTE_TITLES: Array<{ pattern: RegExp | string; title: string }> = [
  { pattern: '/login', title: 'Ingresar' },
  { pattern: '/registro', title: 'Registro' },
  { pattern: '/recuperar-password', title: 'Recuperar password' },
  { pattern: '/actualizar-password', title: 'Actualizar password' },
  { pattern: '/dashboard', title: 'Dashboard' },
  { pattern: '/descanso', title: 'Descanso' },
  { pattern: /^\/produccion\/cortes\/[^/]+\/editar$/, title: 'Editar Corte' },
  { pattern: /^\/produccion\/cortes\/[^/]+$/, title: 'Detalle Corte' },
  { pattern: '/produccion/cortes/nuevo', title: 'Nuevo Corte' },
  { pattern: '/produccion/cortes', title: 'Cortes' },
  { pattern: /^\/produccion\/costureros\/[^/]+\/editar$/, title: 'Editar Costurero' },
  { pattern: /^\/produccion\/costureros\/[^/]+$/, title: 'Detalle Costurero' },
  { pattern: '/produccion/costureros/nuevo', title: 'Nuevo Costurero' },
  { pattern: '/produccion/costureros', title: 'Costureros' },
  { pattern: /^\/inventario\/articulos\/[^/]+\/editar$/, title: 'Editar Artículo' },
  { pattern: /^\/inventario\/articulos\/[^/]+$/, title: 'Detalle Artículo' },
  { pattern: '/inventario/articulos/nuevo', title: 'Nuevo Artículo' },
  { pattern: '/inventario/articulos', title: 'Artículos' },
  { pattern: /^\/inventario\/categorias\/[^/]+\/editar$/, title: 'Editar Categoría' },
  { pattern: '/inventario/categorias/nueva', title: 'Nueva Categoría' },
  { pattern: '/inventario/categorias', title: 'Categorías' },
  { pattern: /^\/inventario\/temporadas\/[^/]+\/editar$/, title: 'Editar Temporada' },
  { pattern: '/inventario/temporadas/nueva', title: 'Nueva Temporada' },
  { pattern: '/inventario/temporadas', title: 'Temporadas' },
  { pattern: '/cuenta', title: 'Mi Cuenta' },
  { pattern: '/envios/nuevo', title: 'Nueva dirección de envío' },
  { pattern: /^\/envios\/[^/]+\/editar$/, title: 'Editar dirección de envío' },
  { pattern: /^\/envios\/[^/]+$/, title: 'Detalle envío' },
  { pattern: '/envios', title: 'Envíos' },
  { pattern: '/ventas/checkout', title: 'Checkout venta' },
  { pattern: /^\/ventas\/comprobante\/[^/]+$/, title: 'Comprobante de venta' },
  { pattern: /^\/ventas\/historial\/[^/]+$/, title: 'Detalle venta (historial)' },
  { pattern: '/ventas/historial', title: 'Historial de ventas' },
  { pattern: /^\/ventas\/ordenes\/[^/]+$/, title: 'Editar orden de venta' },
  { pattern: '/ventas/ordenes', title: 'Órdenes de venta' },
  { pattern: '/ventas', title: 'Ventas' },
  { pattern: '/vivos/configuracion', title: 'Configuración de vivos' },
  { pattern: /^\/vivos\/[^/]+\/resumen$/, title: 'Resumen del vivo' },
  { pattern: /^\/vivos\/[^/]+\/ordenes\/[^/]+$/, title: 'Orden de pedido' },
  { pattern: /^\/vivos\/[^/]+\/bolsas\/[^/]+$/, title: 'Bolsa de vivo' },
  { pattern: /^\/vivos\/[^/]+$/, title: 'Detalle de vivo' },
  { pattern: '/vivos', title: 'Vivos TikTok' },
  { pattern: '/vivos/armado', title: 'Lista para armar' },
  { pattern: '/vivos/historial', title: 'Historial de vivos' },
  { pattern: '/usuarios', title: 'Usuarios' },
]

function resolveTitle(pathname: string): string {
  for (const { pattern, title } of ROUTE_TITLES) {
    if (typeof pattern === 'string' ? pathname === pattern : pattern.test(pathname)) {
      return title
    }
  }
  return ''
}

function PageTitleManager() {
  const { pathname } = useLocation()
  useEffect(() => {
    const section = resolveTitle(pathname)
    document.title = section ? `${APP_NAME} | ${section}` : APP_NAME
  }, [pathname])
  return null
}

const CuentaPage = lazy(() =>
  import('../features/account/pages/CuentaPage').then((m) => ({ default: m.CuentaPage })),
)
const DashboardPage = lazy(() =>
  import('../features/dashboard/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const DescansoPage = lazy(() =>
  import('../features/rest/pages/DescansoPage').then((m) => ({ default: m.DescansoPage })),
)
const LoginPage = lazy(() =>
  import('../features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('../features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const UpdatePasswordPage = lazy(() =>
  import('../features/auth/pages/UpdatePasswordPage').then((m) => ({ default: m.UpdatePasswordPage })),
)
const ArticuloDetailPage = lazy(() =>
  import('../features/inventory/pages/ArticuloDetailPage').then((m) => ({ default: m.ArticuloDetailPage })),
)
const ArticulosPage = lazy(() =>
  import('../features/inventory/pages/ArticulosPage').then((m) => ({ default: m.ArticulosPage })),
)
const EditarArticuloPage = lazy(() =>
  import('../features/inventory/pages/EditarArticuloPage').then((m) => ({ default: m.EditarArticuloPage })),
)
const NuevoArticuloPage = lazy(() =>
  import('../features/inventory/pages/NuevoArticuloPage').then((m) => ({ default: m.NuevoArticuloPage })),
)
const CategoriasPage = lazy(() =>
  import('../features/inventory/pages/CategoriasPage').then((m) => ({ default: m.CategoriasPage })),
)
const EditarCategoriaPage = lazy(() =>
  import('../features/inventory/pages/EditarCategoriaPage').then((m) => ({ default: m.EditarCategoriaPage })),
)
const NuevaCategoriaPage = lazy(() =>
  import('../features/inventory/pages/NuevaCategoriaPage').then((m) => ({ default: m.NuevaCategoriaPage })),
)
const EditarTemporadaPage = lazy(() =>
  import('../features/inventory/pages/EditarTemporadaPage').then((m) => ({ default: m.EditarTemporadaPage })),
)
const NuevaTemporadaPage = lazy(() =>
  import('../features/inventory/pages/NuevaTemporadaPage').then((m) => ({ default: m.NuevaTemporadaPage })),
)
const TemporadasPage = lazy(() =>
  import('../features/inventory/pages/TemporadasPage').then((m) => ({ default: m.TemporadasPage })),
)
const CortesPage = lazy(() =>
  import('../features/production/pages/CortesPage').then((m) => ({ default: m.CortesPage })),
)
const NuevoCortePage = lazy(() =>
  import('../features/production/pages/NuevoCortePage').then((m) => ({ default: m.NuevoCortePage })),
)
const EditarCortePage = lazy(() =>
  import('../features/production/pages/EditarCortePage').then((m) => ({ default: m.EditarCortePage })),
)
const CorteDetailPage = lazy(() =>
  import('../features/production/pages/CorteDetailPage').then((m) => ({ default: m.CorteDetailPage })),
)
const CosturerosPage = lazy(() =>
  import('../features/production/pages/CosturerosPage').then((m) => ({ default: m.CosturerosPage })),
)
const NuevoCostureroPage = lazy(() =>
  import('../features/production/pages/NuevoCostureroPage').then((m) => ({ default: m.NuevoCostureroPage })),
)
const EditarCostureroPage = lazy(() =>
  import('../features/production/pages/EditarCostureroPage').then((m) => ({ default: m.EditarCostureroPage })),
)
const CostureroDetailPage = lazy(() =>
  import('../features/production/pages/CostureroDetailPage').then((m) => ({ default: m.CostureroDetailPage })),
)
const AdminUsersPage = lazy(() =>
  import('../features/admin/pages/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })),
)
const EnviosPage = lazy(() =>
  import('../features/envios/pages/EnviosPage').then((m) => ({ default: m.EnviosPage })),
)
const NuevoClienteEnvioPage = lazy(() =>
  import('../features/envios/pages/NuevoClienteEnvioPage').then((m) => ({ default: m.NuevoClienteEnvioPage })),
)
const ClienteEnvioDetailPage = lazy(() =>
  import('../features/envios/pages/ClienteEnvioDetailPage').then((m) => ({ default: m.ClienteEnvioDetailPage })),
)
const EditarClienteEnvioPage = lazy(() =>
  import('../features/envios/pages/EditarClienteEnvioPage').then((m) => ({ default: m.EditarClienteEnvioPage })),
)
const VentasPage = lazy(() =>
  import('../features/sales/pages/VentasPage').then((m) => ({ default: m.VentasPage })),
)
const VentasCheckoutPage = lazy(() =>
  import('../features/sales/pages/VentasCheckoutPage').then((m) => ({ default: m.VentasCheckoutPage })),
)
const VentasOrdenesActivasPage = lazy(() =>
  import('../features/sales/pages/VentasOrdenesListPage').then((m) => ({ default: m.VentasOrdenesActivasPage })),
)
const VentasHistorialVentasPage = lazy(() =>
  import('../features/sales/pages/VentasOrdenesListPage').then((m) => ({ default: m.VentasHistorialVentasPage })),
)
const OrdenVentaDetailPage = lazy(() =>
  import('../features/sales/pages/OrdenVentaDetailPage').then((m) => ({ default: m.OrdenVentaDetailPage })),
)
const ComprobanteVentaPage = lazy(() =>
  import('../features/sales/pages/ComprobanteVentaPage').then((m) => ({ default: m.ComprobanteVentaPage })),
)
const VivosPage = lazy(() =>
  import('../features/vivos/pages/VivosPage').then((m) => ({ default: m.VivosPage })),
)
const VivoDetailPage = lazy(() =>
  import('../features/vivos/pages/VivoDetailPage').then((m) => ({ default: m.VivoDetailPage })),
)
const BolsaDetailPage = lazy(() =>
  import('../features/vivos/pages/BolsaDetailPage').then((m) => ({ default: m.BolsaDetailPage })),
)
const ConfiguracionVivosPage = lazy(() =>
  import('../features/vivos/pages/ConfiguracionVivosPage').then((m) => ({ default: m.ConfiguracionVivosPage })),
)
const ArmadoVivosPage = lazy(() =>
  import('../features/vivos/pages/ArmadoVivosPage').then((m) => ({ default: m.ArmadoVivosPage })),
)
const HistorialVivosPage = lazy(() =>
  import('../features/vivos/pages/HistorialVivosPage').then((m) => ({ default: m.HistorialVivosPage })),
)
const ResumenVivoPage = lazy(() =>
  import('../features/vivos/pages/ResumenVivoPage').then((m) => ({ default: m.ResumenVivoPage })),
)
const OrdenVivoPage = lazy(() =>
  import('../features/vivos/pages/OrdenVivoPage').then((m) => ({ default: m.OrdenVivoPage })),
)

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center px-4">
      <p className="text-sm text-brand-ink-muted">Cargando vista…</p>
    </div>
  )
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <PageTitleManager />
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route path="/actualizar-password" element={<UpdatePasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/descanso" element={<DescansoPage />} />
            <Route path="/produccion/cortes" element={<CortesPage />} />
            <Route path="/produccion/cortes/nuevo" element={<NuevoCortePage />} />
            <Route path="/produccion/cortes/:id" element={<CorteDetailPage />} />
            <Route path="/produccion/cortes/:id/editar" element={<EditarCortePage />} />
            <Route path="/produccion/costureros" element={<CosturerosPage />} />
            <Route path="/produccion/costureros/nuevo" element={<NuevoCostureroPage />} />
            <Route path="/produccion/costureros/:id" element={<CostureroDetailPage />} />
            <Route path="/produccion/costureros/:id/editar" element={<EditarCostureroPage />} />
            <Route path="/inventario/articulos" element={<ArticulosPage />} />
            <Route path="/inventario/articulos/nuevo" element={<NuevoArticuloPage />} />
            <Route path="/inventario/articulos/:id/editar" element={<EditarArticuloPage />} />
            <Route path="/inventario/articulos/:id" element={<ArticuloDetailPage />} />
            <Route path="/inventario/categorias" element={<CategoriasPage />} />
            <Route path="/inventario/categorias/nueva" element={<NuevaCategoriaPage />} />
            <Route path="/inventario/categorias/:id/editar" element={<EditarCategoriaPage />} />
            <Route path="/inventario/temporadas" element={<TemporadasPage />} />
            <Route path="/inventario/temporadas/nueva" element={<NuevaTemporadaPage />} />
            <Route path="/inventario/temporadas/:id/editar" element={<EditarTemporadaPage />} />
            <Route path="/envios" element={<EnviosPage />} />
            <Route path="/envios/nuevo" element={<NuevoClienteEnvioPage />} />
            <Route path="/envios/:id/editar" element={<EditarClienteEnvioPage />} />
            <Route path="/envios/:id" element={<ClienteEnvioDetailPage />} />
            <Route path="/ventas/checkout" element={<VentasCheckoutPage />} />
            <Route path="/ventas/comprobante/:id" element={<ComprobanteVentaPage />} />
            <Route path="/ventas/historial/:id" element={<OrdenVentaDetailPage />} />
            <Route path="/ventas/historial" element={<VentasHistorialVentasPage />} />
            <Route path="/ventas/ordenes/:id" element={<OrdenVentaDetailPage />} />
            <Route path="/ventas/ordenes" element={<VentasOrdenesActivasPage />} />
            <Route path="/ventas" element={<VentasPage />} />
            <Route element={<VivosRoute />}>
              <Route path="/vivos" element={<VivosPage />} />
              <Route path="/vivos/armado" element={<ArmadoVivosPage />} />
              <Route path="/vivos/historial" element={<HistorialVivosPage />} />
              <Route path="/vivos/:vivoId" element={<VivoDetailPage />} />
              <Route path="/vivos/:vivoId/resumen" element={<ResumenVivoPage />} />
              <Route path="/vivos/:vivoId/bolsas/:bolsaId" element={<BolsaDetailPage />} />
              <Route path="/vivos/:vivoId/ordenes/:bolsaId" element={<OrdenVivoPage />} />
              <Route element={<AdminRoute />}>
                <Route path="/vivos/configuracion" element={<ConfiguracionVivosPage />} />
              </Route>
            </Route>
            <Route path="/cuenta" element={<CuentaPage />} />
            <Route element={<AdminRoute />}>
              <Route path="/usuarios" element={<AdminUsersPage />} />
            </Route>
          </Route>
          <Route path="/productos" element={<Navigate to="/inventario/articulos" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  )
}
