-- Evolución del odontograma e imágenes clínicas (fotos, radiografías).

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
-- Cómo estaba el odontograma de una ficha al final de cada día en que cambió.
create table public.odontogram_history (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.clinical_records (id) on delete cascade,
  fecha date not null,
  piezas jsonb not null check (jsonb_typeof(piezas) = 'array'),
  created_at timestamptz not null default now(),
  unique (record_id, fecha)
);

create table public.clinical_images (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.clinical_records (id) on delete cascade,
  fecha date not null,
  tipo text not null check (tipo in ('Radiografía','Fotografía','Odontograma','Otra')),
  pieza integer check (pieza / 10 between 1 and 4 and pieza % 10 between 1 and 8),
  nota text check (length(nota) <= 500),
  -- Archivo dentro del espacio privado imagenes-clinicas: ficha/imagen.jpg
  ruta text not null unique check (starts_with(ruta, record_id::text || '/')),
  created_at timestamptz not null default now()
);
create index on public.clinical_images (record_id);

-- ---------------------------------------------------------------------------
-- Historial del odontograma. Solo lo escribe la base: copia el estado guardado.
-- ---------------------------------------------------------------------------
create function public.piezas_marcadas(rid uuid)
returns jsonb language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.pieza, 'condition', t.condicion) order by t.pieza), '[]'::jsonb)
  from public.tooth_conditions t where t.record_id = rid
$$;

create function public.anotar_odontograma(rid uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Guatemala')::date;
  ahora jsonb := public.piezas_marcadas(rid);
  antes jsonb;
begin
  if not public.tiene_permiso('P008') then
    raise exception 'No tienes permiso para editar expedientes.';
  end if;
  select h.piezas into antes from public.odontogram_history h
  where h.record_id = rid and h.fecha < hoy order by h.fecha desc limit 1;
  -- Lo que se marca y se corrige el mismo día no es un cambio.
  if ahora = coalesce(antes, '[]'::jsonb) then
    delete from public.odontogram_history h where h.record_id = rid and h.fecha = hoy;
  else
    insert into public.odontogram_history (record_id, fecha, piezas) values (rid, hoy, ahora)
    on conflict (record_id, fecha) do update set piezas = excluded.piezas
    where public.odontogram_history.piezas <> excluded.piezas;
  end if;
end $$;

-- Las fichas que ya tenían piezas marcadas empiezan su historial con ese estado.
create function public.iniciar_historial_odontograma()
returns void language sql security definer set search_path = ''
as $$
  insert into public.odontogram_history (record_id, fecha, piezas)
  select c.id, (c.updated_at at time zone 'America/Guatemala')::date, public.piezas_marcadas(c.id)
  from public.clinical_records c
  where exists (select 1 from public.tooth_conditions t where t.record_id = c.id)
    and not exists (select 1 from public.odontogram_history h where h.record_id = c.id)
$$;
select public.iniciar_historial_odontograma();

create or replace function public.guardar_expediente(datos jsonb)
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
  perform public.anotar_odontograma(rid);
  return v_ficha;
end $$;

-- ---------------------------------------------------------------------------
-- Auditoría y copias de seguridad con las tablas nuevas
-- ---------------------------------------------------------------------------
create or replace function public.auditar()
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
        || ' · Pieza ' || (fila ->> 'pieza') end,
      case when tg_table_name = 'clinical_images' then
        (select c.no_ficha from public.clinical_records c where c.id = (fila ->> 'record_id')::uuid)
        || ' · ' || (fila ->> 'tipo') end
    ),
    case tg_op when 'INSERT' then 'CREAR' when 'UPDATE' then 'EDITAR' else 'ELIMINAR' end,
    auth.uid(),
    (select p.email from public.profiles p where p.id = auth.uid()),
    antes, despues
  );
  return null;
end $$;

create trigger auditar after insert or update or delete on public.clinical_images
  for each row execute function public.auditar();

create or replace function public.exportar_respaldo()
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
      'odontogram_history', coalesce((select jsonb_agg(to_jsonb(t) order by t.fecha, t.id) from public.odontogram_history t), '[]'::jsonb),
      'clinical_images', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.clinical_images t), '[]'::jsonb),
      'treatments', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from public.treatments t), '[]'::jsonb),
      'business_settings', (select jsonb_agg(to_jsonb(t)) from public.business_settings t)))
  into copia;
  insert into public.audit_log (tabla, registro_id, accion, usuario_id, usuario_email)
  values ('respaldo', 'respaldo', 'RESPALDAR', auth.uid(), (select email from public.profiles where id = auth.uid()));
  return copia;
end $$;

create or replace function public.restaurar_respaldo(datos jsonb)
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
    public.tooth_conditions, public.treatments, public.odontogram_history, public.clinical_images in share row exclusive mode;
  delete from public.treatments where true;
  delete from public.tooth_conditions where true;
  delete from public.odontogram_history where true;
  delete from public.clinical_images where true;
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
  -- Las copias anteriores a esta versión no traen historial ni imágenes.
  insert into public.odontogram_history select * from jsonb_populate_recordset(null::public.odontogram_history, t -> 'odontogram_history');
  perform public.iniciar_historial_odontograma();
  -- La copia guarda los datos de cada imagen, no el archivo: solo vuelven las que siguen en Storage.
  insert into public.clinical_images
  select i.* from jsonb_populate_recordset(null::public.clinical_images, t -> 'clinical_images') i
  where exists (select 1 from storage.objects o where o.bucket_id = 'imagenes-clinicas' and o.name = i.ruta);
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
-- Archivos: espacio privado, máximo 10 MB por imagen
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagenes-clinicas', 'imagenes-clinicas', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

create function public.imagen_en_uso(archivo text)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.clinical_images i where i.ruta = archivo) $$;

create policy sisca_ver_imagenes on storage.objects for select to authenticated
  using (bucket_id = 'imagenes-clinicas'
    and ((select public.tiene_permiso('P007')) or (select public.tiene_permiso('P016'))));
create policy sisca_subir_imagenes on storage.objects for insert to authenticated
  with check (bucket_id = 'imagenes-clinicas' and (select public.tiene_permiso('P008')));
-- El archivo solo se borra después de quitar la imagen de la ficha, que exige P013.
create policy sisca_borrar_imagenes on storage.objects for delete to authenticated
  using (bucket_id = 'imagenes-clinicas' and (select public.tiene_permiso('P008')) and not public.imagen_en_uso(name));

-- ---------------------------------------------------------------------------
-- Reglas de acceso y privilegios
-- ---------------------------------------------------------------------------
alter table public.odontogram_history enable row level security;
alter table public.clinical_images enable row level security;

create policy ver on public.odontogram_history for select to authenticated using ((select public.tiene_permiso('P007')));

create policy ver on public.clinical_images for select to authenticated using ((select public.tiene_permiso('P007')));
create policy crear on public.clinical_images for insert to authenticated with check ((select public.tiene_permiso('P008')));
create policy eliminar on public.clinical_images for delete to authenticated
  using ((select public.tiene_permiso('P008')) and (select public.tiene_permiso('P013')));

revoke all on public.odontogram_history, public.clinical_images from anon, authenticated;
grant select on public.odontogram_history to authenticated;
grant select, insert, delete on public.clinical_images to authenticated;
grant all on public.odontogram_history, public.clinical_images to service_role;

revoke execute on function public.piezas_marcadas(uuid), public.anotar_odontograma(uuid),
  public.iniciar_historial_odontograma(), public.imagen_en_uso(text) from public, anon, authenticated;
grant execute on function public.anotar_odontograma(uuid), public.imagen_en_uso(text) to authenticated;
