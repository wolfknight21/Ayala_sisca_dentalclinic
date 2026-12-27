-- SISCA · Clínica Dental Ayala
-- Esquema completo: tablas, permisos por rol (RLS), auditoría y datos base.
-- No incluye pacientes, citas ni usuarios de ejemplo.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Numeración automática (CIT001, EXP001, TRT001, USR001)
-- ---------------------------------------------------------------------------
create sequence public.seq_citas;
create sequence public.seq_expedientes;
create sequence public.seq_tratamientos;
create sequence public.seq_usuarios;

create function public.formato_codigo(prefijo text, n bigint)
returns text language sql immutable set search_path = ''
as $$ select prefijo || lpad(n::text, greatest(3, length(n::text)), '0') $$;

-- ---------------------------------------------------------------------------
-- Usuarios, roles y permisos
-- ---------------------------------------------------------------------------
create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (length(trim(codigo)) > 0),
  nombre text not null check (length(trim(nombre)) > 0),
  descripcion text not null default '',
  activo boolean not null default true,
  sistema boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (length(trim(codigo)) > 0),
  nombre text not null check (length(trim(nombre)) > 0),
  descripcion text not null default '',
  sistema boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  primary key (role_id, permission_id)
);
create index on public.role_permissions (permission_id);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  codigo text not null unique
    default public.formato_codigo('USR', nextval('public.seq_usuarios')),
  nombre text not null default '',
  apellido text not null default '',
  telefono text,
  email text not null,
  direccion text,
  usuario text unique,
  bloqueado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete restrict,
  primary key (user_id, role_id)
);
create index on public.user_roles (role_id);

