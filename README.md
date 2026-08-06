# Sistema Innova

## Qué cambió respecto a la versión anterior

1. **Seguridad de roles corregida.** El rol (`admin` / `basico`) ya no se guarda en
   `user_metadata` (que el propio usuario podía editar desde la consola del
   navegador). Ahora vive en una tabla `perfiles` protegida con Row Level
   Security y un trigger que impide el auto-ascenso. Ver `supabase_schema.sql`.
2. **Pedidos y Técnicos ahora son reales**, guardados en Supabase (antes eran
   datos simulados en memoria que se perdían al recargar).
3. **Panel "Usuarios" (solo Administrador)** para promover o quitar el rol de
   administrador a otras cuentas — así se cumple el requisito de "creación de
   usuarios con 2 niveles" de forma segura, sin exponer una service_role key
   en el frontend.
4. **Validaciones de formularios** más completas (correo, teléfono, precio y
   stock no negativos, longitudes mínimas).
5. **Rediseño visual** con paleta oscura + acento cian, tipografías Space
   Grotesk / Inter / JetBrains Mono, e iconos de `lucide-react`.
6. Se eliminó el backend Express (`/backend`) porque no era usado por el
   frontend — todo el acceso a datos ya iba directo a Supabase.

## 1. Configurar la base de datos

1. Entra a tu proyecto de Supabase → **SQL Editor** → *New query*.
2. Pega y ejecuta el contenido completo de `supabase_schema.sql`.
3. Registra una cuenta desde la app (queda como "básico" automáticamente).
4. Vuelve al SQL Editor y ejecútalo para volverla administrador:
   ```sql
   update public.perfiles set rol = 'admin' where email = 'tu_correo@ejemplo.com';
   ```
5. Desde ese momento, esa cuenta puede promover a otras desde el panel
   **Usuarios** dentro del sistema.

## 2. Ejecutar en local

```bash
cd frontend
npm install
npm run dev
```

## 3. Desplegar en Vercel

1. Sube este repositorio a GitHub.
2. En Vercel: *New Project* → selecciona el repo → **Root Directory:
   `frontend`** → Framework Preset: Vite.
3. Deploy. Las credenciales de Supabase ya están en `src/supabaseClient.js`
   (la anon key es pública por diseño; la seguridad real la dan las
   políticas RLS del paso 1, no el secreto de esa key).
