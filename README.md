# SISCA · Clínica Dental Ayala

Sistema de gestión: citas, expedientes con odontograma, evolución del paciente con fotos y radiografías, tratamientos, reportes en PDF, usuarios, roles, permisos, auditoría, copias de seguridad y configuración del negocio.

La app son archivos estáticos hechos con Next.js que se publican en GitHub Pages. El navegador consulta Supabase directamente y las reglas de la base de datos (RLS) deciden qué puede ver y cambiar cada persona.

**App publicada:** https://wolfknight21.github.io/Ayala_sisca_dentalclinic/

## Estado

- [x] Tablas, reglas de acceso y función `usuarios` creadas en Supabase
- [x] App publicada en GitHub Pages
- [x] Direcciones de la app configuradas en Supabase (*Site URL* y *Redirect URLs*)
- [x] Registro público cerrado: solo entran las personas creadas en **Usuarios**

## Pendientes

- [ ] **Tener siempre dos usuarios Administrativos**, para que uno pueda ayudar al otro si olvida su contraseña.
- [ ] **Conectar un servicio de correo (SMTP)** para que "¿Olvidaste tu contraseña?" funcione con todo el equipo. El correo incluido en Supabase [solo envía a los miembros de la cuenta de Supabase](https://supabase.com/docs/guides/auth/auth-smtp), con un máximo de 2 correos por hora. Se puede usar una cuenta de Gmail de la clínica.

El SMTP no hace falta para empezar: mientras tanto, un administrador puede cambiar la contraseña de cualquier persona en **Usuarios**.

## Integraciones futuras

Ideas para que el sistema destaque frente a otros parecidos.

| Integración | Qué aporta | Estado |
|---|---|---|
| **Recordatorio por WhatsApp** | Un botón en cada cita abre WhatsApp con el mensaje escrito: fecha, hora y doctor. No tiene costo; el envío automático necesitaría un servicio de pago | Pendiente |
| **[Evolución del odontograma](#25-evolución-del-odontograma)** | Compara la boca del paciente entre visitas | ✅ Integrada |
| **[Fotos y radiografías](#26-fotos-y-radiografías)** | Guarda en la ficha las imágenes del paciente y compara el antes y el después | ✅ Integrada |
| **Plan de tratamiento con firma** | El paciente ve en la tablet lo que se le hará, firma ahí mismo y recibe el PDF | Pendiente |
| **Pacientes por volver** | Lista de quienes llevan más de 6 meses sin visita, con botón de WhatsApp para invitarlos | Pendiente |

## Funciones del sistema

Cada función tiene un gráfico con su recorrido, la lista de lo que se puede hacer y, en **Por dentro**, cómo lo resuelve el sistema.

### Cómo funciona en general

```mermaid
flowchart LR
  A[Persona en el navegador] -->|abre la página| B[GitHub Pages]
  A -->|inicia sesión, consulta y guarda| C[Supabase]
  C --> D{¿Su rol tiene el permiso?}
  D -->|Sí| E[(Base de datos)]
  D -->|No| F[No entrega ni cambia nada]
  E -->|cada cambio| G[Auditoría]
```

1. GitHub Pages entrega la aplicación, que son archivos sin datos de pacientes.
2. Al iniciar sesión, Supabase identifica a la persona y le indica a la aplicación sus roles y permisos. Con eso se arma el menú.
3. Cada vez que se consulta o se guarda algo, la base de datos vuelve a revisar el permiso. Ocultar un botón no es la protección: la protección está en la base.
4. Al guardar, la aplicación revisa los datos, la base aplica sus propias reglas, la auditoría anota el cambio y la pantalla se actualiza.

### Fase 1: Funciones principales

#### 1. Gestión de citas

```mermaid
flowchart LR
  A[Llenar los datos de la cita] --> B{¿Tiene permiso de citas?}
  B -->|No| X[No se guarda]
  B -->|Sí| C{¿El doctor está libre a esa hora?}
  C -->|No| Y[Avisa y pide otra hora]
  C -->|Sí| D[(Guarda la cita con su número)]
  D -->|cada cambio| E[Auditoría]
```

- Registrar citas con número automático (CIT001, CIT002...)
- Fecha, hora de inicio y hora de fin
- Paciente y teléfono
- Tipo de consulta: limpieza, extracción, revisión, ortodoncia, blanqueamiento, endodoncia, implante o urgencia
- Doctor asignado
- Estado: pendiente, confirmada, en progreso, completada o cancelada
- Editar y eliminar citas

**Por dentro:** se guardan en la tabla `appointments`. El número lo asigna la base de datos y no se puede modificar. La base rechaza dos citas del mismo doctor que se crucen en horario, salvo las canceladas. Si no hay hora de fin, reserva 30 minutos. La lista de doctores sale de los usuarios activos con el rol Odontólogos. Usa el permiso `P006`, y para eliminar también `P013`.

#### 2. Consulta de citas

```mermaid
flowchart LR
  A[Abrir Citas] -->|carga las citas| B[(Base de datos)]
  B --> C[Lista completa en el navegador]
  C -->|paciente, tipo, doctor o período| D[Citas filtradas]
  D --> E[Contador de encontradas]
  D --> F[Exportar a Excel]
```

- Buscar por paciente
- Filtrar por tipo de consulta y por doctor asignado
- Ver citas de hoy, de la semana y del mes
- Ver citas pendientes, confirmadas y completadas
- Limpiar filtros
- Muestra cuántas citas se encontraron del total
- Exportar el resultado a Excel (CSV)

**Por dentro:** las citas se cargan al abrir la pantalla y los filtros se aplican en el navegador, por eso responden al instante. "Hoy" se calcula con la hora de Guatemala. El archivo exportado contiene solo las citas filtradas.

#### 3. Panel de control

```mermaid
flowchart LR
  A[Abrir el panel] -->|pide los datos| B[(Base de datos)]
  B --> C{¿Qué permite su rol?}
  C -->|citas| D[Cantidades y resumen de citas]
  C -->|módulos| E[Accesos directos]
```

- Cantidad de citas de hoy, de la semana y del mes
- Citas pendientes, completadas y canceladas
- Resumen de citas por día, semana y mes
- Accesos directos a los módulos
- Estadísticas de usuarios, roles y permisos

**Por dentro:** los números se calculan con las citas guardadas cada vez que se abre el panel. Cada persona ve solo los accesos que permite su rol.

#### 4. Expedientes clínicos

```mermaid
flowchart LR
  A[Nueva ficha] --> B{¿Tiene número de cita?}
  B -->|Sí| C[Completa los datos vacíos]
  B -->|No| D[Se escriben a mano]
  C --> E[Guardar]
  D --> E
  E -->|todo o nada| F[(Paciente, ficha y odontograma)]
  F --> G[Imprimir o descargar PDF]
```

- Crear una ficha clínica con número automático (EXP001, EXP002...)
- Número de cita
- Nombre, edad, sexo y teléfono del paciente
- Nombre del médico y motivo de la consulta
- Buscar por paciente o número de ficha
- Editar y eliminar expedientes
- Imprimir la ficha o descargarla en PDF
- Exportar la lista a Excel (CSV)

**Por dentro:** al escribir un número de cita se completan el paciente, el teléfono, el médico y el motivo que sigan vacíos. La función `guardar_expediente` guarda paciente, ficha y odontograma en una sola operación: se guarda todo o no se guarda nada. Si en una ficha nueva coinciden el nombre y el teléfono, usa el paciente que ya existe en vez de duplicarlo. Un expediente con tratamientos no se puede eliminar hasta quitar primero los tratamientos. Usa `P007` para ver, `P005` y `P008` para editar, y también `P013` para eliminar.

#### 5. Historia médica y odontológica

```mermaid
flowchart LR
  A[Historia médica] --> D[Ficha del paciente]
  B[Historia odontológica y dolor] --> D
  C[Una evaluación de la oclusión] --> D
  D -->|Guardar| E[(Base de datos)]
  E --> F[Ficha en PDF]
```

- Historia médica anterior: diabetes, alergias, hepatitis, embarazo, enfermedades cardiovasculares y otras
- Historia odontológica anterior: hemorragia, infecciones, alergias y reacción a la anestesia
- Dolor dentario
- Evaluación de la oclusión: normoclusión, maloclusión clase 1, 2 y 3, o no evaluable

**Por dentro:** es parte de la misma ficha (`clinical_records`). Solo se puede elegir una evaluación de la oclusión.

#### 6. Odontograma

```mermaid
flowchart LR
  A[Clic en una pieza] --> B{¿Qué estado tiene?}
  B -->|normal| C[Queda sin marca]
  B -->|caries, extracción, tratamiento, corona o puente| D[Muestra color y letra]
  C --> E[Guardar la ficha]
  D --> E
  E -->|solo piezas marcadas| F[(Base de datos)]
```

- Muestra las 32 piezas dentales del paciente
- Marcar el estado de cada pieza: normal, caries, extracción, tratamiento, corona o puente
- Identificar cada estado por color y letra
- Resumen de las piezas marcadas
- Observaciones sobre las piezas
- Limpiar el odontograma

**Por dentro:** la tabla `tooth_conditions` guarda solo las piezas marcadas; las que no aparecen están normales. Los cambios quedan guardados al presionar **Guardar** en la ficha.

#### 7. Tratamientos

```mermaid
flowchart LR
  A[Elegir el expediente y llenar los datos] --> C{¿El valor es mayor que cero?}
  C -->|No| X[Avisa y no guarda]
  C -->|Sí| D{¿Tiene permiso de tratamientos?}
  D -->|No| Y[No se guarda]
  D -->|Sí| E[(Guarda con su número)]
  E -->|cada cambio| F[Auditoría]
```

- Registrar tratamientos con número automático (TRT001, TRT002...)
- Seleccionar el expediente y cargar los datos del paciente
- Fecha del tratamiento
- Número de pieza dental, o general
- Descripción del tratamiento
- Valor
- Editar y eliminar tratamientos

**Por dentro:** cada fila de `treatments` pertenece a un expediente. El valor debe ser mayor que cero. Usa `P009`, y para eliminar también `P013`.

#### 8. Plan de tratamientos

```mermaid
flowchart LR
  A[(Tratamientos guardados)] --> B[Lista completa]
  B -->|paciente, teléfono, médico o motivo| C[Tratamientos filtrados]
  C --> D[Valor total y cantidad]
  C --> E[Exportar a Excel]
```

- Consultar los tratamientos registrados
- Buscar por paciente, teléfono, médico o motivo de la consulta
- Calcular el valor total y la cantidad de tratamientos
- Exportar a Excel (CSV)

**Por dentro:** el total corresponde a los tratamientos filtrados y se suma en centavos para evitar errores de redondeo. El plan de cada paciente también aparece en su ficha y en el PDF.

#### 9. Reportes

```mermaid
flowchart LR
  A[Elegir el período] --> B{¿Qué permite su rol?}
  B -->|citas| C[Citas por estado, tipo y doctor]
  B -->|tratamientos| D[Valor por médico]
  C --> E[Reporte]
  D --> E
  E --> F[Imprimir o descargar PDF]
```

- Elegir un período: hoy, esta semana, este mes, este año o fechas propias
- Citas por estado, por tipo de consulta y por doctor
- Valor de los tratamientos por médico
- Imprimir o descargar en PDF

**Por dentro:** usa `P010`, pero cada persona ve solo las áreas que ya puede consultar: las citas con `P006` y los tratamientos con `P009`. El PDF se crea en el navegador, sin enviar los datos a otro servicio.

#### 10. Historial y auditoría

```mermaid
flowchart LR
  A[Alguien crea, edita o elimina] --> B[(Base de datos)]
  B -->|lo anota sola| C[(Historial)]
  C --> D{¿Tiene permiso de auditoría?}
  D -->|Sí| E[Ve quién, cuándo y qué cambió]
  D -->|No| F[No ve el historial]
```

- Registro de lo que cada usuario creó, editó o eliminó
- Datos anteriores y datos nuevos de cada cambio
- Cambios de contraseña hechos desde Usuarios, y copias descargadas o restauradas
- Filtrar por módulo, acción y correo del usuario

**Por dentro:** la base de datos anota los cambios sola en `audit_log`, sin depender de la pantalla. Desde la aplicación nadie puede editar ni borrar ese historial. Nunca guarda las contraseñas. Usa `P014`.

#### 11. Configuración del negocio

```mermaid
flowchart LR
  A[Nombre, logotipo y contacto] -->|Guardar| B{¿Tiene permiso de configurar?}
  B -->|No| X[No se guarda]
  B -->|Sí| C[(Datos de la clínica)]
  C --> D[Inicio de sesión]
  C --> E[Menú y pestaña]
  C --> F[Fichas y reportes en PDF]
```

- Nombre comercial, dirección y teléfono
- Logotipo
- Correo de soporte

**Por dentro:** es una sola fila en `business_settings`. El nombre y el logotipo aparecen en el inicio de sesión, el menú, la pestaña del navegador y los PDF. Son datos públicos, porque se muestran antes de iniciar sesión. El logotipo se reduce a 256 píxeles al elegirlo. Usa `P015`.

### Fase 2: Funciones administrativas

#### 12. Usuarios

```mermaid
flowchart LR
  A[Crear, editar o eliminar un usuario] --> B[Función segura en Supabase]
  B --> C{¿Tiene permiso y no supera sus propios permisos?}
  C -->|No| X[Rechaza el cambio]
  C -->|Sí| D[(Cuenta y roles)]
  D -->|cada cambio| E[Auditoría]
```

- Código automático (USR001, USR002...), nombre y apellido
- Teléfono, email y dirección
- Usuario y contraseña
- Opción para bloquear un usuario
- Asignar roles a cada usuario y ver qué funciones le permiten
- Buscar por código o nombre
- Editar y eliminar usuarios

**Por dentro:** las cuentas se crean, editan y eliminan con la función `usuarios`, que se ejecuta en Supabase. Es la única que usa la clave secreta, y esa clave nunca llega al navegador. Supabase guarda la contraseña protegida, así que nadie puede verla, solo cambiarla. Para entrar se usa el email, no el campo Usuario. Nadie puede modificar a alguien con más permisos que los suyos. Usa `P001`.

#### 13. Roles

```mermaid
flowchart LR
  P[Permisos] -->|se agrupan en| R[Rol]
  R -->|se asigna a| U[Usuario]
  U --> S[Suma de los permisos de sus roles]
  S --> M[Módulos y botones que puede usar]
```

- Administrativo: acceso total al sistema
- Odontólogos: área clínica y pacientes
- Asistente: soporte y citas
- Crear roles propios con código, nombre y descripción
- Seleccionar los permisos que tendrá cada rol
- Muestra cuántos permisos están seleccionados
- Matriz para comparar lo que permite cada rol

**Por dentro:** un rol es un grupo de permisos. Si una persona tiene varios roles, sus permisos se suman. Los tres roles iniciales no se pueden eliminar, y tampoco uno que esté asignado a alguien. El contador empieza en 0 hasta que se selecciona un rol de la lista. Usa `P002`.

#### 14. Permisos

```mermaid
flowchart LR
  A[Alguien usa una función] --> B{¿Tiene el rol Administrativo?}
  B -->|Sí| P[Permitido]
  B -->|No| C{¿Su rol tiene el permiso y está activo?}
  C -->|Sí| P
  C -->|No| N[No permitido]
```

- Código, nombre y descripción del permiso
- Estado del permiso: activo o inactivo
- 14 permisos del sistema, detallados en la [matriz de funciones](#matriz-de-funciones-por-rol)

**Por dentro:** la función `tiene_permiso` responde si la persona conectada tiene un permiso, y las reglas de cada tabla la consultan. Al desactivar un permiso, lo pierden todos los roles menos Administrativo. Un permiso nuevo se puede crear y asignar, pero **no cambia nada hasta que se programe la función que lo use**. Para combinar funciones que ya existen basta con crear un rol. Usa `P003`.

### Fase 3: Seguridad y protección de la información

#### 15. Inicio de sesión

```mermaid
flowchart LR
  A[Correo y contraseña] --> B{¿Son correctos?}
  B -->|No| X[Avisa el error]
  X -->|olvidó la contraseña| Y[Enlace por correo]
  B -->|Sí| C{¿Marcó Recordarme?}
  C -->|Sí| D[Conserva la sesión en el equipo]
  C -->|No| E[Termina al cerrar la pestaña]
```

- Ingreso con correo electrónico y contraseña
- Mostrar u ocultar la contraseña
- Avisa cuando las credenciales son incorrectas
- Opción "Recordarme"
- Opción "¿Olvidaste tu contraseña?"
- Contactar soporte

**Por dentro:** Supabase comprueba la contraseña y limita los intentos repetidos. Con "Recordarme" la sesión se conserva en el equipo; sin esa opción termina al cerrar la pestaña. La recuperación envía un enlace por correo y necesita el SMTP que está en [Pendientes](#pendientes) para llegar a todo el equipo.

#### 16. Protección de acceso

```mermaid
flowchart LR
  A[Abrir un módulo] --> B{¿Inició sesión?}
  B -->|No| X[Regresa al inicio de sesión]
  B -->|Sí| C{¿Está bloqueado?}
  C -->|Sí| Y[Sin acceso]
  C -->|No| D{¿Su rol lo permite?}
  D -->|No| Z[Regresa al panel y avisa]
  D -->|Sí| E[Muestra el módulo]
```

- Evita que una persona entre a los módulos sin iniciar sesión
- Evita que los usuarios ingresen a módulos que no pertenecen a su rol
- Regresa al inicio de sesión a quien no ha ingresado
- Bloquea a un usuario sin borrar sus datos

**Por dentro:** todas las tablas tienen reglas de acceso (RLS). Aunque alguien escriba la dirección de un módulo o consulte la base directamente, no recibe datos sin el permiso. El bloqueo se revisa en cada consulta, por eso corta el acceso aunque la persona ya tuviera la sesión abierta.

#### 17. Control de acciones sensibles

```mermaid
flowchart LR
  A[Presionar Eliminar] --> B{¿Confirma?}
  B -->|No| X[No cambia nada]
  B -->|Sí| C{¿Tiene permiso?}
  C -->|No| X
  C -->|Sí| D{¿Dejaría al sistema sin administrador?}
  D -->|Sí| X
  D -->|No| E[(Elimina el registro)]
  E --> F[Auditoría]
```

- Pide confirmación antes de eliminar un registro o restaurar una copia
- Eliminar citas, expedientes y tratamientos necesita un permiso aparte
- Siempre queda al menos un administrador activo

**Por dentro:** la base rechaza cualquier cambio que deje al sistema sin un administrador activo. Las eliminaciones quedan en la auditoría con los datos que tenía el registro.

#### 18. Cierre de sesión

```mermaid
flowchart LR
  A[Sesión abierta] -->|29 minutos sin uso| B[Aviso de cierre]
  B --> C{¿Hubo actividad?}
  C -->|Sí| A
  C -->|No, pasó 1 minuto| D[Cierra la sesión]
  A -->|Cerrar Sesión| D
  D --> E[Limpia los datos en pantalla]
```

- Salir desde el menú del usuario
- Cierre automático tras 30 minutos sin uso, con aviso un minuto antes

**Por dentro:** la actividad se comparte entre las pestañas abiertas, así que trabajar en una mantiene activas las demás. Al salir, la página se carga de nuevo para que no queden datos de pacientes en memoria.

#### 19. Copias de seguridad y restauración

```mermaid
flowchart LR
  A[(Datos actuales)] -->|descargar| B[Copia completa .json]
  A -->|descargar| C[Excel para consultar]
  B -->|restaurar| D{¿Confirma?}
  D -->|No| X[No cambia nada]
  D -->|Sí| E[Descarga una copia de lo actual]
  E --> F[(Reemplaza los datos)]
```

- Descargar una copia completa (.json)
- Descargar los datos clínicos en Excel, para consultarlos
- Descargar todas las fotos y radiografías (.zip)
- Restaurar el sistema a partir de una copia anterior

**Por dentro:** la copia incluye pacientes, citas, expedientes, odontogramas con su evolución, tratamientos y configuración, no las cuentas ni los roles. De las fotos y radiografías guarda los datos, no el archivo: al restaurar vuelven a su ficha las que sigan en Supabase. Restaurar **reemplaza** los datos actuales; antes descarga una copia de lo que había, y si algo falla no cambia nada. El archivo contiene datos médicos sin cifrar, así que debe guardarse en un lugar seguro. Usa `P016`.

#### 20. Cifrado

```mermaid
flowchart LR
  A[Navegador] <-->|viaja cifrado por HTTPS| B[Supabase]
  B <-->|se guarda cifrada con AES-256| C[(Base de datos)]
```

- Protege la información guardada y la que viaja por internet

**Por dentro:** Supabase guarda la base de datos cifrada (AES-256) y todas las conexiones usan HTTPS.

### Fase 4: Navegación y funcionamiento

#### 21. Menú principal

```mermaid
flowchart LR
  A[Iniciar sesión] --> B[Lee sus roles y permisos]
  B --> C[Arma el menú]
  C --> D[Solo los módulos permitidos]
  E[(Datos de la clínica)] -->|nombre y logotipo| C
```

- Acceso a los módulos que permite el rol
- Muestra el logotipo, el nombre comercial y los datos del usuario que ingresó

#### 22. Uso en computadora, tablet y celular

```mermaid
flowchart LR
  A[Abrir el sistema] --> B{¿Qué tamaño tiene la pantalla?}
  B -->|grande| C[Menú completo arriba]
  B -->|pequeña| D[Menú desplegable]
  A --> E{¿Desde dónde imprime?}
  E -->|computadora| F[Abre la ventana de impresión]
  E -->|teléfono o tablet| G[Descarga el PDF]
```

- La pantalla usa todo el ancho disponible y se acomoda a cada tamaño
- Menú desplegable en pantallas pequeñas

**Por dentro:** en teléfonos y tablets, **Imprimir** descarga el PDF para imprimirlo desde el propio dispositivo.

#### 23. Base de datos en línea

```mermaid
flowchart LR
  A[Guardar un cambio] --> B{¿Hay internet?}
  B -->|Sí| C[(Supabase)]
  C --> D[Disponible en cualquier equipo]
  B -->|No| E[Avisa y no guarda el cambio]
```

- Guarda toda la información en Supabase, disponible desde cualquier equipo con internet

**Por dentro:** no funciona sin conexión. Si falla internet, la aplicación avisa y no guarda el cambio.

#### 24. Actualizaciones del sistema

```mermaid
flowchart LR
  A[Mejora en el código] -->|se sube a main| B[GitHub Actions]
  B -->|publica| C[GitHub Pages]
  C --> D[Aplicación actualizada]
  D -->|usa los mismos datos| E[(Supabase)]
```

- Instala mejoras y correcciones sin perder la información

**Por dentro:** cada cambio en `main` publica la aplicación de nuevo con GitHub Actions. Los datos están aparte, en Supabase, y publicar no los modifica.

### Fase 5: Evolución del paciente

#### 25. Evolución del odontograma

```mermaid
flowchart LR
  A[Guardar la ficha] --> B{¿Cambió el odontograma?}
  B -->|No| X[No agrega nada]
  B -->|Sí| C[(Guarda el estado de ese día)]
  C --> D[Lista de visitas]
  D -->|elegir dos fechas| E[Antes y después]
  E --> F[Piezas que cambiaron]
```

- Guarda solo el estado del odontograma de cada día en que cambia
- Lista de visitas con la cantidad de cambios
- Dos odontogramas juntos, antes y después, con las piezas que cambiaron resaltadas
- Resumen de cada cambio, por ejemplo "16 Caries → Tratamiento"

**Por dentro:** la tabla `odontogram_history` tiene un registro por ficha y por día. Lo escribe la base de datos al guardar la ficha; desde la aplicación nadie puede editarlo. Lo que se marca y se corrige el mismo día no cuenta como cambio. Si el paciente tiene varias fichas, se muestran todas en la misma línea de tiempo. Usa `P007` para ver.

#### 26. Fotos y radiografías

```mermaid
flowchart LR
  A[Imagen de otra aplicación o de la cámara] -->|elegir o pegar| B[El navegador la reduce]
  B --> C{¿Tiene permiso de editar historias?}
  C -->|No| X[No se guarda]
  C -->|Sí| D[(Espacio privado de Supabase)]
  D --> E[Galería del paciente]
  E -->|marcar dos| F[Antes y después]
```

- Subir una o varias imágenes JPG, PNG o WebP, o pegarlas con Ctrl + V
- Tipo de imagen: radiografía, fotografía, odontograma u otra
- Fecha, pieza dental y nota
- Filtrar por pieza y ampliar cada imagen
- Comparar dos imágenes lado a lado
- Eliminar imágenes

**Por dentro:** la aplicación con la que se toma la imagen no se conecta con el sistema: se exporta como JPG o PNG y se sube a la ficha. El navegador la reduce a 2400 píxeles y le quita datos ocultos, como la ubicación. Se guarda en el espacio privado `imagenes-clinicas` y se abre con enlaces temporales. Es para consulta: conserva la radiografía original en la aplicación que la tomó. El plan gratuito de Supabase incluye 1 GB para archivos. Usa `P007` para ver, `P008` para subir, y también `P013` para eliminar.

## Instalación desde cero

Estos pasos ya están hechos en la app publicada. Solo sirven para instalar SISCA en otro proyecto de Supabase.

1. **Base de datos.** En Supabase, abre *SQL Editor*, pega y ejecuta los archivos de `supabase/migrations`, en el orden de su nombre y una sola vez cada uno, en un proyecto vacío.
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

### Matriz de funciones por rol

Estos son los permisos iniciales. Se cambian en la pantalla **Roles**, donde también se ve la matriz al día.

| Función | Qué permite | Administrativo | Odontólogos | Asistente |
|---|---|:---:|:---:|:---:|
| Gestionar Usuarios | Crear, editar y eliminar usuarios | ✅ | — | — |
| Gestionar Roles | Administrar roles del sistema | ✅ | — | — |
| Gestionar Permisos | Configurar permisos | ✅ | — | — |
| Ver Pacientes | Consultar información de pacientes | ✅ | ✅ | ✅ |
| Editar Pacientes | Modificar datos de pacientes | ✅ | ✅ | — |
| Agendar Citas | Crear y modificar citas | ✅ | ✅ | ✅ |
| Ver Historias Clínicas | Acceso a historiales médicos | ✅ | ✅ | — |
| Editar Historias Clínicas | Modificar historiales | ✅ | ✅ | — |
| Gestionar Tratamientos | Administrar tratamientos | ✅ | ✅ | — |
| Ver Reportes | Reportes de las áreas a las que el rol tiene acceso | ✅ | — | — |
| Eliminar Registros | Eliminar citas, expedientes y tratamientos | ✅ | ✅ | — |
| Ver Auditoría | Consultar el historial de cambios | ✅ | — | — |
| Configurar Negocio | Nombre comercial, dirección, logotipo y contacto | ✅ | — | — |
| Copias de Seguridad | Descargar y restaurar todos los datos clínicos | ✅ | — | — |

### Qué significa "Bloqueado"

En **Usuarios**, al marcar **Bloqueado** esa persona ya no puede entrar a SISCA ni ver datos, pero su cuenta y su historial se conservan. Sirve cuando alguien deja la clínica o sale de vacaciones y no quieres eliminar su usuario.

Para devolverle el acceso, desmarca la casilla y guarda. No puedes bloquear tu propia cuenta. En la app, esta explicación aparece al pasar el mouse sobre el círculo de **?** junto a la casilla.

### Otras reglas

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