-- ---------------------------------------------------------------------------
-- Área clínica
-- ---------------------------------------------------------------------------
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  edad integer check (edad between 0 and 130),
  sexo text check (sexo in ('Masculino', 'Femenino')),
  telefono text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.patients (lower(nombre));

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  no_cita text not null unique
    default public.formato_codigo('CIT', nextval('public.seq_citas')),
  fecha_cita date not null,
  hora_inicio time not null,
  hora_fin time,
  paciente_nombre text not null check (length(trim(paciente_nombre)) > 0),
  telefono text,
  tipo_consulta text not null check (tipo_consulta in
    ('Limpieza','Extracción','Revisión','Ortodoncia','Blanqueamiento','Endodoncia','Implante','Urgencia')),
  doctor_id uuid references public.profiles (id) on delete set null,
  doctor_nombre text,
  estado text not null default 'Pendiente' check (estado in
    ('Pendiente','Confirmada','En Progreso','Completada','Cancelada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_horario check (hora_fin is null or hora_fin > hora_inicio),
  -- Un doctor no puede tener dos citas activas a la misma hora.
  -- Sin hora de fin se reservan 30 minutos.
  constraint appointments_sin_choque exclude using gist (
    doctor_id with =,
    tsrange(
      fecha_cita + hora_inicio,
      coalesce(fecha_cita + hora_fin, fecha_cita + hora_inicio + interval '30 minutes'),
      '[)'
    ) with &&
  ) where (doctor_id is not null and estado <> 'Cancelada')
);
create index on public.appointments (fecha_cita, hora_inicio);

create table public.clinical_records (
  id uuid primary key default gen_random_uuid(),
  no_ficha text not null unique
    default public.formato_codigo('EXP', nextval('public.seq_expedientes')),
  no_cita text references public.appointments (no_cita) on update cascade on delete set null,
  patient_id uuid not null references public.patients (id) on delete restrict,
  nombre_medico text,
  motivo_consulta text,
  historia_medica jsonb not null default '{}'::jsonb,
  historia_odontologica jsonb not null default '{}'::jsonb,
  dolor_dentario text,
  otras text,
  evaluacion_oclusion text not null default 'normoclusion' check (evaluacion_oclusion in
    ('normoclusion','maloclusion1','maloclusion2','maloclusion3','noEvaluable')),
  observaciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.clinical_records (patient_id);
create index on public.clinical_records (no_cita);

create table public.tooth_conditions (
  record_id uuid not null references public.clinical_records (id) on delete cascade,
  pieza integer not null check (pieza / 10 between 1 and 4 and pieza % 10 between 1 and 8),
  condicion text not null check (condicion in ('caries','extraccion','tratamiento','corona','puente')),
  primary key (record_id, pieza)
);

create table public.treatments (
  id uuid primary key default gen_random_uuid(),
  no_tratamiento text not null unique
    default public.formato_codigo('TRT', nextval('public.seq_tratamientos')),
  record_id uuid not null references public.clinical_records (id) on delete restrict,
  fecha_tratamiento date not null,
  pieza integer check (pieza / 10 between 1 and 4 and pieza % 10 between 1 and 8),
  tratamiento text not null check (length(trim(tratamiento)) > 0),
  valor numeric(12, 2) not null check (valor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.treatments (record_id);

-- ---------------------------------------------------------------------------
-- Configuración del negocio (una sola fila) y auditoría
-- ---------------------------------------------------------------------------
create table public.business_settings (
  id boolean primary key default true check (id),
  nombre_comercial text not null default 'Clínica Dental Ayala' check (length(trim(nombre_comercial)) > 0),
  direccion text,
  telefono text,
  correo_soporte text,
  logo text check (
    logo is null
    or (length(logo) <= 400000 and logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
  ),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  tabla text not null,
  registro_id text not null,
  registro_codigo text,
  accion text not null check (accion in ('CREAR','EDITAR','ELIMINAR','CONTRASEÑA','RESPALDAR','RESTAURAR')),
  usuario_id uuid,
  usuario_email text,
  datos_anteriores jsonb,
  datos_nuevos jsonb
);
create index on public.audit_log (created_at desc);
create index on public.audit_log (tabla, registro_id);

-- ---------------------------------------------------------------------------
-- Funciones de permisos. SECURITY DEFINER para no depender de las propias RLS.
-- ---------------------------------------------------------------------------
create function public.es_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.roles r on r.id = ur.role_id
    where p.id = auth.uid() and not p.bloqueado and r.codigo = 'ADM'
  )
$$;

create function public.tiene_permiso(cod text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.es_admin() or exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions pe on pe.id = rp.permission_id
    where p.id = auth.uid() and not p.bloqueado and pe.activo and pe.codigo = cod
  )
$$;

-- Nadie puede otorgar un rol con más permisos que los propios.
create function public.puede_otorgar_rol(rol uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.es_admin() or (
    exists (select 1 from public.roles r where r.id = rol and r.codigo <> 'ADM')
    and not exists (
      select 1
      from public.role_permissions rp
      join public.permissions pe on pe.id = rp.permission_id
      where rp.role_id = rol and not public.tiene_permiso(pe.codigo)
    )
  )
$$;

-- Ni modificar la cuenta de alguien con más permisos.
create function public.puede_gestionar_usuario(uid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.tiene_permiso('P001') and not exists (
    select 1 from public.user_roles ur
    where ur.user_id = uid and not public.puede_otorgar_rol(ur.role_id)
  )
$$;

-- Sesión actual: perfil, roles y permisos en una sola consulta.
create function public.mi_sesion()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'codigo', p.codigo, 'nombre', p.nombre, 'apellido', p.apellido,
    'email', p.email, 'bloqueado', p.bloqueado,
    'roles', coalesce((
      select jsonb_agg(r.nombre order by r.nombre)
      from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = p.id), '[]'::jsonb),
    'permisos', coalesce((
      select jsonb_agg(pe.codigo order by pe.codigo)
      from public.permissions pe where public.tiene_permiso(pe.codigo)), '[]'::jsonb)
  )
  from public.profiles p where p.id = auth.uid()
$$;

-- Doctores activos: usuarios no bloqueados con rol Odontólogos.
create function public.listar_doctores()
returns table (id uuid, nombre text)
language sql stable security definer set search_path = ''
as $$
  select p.id, trim(p.nombre || ' ' || p.apellido)
  from public.profiles p
  where not p.bloqueado
    and exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = p.id and r.codigo = 'ODO')
    and (public.tiene_permiso('P006') or public.tiene_permiso('P007'))
  order by 2
$$;

create function public.estadisticas_sistema()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when public.tiene_permiso('P001') or public.tiene_permiso('P002') or public.tiene_permiso('P003')
    then jsonb_build_object(
      'usuarios', (select count(*) from public.profiles),
      'roles', (select count(*) from public.roles),
      'permisos', (select count(*) from public.permissions))
  end
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create function public.tocar_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

-- Los números automáticos nunca cambian después de creados.
create function public.proteger_codigo()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if to_jsonb(new) ->> tg_argv[0] is distinct from to_jsonb(old) ->> tg_argv[0] then
    raise exception 'El número automático no se puede modificar.';
  end if;
  return new;
end $$;

create function public.auditar()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  fila jsonb;
begin
  -- Al restaurar una copia se anota un solo evento, no uno por registro.
  if current_setting('sisca.restaurando', true) = 'si' then return null; end if;
  -- El logo es una imagen: no se copia al historial.
  if tg_table_name = 'business_settings' then
    antes := antes - 'logo'; despues := despues - 'logo';
  end if;
  if tg_op = 'UPDATE' and (antes - 'updated_at') = (despues - 'updated_at')
     and tg_table_name <> 'business_settings' then
    return null;
  end if;
  fila := coalesce(despues, antes);
  insert into public.audit_log
    (tabla, registro_id, registro_codigo, accion, usuario_id, usuario_email, datos_anteriores, datos_nuevos)
  values (
    tg_table_name,
    coalesce(fila ->> 'id', fila ->> 'user_id', fila ->> 'role_id', fila ->> 'record_id'),
    coalesce(
      fila ->> 'codigo', fila ->> 'no_tratamiento', fila ->> 'no_ficha',
      case when tg_table_name = 'appointments' then fila ->> 'no_cita' end,
      case when tg_table_name = 'patients' then fila ->> 'nombre' end,
      case when tg_table_name in ('user_roles') then
        (select p.codigo from public.profiles p where p.id = (fila ->> 'user_id')::uuid) || ' · ' ||
        (select r.codigo from public.roles r where r.id = (fila ->> 'role_id')::uuid) end,
      case when tg_table_name = 'role_permissions' then
        (select r.codigo from public.roles r where r.id = (fila ->> 'role_id')::uuid) || ' · ' ||
        (select p.codigo from public.permissions p where p.id = (fila ->> 'permission_id')::uuid) end,
      case when tg_table_name = 'tooth_conditions' then
        (select c.no_ficha from public.clinical_records c where c.id = (fila ->> 'record_id')::uuid)
        || ' · Pieza ' || (fila ->> 'pieza') end
    ),
    case tg_op when 'INSERT' then 'CREAR' when 'UPDATE' then 'EDITAR' else 'ELIMINAR' end,
    auth.uid(),
    (select p.email from public.profiles p where p.id = auth.uid()),
    antes, despues
  );
  return null;
end $$;

-- Cada cuenta de Supabase Auth recibe su perfil, sin ningún rol.
create function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, nombre, apellido)
  values (new.id, coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'nombre', ''),
    coalesce(new.raw_user_meta_data ->> 'apellido', ''));
  return new;
end $$;

create function public.sincronizar_correo()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

create trigger sisca_usuario_creado after insert on auth.users
  for each row execute function public.crear_perfil();
create trigger sisca_correo_cambiado after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sincronizar_correo();

-- Siempre debe quedar al menos un administrador activo.
create function public.exigir_administrador()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('sisca_admin'));
  if not exists (
    select 1 from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.roles r on r.id = ur.role_id
    where r.codigo = 'ADM' and not p.bloqueado
  ) then
    raise exception 'Debe quedar al menos un administrador activo.';
  end if;
  return null;
end $$;

create function public.exigir_admin_rol()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.roles r where r.id = old.role_id and r.codigo = 'ADM') then
    perform pg_advisory_xact_lock(hashtext('sisca_admin'));
    if not exists (
      select 1 from public.profiles p
      join public.user_roles ur on ur.user_id = p.id
      join public.roles r on r.id = ur.role_id
      where r.codigo = 'ADM' and not p.bloqueado
    ) then
      raise exception 'Debe quedar al menos un administrador activo.';
    end if;
  end if;
  return null;
