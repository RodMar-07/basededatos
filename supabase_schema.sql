-- ============================================================================
-- SISTEMA INNOVA — Esquema de Base de Datos y Seguridad (RLS)
-- Ejecutar completo en: Supabase Dashboard > SQL Editor > New query
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLA DE PERFILES (reemplaza el uso de user_metadata para el rol)
-- ----------------------------------------------------------------------------
-- IMPORTANTE: el rol NUNCA se guarda en auth.users.user_metadata porque esa
-- propiedad la puede modificar el propio usuario desde el navegador
-- (supabase.auth.updateUser). Aquí vive en una tabla protegida por RLS.

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text,
  rol text not null default 'basico' check (rol in ('admin', 'basico')),
  created_at timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- Función helper (SECURITY DEFINER = puede leer perfiles sin quedar atrapada
-- en su propia política RLS; evita la recursión infinita).
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- Trigger: cuando alguien se registra (auth.users), se crea automáticamente
-- su fila en perfiles con rol 'basico'. El rol JAMÁS se toma de lo que
-- mande el cliente en signUp(options.data) — así nadie puede auto-asignarse
-- 'admin' al registrarse.
create or replace function public.manejar_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, email, nombre, rol)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nombre', new.email), 'basico');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.manejar_nuevo_usuario();

-- Trigger: bloquea que un usuario cambie su propio rol (o el de otros)
-- a menos que quien ejecuta la operación ya sea admin. Esto es una segunda
-- capa de defensa además de RLS.
create or replace function public.bloquear_auto_ascenso()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.rol is distinct from old.rol and not public.is_admin() then
    raise exception 'No tienes permiso para cambiar el rol de un usuario.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bloquear_auto_ascenso on public.perfiles;
create trigger trg_bloquear_auto_ascenso
  before update on public.perfiles
  for each row execute procedure public.bloquear_auto_ascenso();

-- Políticas RLS de perfiles
drop policy if exists "ver propio perfil" on public.perfiles;
create policy "ver propio perfil" on public.perfiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "admins actualizan cualquier perfil" on public.perfiles;
create policy "admins actualizan cualquier perfil" on public.perfiles
  for update using (public.is_admin() or id = auth.uid());
  -- el trigger bloquear_auto_ascenso impide que un no-admin cambie "rol"

-- ----------------------------------------------------------------------------
-- 2. TABLA CLIENTES (ya existía en el proyecto; se agregan políticas)
-- ----------------------------------------------------------------------------
create table if not exists public.clientes (
  id bigint generated always as identity primary key,
  nombre text not null,
  correo text not null,
  telefono text not null,
  direccion text not null,
  created_at timestamptz not null default now()
);

alter table public.clientes enable row level security;

drop policy if exists "solo admin ve clientes" on public.clientes;
create policy "solo admin ve clientes" on public.clientes
  for select using (public.is_admin());

drop policy if exists "solo admin modifica clientes" on public.clientes;
create policy "solo admin modifica clientes" on public.clientes
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. TABLA PRODUCTOS (ya existía; se agregan políticas + validación)
-- ----------------------------------------------------------------------------
create table if not exists public.productos (
  id bigint generated always as identity primary key,
  nombre text not null,
  descripcion text not null,
  precio numeric(10,2) not null check (precio >= 0),
  stock integer not null check (stock >= 0),
  created_at timestamptz not null default now()
);

alter table public.productos enable row level security;

drop policy if exists "solo admin ve productos" on public.productos;
create policy "solo admin ve productos" on public.productos
  for select using (public.is_admin());

drop policy if exists "solo admin modifica productos" on public.productos;
create policy "solo admin modifica productos" on public.productos
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. TABLA PEDIDOS (nueva — antes estaba simulada en memoria)
-- ----------------------------------------------------------------------------
create table if not exists public.pedidos (
  id bigint generated always as identity primary key,
  codigo text not null unique,
  cliente_id bigint references public.clientes(id) on delete set null,
  cliente_nombre text not null,
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'Aprobado', 'Completado')),
  fecha date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.pedidos enable row level security;

-- Tanto admin como usuario básico gestionan pedidos (requisito del proyecto)
drop policy if exists "usuarios autenticados ven pedidos" on public.pedidos;
create policy "usuarios autenticados ven pedidos" on public.pedidos
  for select using (auth.uid() is not null);

drop policy if exists "usuarios autenticados modifican pedidos" on public.pedidos;
create policy "usuarios autenticados modifican pedidos" on public.pedidos
  for all using (auth.uid() is not null) with check (auth.uid() is not null);

-- ----------------------------------------------------------------------------
-- 5. TABLA TECNICOS (nueva — antes estaba simulada en memoria)
-- ----------------------------------------------------------------------------
create table if not exists public.tecnicos (
  id bigint generated always as identity primary key,
  codigo text not null unique,
  nombre text not null,
  especialidad text not null,
  disponible boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.tecnicos enable row level security;

drop policy if exists "usuarios autenticados ven tecnicos" on public.tecnicos;
create policy "usuarios autenticados ven tecnicos" on public.tecnicos
  for select using (auth.uid() is not null);

drop policy if exists "usuarios autenticados modifican tecnicos" on public.tecnicos;
create policy "usuarios autenticados modifican tecnicos" on public.tecnicos
  for all using (auth.uid() is not null) with check (auth.uid() is not null);

-- ----------------------------------------------------------------------------
-- 6. DATOS DE EJEMPLO PARA TÉCNICOS Y PEDIDOS (opcional, útil para la demo)
-- ----------------------------------------------------------------------------
insert into public.tecnicos (codigo, nombre, especialidad, disponible) values
  ('TEC-001', 'Roberto Sánchez', 'Instalación de Redes', true),
  ('TEC-002', 'María Fernández', 'Soporte de Software', false),
  ('TEC-003', 'Carlos López', 'Mantenimiento de Equipos', true)
on conflict (codigo) do nothing;

insert into public.pedidos (codigo, cliente_nombre, estado, fecha) values
  ('ORD-1001', 'Corporación Alpha', 'Pendiente', current_date - 3),
  ('ORD-1002', 'Servicios Omega', 'Aprobado', current_date - 4),
  ('ORD-1003', 'Industrias Zeta', 'Pendiente', current_date - 2)
on conflict (codigo) do nothing;

-- ----------------------------------------------------------------------------
-- 7. CÓMO CREAR TU PRIMER USUARIO ADMINISTRADOR
-- ----------------------------------------------------------------------------
-- 1. Registra una cuenta normal desde la pantalla de la aplicación (queda
--    como "básico" automáticamente).
-- 2. Vuelve aquí y ejecuta (cambia el correo):
--
--    update public.perfiles set rol = 'admin' where email = 'tu_correo@ejemplo.com';
--
-- Desde ese momento, ese usuario podrá ascender/descender a otros usuarios
-- desde el panel "Usuarios" dentro del sistema (nadie más puede hacerlo).
