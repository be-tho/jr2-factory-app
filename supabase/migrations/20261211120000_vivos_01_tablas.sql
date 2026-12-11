begin;

create extension if not exists pgcrypto;

create table public.vivos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  fecha date not null default current_date,
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vivos_configuracion (
  clave text primary key,
  valor bigint not null check (valor >= 0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);

insert into public.vivos_configuracion (clave, valor, updated_by)
select 'monto_sena_apertura', 20000, id
from auth.users
order by created_at
limit 1
on conflict (clave) do nothing;

insert into public.vivos_configuracion (clave, valor, updated_by)
select 'umbral_stock_bajo', 5, id
from auth.users
order by created_at
limit 1
on conflict (clave) do nothing;

create table public.vivos_promos (
  id uuid primary key default gen_random_uuid(),
  articulo_id uuid not null references public.articulos(id),
  cantidad_combo integer not null check (cantidad_combo > 1),
  precio_combo bigint not null check (precio_combo >= 0),
  activa boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index vivos_promos_activa_unica
  on public.vivos_promos (articulo_id)
  where activa;

create table public.vivos_bolsas (
  id uuid primary key default gen_random_uuid(),
  vivo_id uuid not null references public.vivos(id),
  usuario_tiktok text not null check (btrim(usuario_tiktok) <> ''),
  clienta_nombre text,
  telefono text,
  direccion text,
  notas text,
  estado text not null default 'abierta'
    check (estado in ('abierta', 'cerrada', 'pagada', 'armada', 'enviada', 'cancelada')),
  estado_pago text not null default 'pendiente'
    check (estado_pago in ('pendiente', 'parcial', 'pagada')),
  sena_requerida bigint not null check (sena_requerida >= 0),
  total bigint not null default 0 check (total >= 0),
  pagado_total bigint not null default 0 check (pagado_total >= 0),
  saldo_a_favor bigint not null default 0 check (saldo_a_favor >= 0),
  decision_sena text check (decision_sena in ('retenida', 'devuelta')),
  motivo_cancelacion text,
  cerrada_at timestamptz,
  cerrada_by uuid references auth.users(id),
  reabierta_at timestamptz,
  reabierta_by uuid references auth.users(id),
  enviada_at timestamptz,
  enviada_by uuid references auth.users(id),
  datos_envio text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index vivos_bolsas_usuario_activa
  on public.vivos_bolsas (vivo_id, lower(usuario_tiktok))
  where estado in ('abierta', 'cerrada', 'pagada', 'armada');

create table public.vivos_bolsa_items (
  id uuid primary key default gen_random_uuid(),
  bolsa_id uuid not null references public.vivos_bolsas(id) on delete cascade,
  articulo_id uuid not null references public.articulos(id),
  cantidad integer not null check (cantidad > 0),
  precio_unitario bigint not null check (precio_unitario >= 0),
  combo_cantidad integer check (combo_cantidad is null or combo_cantidad > 1),
  combo_precio bigint check (combo_precio is null or combo_precio >= 0),
  subtotal bigint not null check (subtotal >= 0),
  armado boolean not null default false,
  armado_at timestamptz,
  armado_by uuid references auth.users(id),
  added_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bolsa_id, articulo_id)
);

create table public.vivos_pagos (
  id uuid primary key default gen_random_uuid(),
  vivo_id uuid not null references public.vivos(id),
  bolsa_id uuid references public.vivos_bolsas(id),
  usuario_tiktok text not null check (btrim(usuario_tiktok) <> ''),
  tipo text not null check (tipo in ('sena', 'pago')),
  monto bigint not null check (monto > 0),
  metodo text not null check (metodo in ('transferencia', 'efectivo', 'otro')),
  referencia text,
  fecha timestamptz not null default now(),
  estado text not null default 'provisional'
    check (estado in ('provisional', 'aplicado', 'anulado')),
  idempotency_key text not null,
  registrado_por uuid not null references auth.users(id),
  anulado_at timestamptz,
  anulado_por uuid references auth.users(id),
  motivo_anulacion text,
  created_at timestamptz not null default now(),
  unique (registrado_por, idempotency_key)
);

create table public.vivos_ordenes (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  bolsa_id uuid not null unique references public.vivos_bolsas(id),
  estado text not null default 'generada'
    check (estado in ('generada', 'en_revision', 'armada', 'enviada', 'anulada')),
  generated_by uuid not null references auth.users(id),
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence public.vivos_ordenes_numero_seq;

create table public.vivos_orden_items (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.vivos_ordenes(id) on delete cascade,
  articulo_id uuid not null references public.articulos(id),
  nombre_articulo text not null,
  codigo_articulo text not null,
  cantidad integer not null check (cantidad > 0),
  precio_unitario bigint not null check (precio_unitario >= 0),
  combo_cantidad integer,
  combo_precio bigint,
  subtotal bigint not null check (subtotal >= 0)
);

create table public.vivos_auditoria (
  id uuid primary key default gen_random_uuid(),
  entidad text not null,
  entidad_id uuid not null,
  accion text not null,
  datos_antes jsonb,
  datos_despues jsonb,
  usuario uuid not null references auth.users(id),
  fecha timestamptz not null default now()
);

create index vivos_bolsas_vivo_idx on public.vivos_bolsas (vivo_id, created_at desc);
create index vivos_bolsa_items_bolsa_idx on public.vivos_bolsa_items (bolsa_id);
create index vivos_pagos_bolsa_idx on public.vivos_pagos (bolsa_id, created_at);
create index vivos_pagos_provisional_idx
  on public.vivos_pagos (vivo_id, lower(usuario_tiktok), created_at)
  where estado = 'provisional';
create index vivos_auditoria_entidad_idx
  on public.vivos_auditoria (entidad, entidad_id, fecha desc);


select table_name from information_schema.tables where table_schema = 'public' and table_name like 'vivos%' order by table_name;

commit;