end $$;

create trigger admin_minimo after delete or update on public.user_roles
  for each row execute function public.exigir_admin_rol();
create trigger admin_minimo after update of bloqueado on public.profiles
  for each row when (new.bloqueado and not old.bloqueado)
  execute function public.exigir_administrador();

-- Roles y permisos del sistema: la aplicación depende de su código.
create function public.proteger_sistema()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.sistema then raise exception 'Este registro es del sistema y no se puede eliminar.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.sistema and current_user in ('authenticated', 'anon') then new.sistema := false; end if;
    return new;
  end if;
  if new.sistema is distinct from old.sistema or (old.sistema and new.codigo is distinct from old.codigo) then
    raise exception 'El código de un registro del sistema no se puede cambiar.';
  end if;
  return new;
end $$;
create trigger proteger_sistema before insert or update or delete on public.roles
  for each row execute function public.proteger_sistema();
create trigger proteger_sistema before insert or update or delete on public.permissions
  for each row execute function public.proteger_sistema();

-- Correo y código del perfil solo cambian desde el servidor.
create function public.proteger_perfil()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.email is distinct from old.email or new.id is distinct from old.id) then
    raise exception 'El correo solo se cambia desde la gestión de usuarios.';
  end if;
  return new;
end $$;
create trigger proteger_perfil before update on public.profiles
  for each row execute function public.proteger_perfil();

