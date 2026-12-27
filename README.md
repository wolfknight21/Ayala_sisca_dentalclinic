# SISCA · Clínica Dental Ayala

Sistema de gestión: citas, expedientes con odontograma, tratamientos, reportes en PDF, usuarios, roles, permisos, auditoría, copias de seguridad y configuración del negocio.

La app son archivos estáticos hechos con Next.js que se publican en GitHub Pages. El navegador consulta Supabase directamente y las reglas de la base de datos (RLS) deciden qué puede ver y cambiar cada persona.

## Puesta en marcha

1. **Base de datos.** En Supabase, abre *SQL Editor*, pega `supabase/migrations/20261227000000_esquema_inicial.sql` y ejecútalo una sola vez, en un proyecto vacío.
2. **Función de usuarios.** En *Edge Functions*, crea una función llamada `usuarios` con el contenido de `supabase/functions/usuarios/index.ts` y desactiva *Verify JWT*: la función comprueba la sesión y los permisos por su cuenta. Sin ella no se pueden crear cuentas desde la app.
3. **Primer administrador.** En *Authentication > Users > Add user*, crea la cuenta con *Auto Confirm User*. Después ejecuta en el SQL Editor:
   ```sql
   select public.asignar_primer_admin('tu-correo@ejemplo.com');
   ```
   Los demás usuarios se crean desde la app.
4. **Registro público.** En *Authentication > Sign In / Providers*, desactiva *Allow new users to sign up*.
5. **Correos.** En *Authentication > URL Configuration*, pon la dirección de la app en *Site URL* y agrega la misma dirección terminada en `/auth/nueva-contrasena/` a *Redirect URLs*. Para uso real configura un SMTP propio: el correo incluido en Supabase tiene límites muy bajos.
6. **Publicar.** En GitHub, *Settings > Pages > Source*, elige *GitHub Actions*. Cada cambio en `main` se publica solo. Con el plan gratuito de GitHub, el repositorio debe seguir siendo público.

La dirección de Supabase y la clave pública están en `.github/workflows/publicar.yml`. **Nunca** pongas ahí ni en el código la clave secreta (`sb_secret_...` o `service_role`).

Para trabajar en tu equipo, copia `.env.example` a `.env.local`, complétalo y ejecuta `pnpm install` y `pnpm dev`.

## Quién puede hacer qué

| Rol | Acceso inicial |
|---|---|
| Administrativo | Todo. Su acceso no se puede reducir |
| Odontólogos | Citas, pacientes, expedientes y tratamientos, incluido eliminar |
| Asistente | Citas, sin eliminar |

- Los permisos se comprueban en la base de datos, no solo en la pantalla.
- Nadie puede otorgar permisos que no tiene, y siempre queda al menos un administrador activo.
- Los doctores que aparecen en Citas son los usuarios activos con el rol Odontólogos.
- Los permisos nuevos que crees en la pantalla de Permisos no cambian nada hasta que un módulo los use.
- Las copias de seguridad incluyen los datos clínicos y del negocio, no las cuentas ni los roles.
- La sesión se cierra tras 30 minutos sin uso. Sin "Recordarme", también al cerrar la pestaña.
- Los números automáticos no se repiten, pero pueden saltarse alguno si un guardado falla.

## Pruebas

Las pruebas crean y borran datos, así que solo aceptan un Supabase local (`supabase start`) recién migrado, con un administrador `admin@clinicaayala.test` y contraseña `Prueba-2026!`.

```bash
pnpm typecheck
pnpm build && pnpm test:e2e
```
