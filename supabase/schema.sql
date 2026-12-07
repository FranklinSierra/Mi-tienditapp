-- Esquema de la base de datos para "Precios de la tienda"
-- Ejecutar en Supabase: Dashboard -> SQL Editor -> pegar y correr una vez.

create extension if not exists pgcrypto;

-- ---------- Articulos ----------
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  price integer,                 -- null = sin precio
  category text default '',
  note text default '',          -- "pedir", "por traer", "hacer", "ver precio", etc.
  updated_at timestamptz not null default now()
);

create index if not exists items_name_idx on public.items (lower(name));
create index if not exists items_category_idx on public.items (category);

alter table public.items enable row level security;

-- Lectura publica (cualquier persona con la app puede ver precios).
drop policy if exists items_select_all on public.items;
create policy items_select_all on public.items for select using (true);

-- RLS por si sola no basta: Supabase no concede privilegios por defecto,
-- hay que otorgarlos explicitamente (si no, PostgREST responde 401/42501
-- "permission denied for table items" aunque la politica diga "using (true)").
grant usage on schema public to anon, authenticated;
grant select on public.items to anon, authenticated;

-- No se permiten insert/update/delete directos desde el cliente.
-- Toda escritura pasa por las funciones RPC de abajo, que verifican el PIN.

-- ---------- Lista de pendientes por comprar ----------
create table if not exists public.pendientes (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  done boolean not null default false,
  note text default '',
  created_at timestamptz not null default now()
);

alter table public.pendientes enable row level security;

-- Libre para cualquiera: no requiere PIN (lo puede usar cualquiera que atienda).
drop policy if exists pendientes_all on public.pendientes;
create policy pendientes_all on public.pendientes for all using (true) with check (true);

grant select, insert, update, delete on public.pendientes to anon, authenticated;

-- ---------- PIN del dueno ----------
create table if not exists public.owner_config (
  id int primary key default 1,
  pin_hash text not null,
  constraint single_row check (id = 1)
);

alter table public.owner_config enable row level security;
-- Nadie lee ni escribe esta tabla directamente; solo las funciones de abajo (security definer).

-- PIN inicial de prueba: 1234. Cambialo desde la app en "Modo dueno" apenas publiques,
-- o corre: select public.set_pin(null, 'TU_PIN_NUEVO');
insert into public.owner_config (id, pin_hash)
values (1, crypt('1234', gen_salt('bf')))
on conflict (id) do nothing;

-- ---------- Funciones RPC (verifican el PIN del lado del servidor) ----------

create or replace function public._check_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ok boolean;
begin
  select (pin_hash = crypt(p_pin, pin_hash)) into ok from public.owner_config where id = 1;
  return coalesce(ok, false);
end;
$$;

-- Usada por la app solo para decidir si mostrar las herramientas de dueno en pantalla.
-- La proteccion real esta en cada funcion de escritura, que vuelve a verificar el PIN.
create or replace function public.verify_pin(p_pin text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select public._check_pin(p_pin);
$$;

create or replace function public.set_pin(p_old_pin text, p_new_pin text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if exists (select 1 from public.owner_config where id = 1) then
    if not public._check_pin(p_old_pin) then
      raise exception 'PIN incorrecto';
    end if;
    update public.owner_config set pin_hash = crypt(p_new_pin, gen_salt('bf')) where id = 1;
  else
    insert into public.owner_config (id, pin_hash) values (1, crypt(p_new_pin, gen_salt('bf')));
  end if;
  return true;
end;
$$;

create or replace function public.add_item(p_pin text, p_name text, p_price int, p_category text, p_note text)
returns public.items
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  row public.items;
begin
  if not public._check_pin(p_pin) then
    raise exception 'PIN incorrecto';
  end if;
  insert into public.items (name, price, category, note)
  values (trim(p_name), p_price, coalesce(p_category, ''), coalesce(p_note, ''))
  returning * into row;
  return row;
end;
$$;

create or replace function public.update_item(p_pin text, p_id uuid, p_name text, p_price int, p_category text, p_note text)
returns public.items
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  row public.items;
begin
  if not public._check_pin(p_pin) then
    raise exception 'PIN incorrecto';
  end if;
  update public.items set
    name = trim(p_name),
    price = p_price,
    category = coalesce(p_category, ''),
    note = coalesce(p_note, ''),
    updated_at = now()
  where id = p_id
  returning * into row;
  return row;
end;
$$;

create or replace function public.delete_item(p_pin text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public._check_pin(p_pin) then
    raise exception 'PIN incorrecto';
  end if;
  delete from public.items where id = p_id;
end;
$$;

-- Importar/actualizar varios articulos de una vez (usado por "Importar CSV").
-- p_rows: jsonb array de objetos {name, price, category, note}
create or replace function public.import_items(p_pin text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r jsonb;
  added int := 0;
  updated int := 0;
begin
  if not public._check_pin(p_pin) then
    raise exception 'PIN incorrecto';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if exists (select 1 from public.items where name = trim(r->>'name')) then
      update public.items set
        price = case when r->>'price' is null or r->>'price' = '' then price else (r->>'price')::int end,
        category = case when coalesce(r->>'category','') = '' then category else r->>'category' end,
        note = case when coalesce(r->>'note','') = '' then note else r->>'note' end,
        updated_at = now()
      where name = trim(r->>'name');
      updated := updated + 1;
    else
      insert into public.items (name, price, category, note)
      values (
        trim(r->>'name'),
        case when r->>'price' is null or r->>'price' = '' then null else (r->>'price')::int end,
        coalesce(r->>'category', ''),
        coalesce(r->>'note', '')
      );
      added := added + 1;
    end if;
  end loop;
  return jsonb_build_object('added', added, 'updated', updated);
end;
$$;

grant execute on function public.verify_pin(text) to anon, authenticated;
grant execute on function public.set_pin(text, text) to anon, authenticated;
grant execute on function public.add_item(text, text, int, text, text) to anon, authenticated;
grant execute on function public.update_item(text, uuid, text, int, text, text) to anon, authenticated;
grant execute on function public.delete_item(text, uuid) to anon, authenticated;
grant execute on function public.import_items(text, jsonb) to anon, authenticated;

-- Habilitar realtime (opcional, para ver cambios en vivo en otros celulares).
alter publication supabase_realtime add table public.items;
alter publication supabase_realtime add table public.pendientes;