create trigger codigo_fijo before update on public.appointments
  for each row execute function public.proteger_codigo('no_cita');
create trigger codigo_fijo before update on public.clinical_records
  for each row execute function public.proteger_codigo('no_ficha');
create trigger codigo_fijo before update on public.treatments
  for each row execute function public.proteger_codigo('no_tratamiento');
create trigger codigo_fijo before update on public.profiles
  for each row execute function public.proteger_codigo('codigo');

do $$
declare t text;
begin
  foreach t in array array['permissions','roles','profiles','patients','appointments',
                           'clinical_records','treatments','business_settings'] loop
    execute format('create trigger tocar before update on public.%I for each row execute function public.tocar_updated_at()', t);
  end loop;
  foreach t in array array['permissions','roles','role_permissions','profiles','user_roles','patients',
                           'appointments','clinical_records','tooth_conditions','treatments','business_settings'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- Guardado en una sola transacción
-- ---------------------------------------------------------------------------
-- Ficha clínica + paciente + odontograma. Respeta las RLS de quien llama.
create function public.guardar_expediente(datos jsonb)
returns text language plpgsql security invoker set search_path = ''
as $$
declare
  rid uuid := nullif(datos ->> 'id', '')::uuid;
  pid uuid;
  v_nombre text := trim(datos ->> 'paciente');
  v_tel text := nullif(trim(datos ->> 'telefono'), '');
  v_edad integer := nullif(datos ->> 'edad', '')::integer;
  v_ficha text;
begin
  if rid is not null then
    select patient_id into pid from public.clinical_records where id = rid for update;
    if pid is null then raise exception 'El expediente ya no existe o no tienes permiso para editarlo.'; end if;
  elsif v_tel is not null then
    -- Mismo nombre y teléfono: es el mismo paciente.
    select id into pid from public.patients
    where lower(nombre) = lower(v_nombre) and telefono = v_tel order by created_at limit 1;
  end if;

  if pid is null then
    insert into public.patients (nombre, edad, sexo, telefono)
    values (v_nombre, v_edad, datos ->> 'sexo', v_tel) returning id into pid;
  else
    update public.patients
    set nombre = v_nombre, edad = v_edad, sexo = datos ->> 'sexo', telefono = v_tel
    where id = pid;
    if not found then raise exception 'No tienes permiso para editar pacientes.'; end if;
  end if;

  if rid is null then
    insert into public.clinical_records (patient_id) values (pid) returning id into rid;
  end if;
  update public.clinical_records set
    no_cita = nullif(trim(datos ->> 'no_cita'), ''),
    nombre_medico = nullif(trim(datos ->> 'nombre_medico'), ''),
    motivo_consulta = nullif(trim(datos ->> 'motivo_consulta'), ''),
    historia_medica = coalesce(datos -> 'historia_medica', '{}'::jsonb),
    historia_odontologica = coalesce(datos -> 'historia_odontologica', '{}'::jsonb),
    dolor_dentario = nullif(trim(datos ->> 'dolor_dentario'), ''),
    otras = nullif(trim(datos ->> 'otras'), ''),
    evaluacion_oclusion = datos ->> 'evaluacion_oclusion',
    observaciones = nullif(trim(datos ->> 'observaciones'), '')
  where id = rid returning no_ficha into v_ficha;
  if v_ficha is null then raise exception 'No tienes permiso para editar expedientes.'; end if;

  delete from public.tooth_conditions t
  where t.record_id = rid and not exists (
    select 1 from jsonb_array_elements(coalesce(datos -> 'odontograma', '[]'::jsonb)) o
    where (o ->> 'id')::integer = t.pieza);
  insert into public.tooth_conditions (record_id, pieza, condicion)
  select rid, (o ->> 'id')::integer, o ->> 'condition'
  from jsonb_array_elements(coalesce(datos -> 'odontograma', '[]'::jsonb)) o
  on conflict (record_id, pieza) do update set condicion = excluded.condicion
  where public.tooth_conditions.condicion <> excluded.condicion;
  return v_ficha;
end $$;

create function public.guardar_rol(datos jsonb, permisos uuid[])
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare rid uuid := nullif(datos ->> 'id', '')::uuid;
begin
  if rid is null then
    insert into public.roles (codigo, nombre, descripcion)
    values (upper(trim(datos ->> 'codigo')), trim(datos ->> 'nombre'), coalesce(trim(datos ->> 'descripcion'), ''))
    returning id into rid;
  else
    update public.roles set codigo = upper(trim(datos ->> 'codigo')), nombre = trim(datos ->> 'nombre'),
      descripcion = coalesce(trim(datos ->> 'descripcion'), '')
    where id = rid;
    if not found then raise exception 'No tienes permiso para editar este rol.'; end if;
  end if;
  delete from public.role_permissions where role_id = rid and permission_id <> all (permisos);
  insert into public.role_permissions (role_id, permission_id)
  select rid, p from unnest(permisos) p
  where not exists (select 1 from public.role_permissions x where x.role_id = rid and x.permission_id = p);
  return rid;
end $$;

create function public.guardar_perfil(uid uuid, datos jsonb, roles_nuevos uuid[])
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  update public.profiles set
    nombre = trim(datos ->> 'nombre'), apellido = trim(datos ->> 'apellido'),
    telefono = nullif(trim(datos ->> 'telefono'), ''), direccion = nullif(trim(datos ->> 'direccion'), ''),
    usuario = nullif(lower(trim(datos ->> 'usuario')), ''), bloqueado = (datos ->> 'bloqueado')::boolean
  where id = uid;
  if not found then raise exception 'No tienes permiso para editar este usuario.'; end if;
  insert into public.user_roles (user_id, role_id)
  select uid, r from unnest(roles_nuevos) r
  where not exists (select 1 from public.user_roles x where x.user_id = uid and x.role_id = r);
  delete from public.user_roles where user_id = uid and role_id <> all (roles_nuevos);
end $$;

-- ---------------------------------------------------------------------------
-- Copias de seguridad: datos clínicos y del negocio. Las cuentas, los roles y el
-- historial de auditoría no forman parte de la copia.
-- ---------------------------------------------------------------------------
create function public.exportar_respaldo()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare copia jsonb;
begin
  if not public.tiene_permiso('P016') then
    raise exception 'No tienes permiso para descargar copias de seguridad.';
  end if;
  -- Una sola consulta: todas las tablas corresponden al mismo instante.
  select jsonb_build_object(
    'aplicacion', 'SISCA', 'version', 1, 'creado', now(),
    'tablas', jsonb_build_object(
      'patients', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.patients t), '[]'::jsonb),
      'appointments', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.appointments t), '[]'::jsonb),
      'clinical_records', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.clinical_records t), '[]'::jsonb),
      'tooth_conditions', coalesce((select jsonb_agg(to_jsonb(t) order by t.record_id, t.pieza) from public.tooth_conditions t), '[]'::jsonb),
      'treatments', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.treatments t), '[]'::jsonb),
      'business_settings', (select jsonb_agg(to_jsonb(t)) from public.business_settings t)))
  into copia;
  insert into public.audit_log (tabla, registro_id, accion, usuario_id, usuario_email)
  values ('respaldo', 'respaldo', 'RESPALDAR', auth.uid(), (select email from public.profiles where id = auth.uid()));
  return copia;
