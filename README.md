<div align="center">

# 🏭 JR2 Moda · Factory App

**Sistema web de gestión operativa** para inventario, producción (cortes y costureros), envíos y administración de usuarios — pensado para el día a día de la fábrica.

[![Node.js](https://img.shields.io/badge/node-%3E%3D20.19.0-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-backend-3FCF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![PWA](https://img.shields.io/badge/PWA-vite--plugin--pwa-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](https://vite-pwa-org.netlify.app/)

<br />

**Índice:** 📖 Descripción · ✨ Características · 🧱 Stack · 📋 Requisitos · 🚀 Instalación · 📜 Scripts · 📲 PWA · 🌐 Despliegue

</div>

---

## 📖 Descripción

**JR2 Factory App** es una SPA (**React + Vite + TypeScript**) con **Supabase** como backend (Auth y datos). Incluye paneles con gráficos, rutas protegidas por rol, **PWA** instalable y UI con **Tailwind CSS v4**.

> **Nota:** Sistema interno — el sitio usa meta `noindex` para no aparecer en buscadores.

---

## ✨ Características

| Módulo | Contenido |
|--------|-----------|
| 📊 **Dashboard** | Indicadores y resumen operativo |
| 📦 **Inventario** | Artículos, categorías, temporadas (altas, edición, detalle) |
| ✂️ **Producción** | Cortes y costureros |
| 🚚 **Envíos** | Direcciones / clientes de envío (CRUD) |
| 🎥 **Vivos TikTok** | Bolsas, señas, combos, pagos, armado, órdenes e historial |
| 👤 **Cuenta** | Perfil de usuario |
| 🔐 **Auth** | Login y registro (rutas públicas / protegidas) |
| 👥 **Admin** | Gestión de usuarios (solo rol administrador) |

- **Code splitting:** vistas con `React.lazy` y `Suspense`.
- **Datos remotos:** TanStack Query + cliente Supabase.
- **Estado UI:** Zustand donde aplica.
- **Feedback:** notificaciones con Sonner.

---

## 🧱 Stack técnico

| Capa | Tecnología |
|------|------------|
| UI | React 19, React Router 7 |
| Build | Vite 7, `@vitejs/plugin-react` 5 |
| Estilos | Tailwind CSS 4, `@tailwindcss/vite` |
| Tipado | TypeScript 6 |
| Backend | Supabase (`@supabase/supabase-js`) |
| PWA | `vite-plugin-pwa` + Workbox; registro con `virtual:pwa-register` |
| Gráficos | Recharts |
| Iconos UI | Tabler Icons |
| Animación | Framer Motion |
| Lint | ESLint 9 + typescript-eslint |
| Tests | Vitest |

Iconos de la PWA generados con **`npm run generate-icons`** (Sharp).

---

## 📋 Requisitos

- **Node.js** `>= 20.19.0` (recomendado usar la LTS actual).
- Proyecto **Supabase** con URL pública y clave anon.

---

## 🚀 Instalación

```bash
git clone <url-del-repositorio>
cd jr2-factory-app
npm ci    # o: npm install
```

### Variables de entorno

Creá `.env` en la raíz (no subir secretos al repo):

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_key
```

También se acepta `VITE_SUPABASE_PUBLISHABLE_KEY` en lugar de la anon key.

```bash
npm run dev
```

---

## 📜 Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo (Vite + HMR) |
| `npm run build` | `tsc -b` + build de producción |
| `npm run preview` | Vista previa del build estático |
| `npm run lint` | ESLint en todo el proyecto |
| `npm run test` | Tests unitarios |
| `npm run generate-icons` | Regenera los PNG de marca desde el SVG base |

---

## 📲 PWA instalable

| Aspecto | Detalle |
|---------|---------|
| Plugin | `vite-plugin-pwa` (estrategia **generateSW** / Workbox) |
| Registro SW | `registerSW` desde `virtual:pwa-register` en `src/main.tsx` |
| Manifiesto | Nombre corto, tema, iconos en **raíz del sitio** (`/icon-192.png`, `/icon-512.png`, maskable, etc.) |
| Supabase | Peticiones a `*.supabase.co` en modo **solo red** (sin cache de API) |
| Desarrollo | `devOptions` en Vite para probar PWA en **localhost** |

**Despliegue:** publicá **toda** la carpeta `dist/` — incluye `index.html`, `manifest.webmanifest`, `sw.js`, `workbox-*.js` y los archivos **`icon-*.png` en la raíz** del dominio (mismo nivel que `index.html`), para evitar 404 en iconos y fallos del service worker.

La instalación como app en producción requiere **HTTPS** (excepto localhost).

---

## 🌐 Despliegue

1. `npm run build`
2. Subir el contenido completo de **`dist/`** al hosting.
3. Para SPA en Apache, el proyecto incluye **`public/.htaccess`** (se copia al build): sirve archivos existentes primero y el resto va a `index.html`.

---

## 📁 Estructura del código

```
src/
  app/           Router, guards, providers
  components/    Layout y componentes compartidos
  features/      Dominios: auth, dashboard, inventory, production, patterns, envíos, admin, …
  lib/           Cliente Supabase, helpers
public/          Estáticos: favicon, icon-*.png en raíz, SVGs
```

---

## 📄 Licencia

Proyecto **privado** — uso interno JR2 Moda.

---

<div align="center">

<strong>JR2 Moda</strong> · Gestión de fábrica en tiempo real

</div>
