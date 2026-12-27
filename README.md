# SISCA · Clínica Dental Ayala

Sistema de gestión: citas, expedientes con odontograma, tratamientos, usuarios, roles, permisos, auditoría y configuración del negocio. Hecho con Next.js y Supabase.

## Puesta en marcha

1. **Base de datos.** En Supabase, abre *SQL Editor*, pega el contenido de `supabase/migrations/20261227000000_esquema_inicial.sql` y ejecútalo una sola vez, en un proyecto vacío. No carga pacientes, citas ni usuarios de ejemplo.
2. **Primer administrador.** En *Authentication > Users > Add user*, crea tu cuenta con *Auto Confirm User*. Después ejecuta en el SQL Editor:
   ```sql
   select public.asignar_primer_admin('tu-correo@ejemplo.com');
   ```
   Los demás usuarios se crean desde la app.
3. **Registro público.** En *Authentication > Sign In / Providers*, desactiva *Allow new users to sign up*.
4. **Variables de entorno.** Copia `.env.example` a `.env.local` y complétalo. En producción, define las mismas tres variables en el servicio donde publiques la app. `SUPABASE_SECRET_KEY` es secreta: nunca la subas a GitHub.
5. **Correos.** En *Authentication > URL Configuration*, pon la dirección de la app en *Site URL* y agrega `https://TU-DOMINIO/auth/callback**` a *Redirect URLs*. Para uso real configura un SMTP propio: el correo incluido en Supabase tiene límites muy bajos.

```bash
pnpm install
pnpm dev
```

## Quién puede hacer qué

| Rol | Acceso inicial |
|---|---|
| Administrativo | Todo. Su acceso no se puede reducir |
| Odontólogos | Citas, pacientes, expedientes y tratamientos, incluido eliminar |
| Asistente | Citas, sin eliminar |

- Los permisos se comprueban en la base de datos (RLS), no solo en la pantalla.
- Nadie puede otorgar permisos que no tiene, y siempre queda al menos un administrador activo.
- Los doctores que aparecen en Citas son los usuarios activos con el rol Odontólogos.
- Los permisos nuevos que crees en la pantalla de Permisos no cambian nada hasta que un módulo los use.
- La sesión se cierra tras 30 minutos sin uso.
- Los números automáticos no se repiten, pero pueden saltarse alguno si un guardado falla.

## Pruebas

Las pruebas crean y borran datos, así que solo aceptan un Supabase local (`supabase start`) recién migrado, con un administrador `admin@clinicaayala.test` y contraseña `Prueba-2026!`.

```bash
pnpm typecheck
pnpm build && pnpm test:e2e
```