end $$;

-- Reemplaza los datos actuales. Si algo falla no cambia nada: es una sola transacción.
create function public.restaurar_respaldo(datos jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  t jsonb := datos -> 'tablas';
  nombre text;
  mayor bigint;
begin
  if not public.tiene_permiso('P016') then
    raise exception 'No tienes permiso para restaurar copias de seguridad.';
  end if;
  if datos ->> 'aplicacion' is distinct from 'SISCA' or datos ->> 'version' is distinct from '1' then
    raise exception 'El archivo no es una copia de seguridad de SISCA.';
  end if;
  foreach nombre in array array['patients','appointments','clinical_records','tooth_conditions','treatments','business_settings'] loop
    if jsonb_typeof(t -> nombre) is distinct from 'array' then
      raise exception 'La copia de seguridad está incompleta.';
    end if;
  end loop;

  perform set_config('sisca.restaurando', 'si', true);
  lock table public.patients, public.appointments, public.clinical_records,
    public.tooth_conditions, public.treatments in share row exclusive mode;
  delete from public.treatments where true;
  delete from public.tooth_conditions where true;
  delete from public.clinical_records where true;
  delete from public.appointments where true;
  delete from public.patients where true;

  insert into public.patients select * from jsonb_populate_recordset(null::public.patients, t -> 'patients');
  -- Si el doctor ya no tiene cuenta, la cita conserva su nombre.
  insert into public.appointments
  select r.* from jsonb_array_elements(t -> 'appointments') f,
    lateral jsonb_populate_record(null::public.appointments,
      case when exists (select 1 from public.profiles p where p.id = (f ->> 'doctor_id')::uuid)
        then f else f || '{"doctor_id": null}'::jsonb end) r;
  insert into public.clinical_records select * from jsonb_populate_recordset(null::public.clinical_records, t -> 'clinical_records');
  insert into public.tooth_conditions select * from jsonb_populate_recordset(null::public.tooth_conditions, t -> 'tooth_conditions');
  insert into public.treatments select * from jsonb_populate_recordset(null::public.treatments, t -> 'treatments');
  update public.business_settings b set nombre_comercial = r.nombre_comercial, direccion = r.direccion,
    telefono = r.telefono, correo_soporte = r.correo_soporte, logo = r.logo
  from jsonb_populate_recordset(null::public.business_settings, t -> 'business_settings') r where b.id;

  -- Los números nuevos continúan después del mayor ya usado.
  select max(substring(no_cita from '[0-9]+$')::bigint) into mayor from public.appointments;
  if mayor is not null then perform setval('public.seq_citas', greatest(mayor, (select last_value from public.seq_citas))); end if;
  select max(substring(no_ficha from '[0-9]+$')::bigint) into mayor from public.clinical_records;
  if mayor is not null then perform setval('public.seq_expedientes', greatest(mayor, (select last_value from public.seq_expedientes))); end if;
  select max(substring(no_tratamiento from '[0-9]+$')::bigint) into mayor from public.treatments;
  if mayor is not null then perform setval('public.seq_tratamientos', greatest(mayor, (select last_value from public.seq_tratamientos))); end if;

  perform set_config('sisca.restaurando', '', true);
  insert into public.audit_log (tabla, registro_id, registro_codigo, accion, usuario_id, usuario_email, datos_nuevos)
  values ('respaldo', 'respaldo', datos ->> 'creado', 'RESTAURAR', auth.uid(),
    (select email from public.profiles where id = auth.uid()),
    jsonb_build_object(
      'pacientes', jsonb_array_length(t -> 'patients'), 'citas', jsonb_array_length(t -> 'appointments'),
      'expedientes', jsonb_array_length(t -> 'clinical_records'), 'tratamientos', jsonb_array_length(t -> 'treatments')));
end $$;

-- ---------------------------------------------------------------------------
-- Políticas de acceso (RLS)
-- ---------------------------------------------------------------------------
create policy ver on public.permissions for select to authenticated
  using ((select public.tiene_permiso('P002')) or (select public.tiene_permiso('P003')));
create policy crear on public.permissions for insert to authenticated with check ((select public.tiene_permiso('P003')));
create policy editar on public.permissions for update to authenticated
  using ((select public.tiene_permiso('P003'))) with check ((select public.tiene_permiso('P003')));
create policy eliminar on public.permissions for delete to authenticated using ((select public.tiene_permiso('P003')));

create policy ver on public.roles for select to authenticated
  using ((select public.tiene_permiso('P001')) or (select public.tiene_permiso('P002')));
create policy crear on public.roles for insert to authenticated with check ((select public.tiene_permiso('P002')));
create policy editar on public.roles for update to authenticated
  using ((select public.tiene_permiso('P002')) and public.puede_otorgar_rol(id))
  with check ((select public.tiene_permiso('P002')));
create policy eliminar on public.roles for delete to authenticated
  using ((select public.tiene_permiso('P002')) and public.puede_otorgar_rol(id));

create policy ver on public.role_permissions for select to authenticated using ((select public.tiene_permiso('P002')));
create policy crear on public.role_permissions for insert to authenticated with check (
  (select public.tiene_permiso('P002')) and public.puede_otorgar_rol(role_id)
  and exists (select 1 from public.permissions p where p.id = permission_id and public.tiene_permiso(p.codigo)));
create policy eliminar on public.role_permissions for delete to authenticated
  using ((select public.tiene_permiso('P002')) and public.puede_otorgar_rol(role_id));

create policy ver on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.tiene_permiso('P001')));
create policy editar on public.profiles for update to authenticated
  using (public.puede_gestionar_usuario(id)) with check (public.puede_gestionar_usuario(id));

