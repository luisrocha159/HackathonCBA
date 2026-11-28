-- El dominio no concede acceso directo a los puestos. Las únicas lecturas
-- directas son el rol propio y el contador de sincronización.
create schema valle_privado;
revoke all on schema valle_privado from public, anon, authenticated;
grant usage on schema valle_privado to authenticated;
alter default privileges in schema valle_privado revoke execute on functions from public, anon, authenticated;

create table public.personal (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rol text not null check (rol in ('admin','caja','cocina','barra'))
);
create table public.configuracion (
  id integer primary key check (id=1),
  jornada date not null,
  zona text not null default 'America/La_Paz' check (zona='America/La_Paz'),
  siguiente_pedido integer not null check (siguiente_pedido>=101)
);
create table public.sincronizacion (
  id integer primary key check (id=1),
  version bigint not null check(version>=0)
);
create table public.proveedores (id text primary key, nombre text not null);
create table public.insumos (
  id text primary key, nombre text not null, unidad text not null check(unidad in ('g','ml','unid')),
  proveedor_id text not null references public.proveedores,
  costo_unitario numeric not null check(costo_unitario>0), costo_base numeric not null check(costo_base>0),
  stock bigint not null check(stock>=0), stock_inicial bigint not null check(stock_inicial>=0),
  minimo bigint not null check(minimo>=0)
);
create table public.productos (
  id text primary key, nombre text not null, descripcion text not null,
  area text not null check(area in ('Cocina','Barra')), precio numeric not null check(precio>0), arte text not null
);
create table public.recetas (
  producto_id text references public.productos, insumo_id text references public.insumos,
  cantidad integer not null check(cantidad>0), primary key(producto_id,insumo_id)
);
create table public.historial_precios (
  id text primary key, insumo_id text not null references public.insumos, proveedor_id text not null references public.proveedores,
  fecha date not null, registrado_en timestamptz, costo_unitario numeric not null check(costo_unitario>0),
  origen text not null check(origen in ('paquete','registrado')), nota text not null default ''
);
create table public.pedidos (
  id integer primary key, clave text not null unique, huella jsonb not null,
  modalidad text not null check(modalidad in ('mesa','llevar')), mesa integer,
  estado text not null check(estado in ('Pendiente','En preparación','Listo','Entregado','Cancelado')),
  cobrado boolean not null default false, metodo text check(metodo in ('efectivo','qr','tarjeta')),
  creado_en timestamptz not null default now(), jornada date not null, historico boolean not null default false,
  total numeric not null check(total>=0), costo numeric not null check(costo>=0),
  consumo jsonb not null, motivo_cancelacion text,
  check((modalidad='mesa' and mesa is not null and mesa between 1 and 50) or (modalidad='llevar' and mesa is null))
);
create table public.lineas_pedido (
  pedido_id integer references public.pedidos, producto_id text references public.productos,
  cantidad integer not null check(cantidad>0), precio numeric not null check(precio>0),
  costo numeric not null check(costo>=0), primary key(pedido_id,producto_id)
);
create table public.comandas (
  id bigint generated always as identity primary key, pedido_id integer not null references public.pedidos,
  area text not null check(area in ('Cocina','Barra')),
  estado text not null check(estado in ('Pendiente','En preparación','Listo','Cancelado')),
  received_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(pedido_id,area)
);
create table public.movimientos (
  id bigint generated always as identity primary key, insumo_id text not null references public.insumos,
  cantidad bigint not null check(cantidad<>0), tipo text not null, referencia text not null,
  creado_en timestamptz not null default now()
);
create table public.mermas (
  id text primary key, insumo_id text not null references public.insumos, cantidad integer not null check(cantidad>0),
  motivo text not null, fecha date not null, registrado_en timestamptz, historico boolean not null,
  costo numeric not null check(costo>=0)
);
create table public.recomendaciones (
  id bigint generated always as identity primary key,
  tipo text not null check(tipo in ('compras','demanda','anomalías','precios')), datos jsonb not null,
  estado text not null check(estado in ('Pendiente','Aprobada','Rechazada')),
  creado_en timestamptz not null default now(), jornada date not null, motivo_revision text
);
create table public.compras (
  id bigint generated always as identity primary key, motivo text not null,
  estado text not null check(estado in ('Pendiente','Recibida')),
  creado_en timestamptz not null default now(), recibido_en timestamptz,
  recomendacion_id bigint unique references public.recomendaciones
);
create table public.lineas_compra (
  compra_id bigint references public.compras, insumo_id text references public.insumos,
  cantidad integer not null check(cantidad>0), costo_unitario numeric not null check(costo_unitario>0),
  primary key(compra_id,insumo_id)
);
create table public.auditoria (
  id bigint generated always as identity primary key, accion text not null, detalle text not null,
  actor text not null, creado_en timestamptz not null default now()
);

create index on public.insumos(proveedor_id);
create index on public.recetas(insumo_id);
create index on public.historial_precios(insumo_id);
create index on public.historial_precios(proveedor_id);
create index on public.lineas_pedido(producto_id);
create index on public.movimientos(insumo_id);
create index on public.mermas(insumo_id);
create index on public.lineas_compra(insumo_id);

do $$
declare tabla text;
begin
  foreach tabla in array array['personal','configuracion','sincronizacion','proveedores','insumos','productos',
    'recetas','historial_precios','pedidos','lineas_pedido','comandas','movimientos','mermas',
    'recomendaciones','compras','lineas_compra','auditoria']
  loop
    execute format('alter table public.%I enable row level security',tabla);
    execute format('revoke all on public.%I from public, anon, authenticated',tabla);
    if tabla not in ('personal','sincronizacion') then
      execute format('create policy solo_mediante_funciones on public.%I for all to authenticated using (false) with check(false)',tabla);
    end if;
  end loop;
end $$;
create policy rol_propio on public.personal for select to authenticated using(user_id=(select auth.uid()));
create policy version_para_personal on public.sincronizacion for select to authenticated
  using(exists(select 1 from public.personal where user_id=(select auth.uid())));
grant select on public.personal,public.sincronizacion to authenticated;
grant select, insert, update, delete on public.personal to service_role;
alter publication supabase_realtime add table public.sincronizacion;
