-- Una reserva cuenta incluso si el proveedor tarda o falla. La demo conserva
-- este historial facturable al restaurar los datos operativos.
create table public.uso_copiloto (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  modelo text,
  tokens_entrada integer check (tokens_entrada>=0),
  tokens_salida integer check (tokens_salida>=0),
  costo_usd numeric check (costo_usd>=0),
  latencia_ms integer check (latencia_ms>=0),
  validacion text not null default 'pendiente' check (length(validacion) between 1 and 120),
  finalizado_en timestamptz
);
create index on public.uso_copiloto(usuario,creado_en desc);
create index on public.uso_copiloto(creado_en desc);
alter table public.uso_copiloto enable row level security;
create policy solo_mediante_funciones on public.uso_copiloto for all to authenticated using(false) with check(false);
revoke all on public.uso_copiloto from public,anon,authenticated,service_role;

create function valle_privado.reservar_consulta() returns jsonb language plpgsql security definer set search_path='' as $$
declare numero uuid; usuario_actual uuid:=auth.uid();
begin
  if valle_privado.rol_actual()<>'admin' then raise exception 'Permiso denegado.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('copiloto/'||usuario_actual::text,0));
  if (select count(*) from public.uso_copiloto where usuario=usuario_actual and creado_en>clock_timestamp()-interval '1 hour')>=20 then
    raise exception 'Límite de consultas por hora.';
  end if;
  insert into public.uso_copiloto(usuario) values(usuario_actual) returning id into numero;
  return jsonb_build_object('id',numero);
end $$;

create function public.reservar_consulta_copiloto() returns jsonb language sql security invoker set search_path='' as
$$ select valle_privado.reservar_consulta() $$;
revoke all on function public.reservar_consulta_copiloto(),valle_privado.reservar_consulta() from public,anon,authenticated,service_role;
grant execute on function public.reservar_consulta_copiloto(),valle_privado.reservar_consulta() to authenticated;

create function valle_privado.finalizar_consulta(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare numero uuid:=(payload->>'id')::uuid;
begin
  update public.uso_copiloto set modelo=payload->>'model',tokens_entrada=(payload->>'inputTokens')::integer,
    tokens_salida=(payload->>'outputTokens')::integer,costo_usd=(payload->>'cost')::numeric,
    latencia_ms=(payload->>'latencyMs')::integer,validacion=payload->>'validation',finalizado_en=clock_timestamp()
    where id=numero and finalizado_en is null;
  if not found then raise exception 'Consulta inexistente o ya registrada.'; end if;
  return jsonb_build_object('id',numero);
end $$;
create function public.finalizar_consulta_copiloto(payload jsonb) returns jsonb language sql security invoker set search_path='' as
$$ select valle_privado.finalizar_consulta(payload) $$;
revoke all on function public.finalizar_consulta_copiloto(jsonb),valle_privado.finalizar_consulta(jsonb) from public,anon,authenticated,service_role;
grant usage on schema valle_privado to service_role;
grant execute on function public.finalizar_consulta_copiloto(jsonb),valle_privado.finalizar_consulta(jsonb) to service_role;

alter function valle_privado.administracion() rename to administracion_plan;
create function valle_privado.administracion() returns jsonb language sql stable set search_path='' as $$
select valle_privado.administracion_plan() || jsonb_build_object('copilotUsage',(
  select coalesce(jsonb_agg(to_jsonb(u) order by u."createdAt" desc),'[]')
  from (select id,creado_en as "createdAt",modelo as model,tokens_entrada as "inputTokens",
    tokens_salida as "outputTokens",costo_usd as cost,latencia_ms as "latencyMs",validacion as validation
    from public.uso_copiloto order by creado_en desc limit 100) u))
$$;
revoke all on function valle_privado.administracion() from public,anon,authenticated,service_role;