create policy ver on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.tiene_permiso('P001')));
create policy crear on public.user_roles for insert to authenticated
  with check (public.puede_gestionar_usuario(user_id) and public.puede_otorgar_rol(role_id));
create policy eliminar on public.user_roles for delete to authenticated
  using (public.puede_gestionar_usuario(user_id) and public.puede_otorgar_rol(role_id));

create policy ver on public.patients for select to authenticated using (
  (select public.tiene_permiso('P004')) or (select public.tiene_permiso('P007')) or (select public.tiene_permiso('P009')));
create policy crear on public.patients for insert to authenticated with check ((select public.tiene_permiso('P005')));
create policy editar on public.patients for update to authenticated
  using ((select public.tiene_permiso('P005'))) with check ((select public.tiene_permiso('P005')));
create policy eliminar on public.patients for delete to authenticated
  using ((select public.tiene_permiso('P005')) and (select public.tiene_permiso('P013')));

create policy ver on public.appointments for select to authenticated
  using ((select public.tiene_permiso('P006')) or (select public.tiene_permiso('P007')));
create policy crear on public.appointments for insert to authenticated with check ((select public.tiene_permiso('P006')));
create policy editar on public.appointments for update to authenticated
  using ((select public.tiene_permiso('P006'))) with check ((select public.tiene_permiso('P006')));
create policy eliminar on public.appointments for delete to authenticated
  using ((select public.tiene_permiso('P006')) and (select public.tiene_permiso('P013')));

create policy ver on public.clinical_records for select to authenticated
  using ((select public.tiene_permiso('P007')) or (select public.tiene_permiso('P009')));
create policy crear on public.clinical_records for insert to authenticated with check ((select public.tiene_permiso('P008')));
create policy editar on public.clinical_records for update to authenticated
  using ((select public.tiene_permiso('P008'))) with check ((select public.tiene_permiso('P008')));
create policy eliminar on public.clinical_records for delete to authenticated
  using ((select public.tiene_permiso('P008')) and (select public.tiene_permiso('P013')));

create policy ver on public.tooth_conditions for select to authenticated using ((select public.tiene_permiso('P007')));
create policy crear on public.tooth_conditions for insert to authenticated with check ((select public.tiene_permiso('P008')));
create policy editar on public.tooth_conditions for update to authenticated
  using ((select public.tiene_permiso('P008'))) with check ((select public.tiene_permiso('P008')));
create policy eliminar on public.tooth_conditions for delete to authenticated using ((select public.tiene_permiso('P008')));

create policy ver on public.treatments for select to authenticated using ((select public.tiene_permiso('P009')));
create policy crear on public.treatments for insert to authenticated with check ((select public.tiene_permiso('P009')));
create policy editar on public.treatments for update to authenticated
  using ((select public.tiene_permiso('P009'))) with check ((select public.tiene_permiso('P009')));
create policy eliminar on public.treatments for delete to authenticated
  using ((select public.tiene_permiso('P009')) and (select public.tiene_permiso('P013')));

-- Nombre, logo y contacto se muestran en la pantalla de inicio de sesión.
create policy ver on public.business_settings for select to anon, authenticated using (true);
create policy editar on public.business_settings for update to authenticated
  using ((select public.tiene_permiso('P015'))) with check ((select public.tiene_permiso('P015')));

create policy ver on public.audit_log for select to authenticated using ((select public.tiene_permiso('P014')));

-- ---------------------------------------------------------------------------
-- Privilegios explícitos
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on public.business_settings to anon;
grant select, insert, update, delete on
  public.permissions, public.roles, public.patients, public.appointments,
  public.clinical_records, public.tooth_conditions, public.treatments to authenticated;
grant select, insert, delete on public.role_permissions, public.user_roles to authenticated;
grant select, update on public.profiles, public.business_settings to authenticated;
grant select on public.audit_log to authenticated;
grant usage on public.seq_citas, public.seq_expedientes, public.seq_tratamientos to authenticated;
grant execute on function
  public.formato_codigo(text, bigint), public.es_admin(), public.tiene_permiso(text),
  public.puede_otorgar_rol(uuid), public.puede_gestionar_usuario(uuid), public.mi_sesion(),
  public.listar_doctores(), public.estadisticas_sistema(), public.guardar_expediente(jsonb),
  public.guardar_rol(jsonb, uuid[]), public.guardar_perfil(uuid, jsonb, uuid[]),
  public.exportar_respaldo(), public.restaurar_respaldo(jsonb) to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Datos base
-- ---------------------------------------------------------------------------
insert into public.business_settings default values;

insert into public.permissions (codigo, nombre, descripcion, activo, sistema) values
  ('P001', 'Gestionar Usuarios', 'Crear, editar y eliminar usuarios', true, true),
  ('P002', 'Gestionar Roles', 'Administrar roles del sistema', true, true),
  ('P003', 'Gestionar Permisos', 'Configurar permisos', true, true),
  ('P004', 'Ver Pacientes', 'Consultar información de pacientes', true, true),
  ('P005', 'Editar Pacientes', 'Modificar datos de pacientes', true, true),
  ('P006', 'Agendar Citas', 'Crear y modificar citas', true, true),
  ('P007', 'Ver Historias Clínicas', 'Acceso a historiales médicos', true, true),
  ('P008', 'Editar Historias Clínicas', 'Modificar historiales', true, true),
  ('P009', 'Gestionar Tratamientos', 'Administrar tratamientos', true, true),
  ('P010', 'Ver Reportes', 'Reportes de las áreas a las que el rol tiene acceso', true, true),
  ('P013', 'Eliminar Registros', 'Eliminar citas, expedientes y tratamientos', true, true),
  ('P014', 'Ver Auditoría', 'Consultar el historial de cambios', true, true),
  ('P015', 'Configurar Negocio', 'Nombre comercial, dirección, logotipo y contacto', true, true),
  ('P016', 'Copias de Seguridad', 'Descargar y restaurar todos los datos clínicos', true, true);

insert into public.roles (codigo, nombre, descripcion, sistema) values
  ('ADM', 'Administrativo', 'Acceso total al sistema', true),
  ('ODO', 'Odontólogos', 'Acceso a área clínica y pacientes', true),
  ('ASI', 'Asistente', 'Acceso a soporte y citas', true);

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.codigo = 'ADM'
   or (r.codigo = 'ODO' and p.codigo in ('P004','P005','P006','P007','P008','P009','P013'))
   or (r.codigo = 'ASI' and p.codigo in ('P004','P006'));

-- Primer administrador. Solo se puede ejecutar desde el SQL Editor de Supabase:
--   select public.asignar_primer_admin('correo@ejemplo.com');
create function public.asignar_primer_admin(correo text)
returns text language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  if exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where r.codigo = 'ADM') then
    raise exception 'Ya existe un administrador. Usa la pantalla de Usuarios.';
  end if;
  select id into uid from public.profiles where lower(email) = lower(trim(correo));
  if uid is null then raise exception 'No existe una cuenta con el correo %', correo; end if;
  insert into public.user_roles (user_id, role_id) select uid, id from public.roles where codigo = 'ADM';
  return 'Listo: ' || correo || ' es administrador.';
end $$;
revoke execute on function public.asignar_primer_admin(text) from public, anon, authenticated, service_role;

-- El historial empieza vacío: no incluye la carga de los datos base.
truncate public.audit_log restart identity;
