-- ========================================================
-- SCRIPT DE CONFIGURACIÓN DE SUPABASE PARA VOTACIÓN DE PIÑATAS
-- (Con Bloqueo de Voto Duplicado por Dispositivo)
-- ========================================================
-- Pega este código en el "SQL Editor" de tu proyecto de Supabase
-- y pulsa el botón "Run" (Ejecutar).

-- 1. Crear tabla de conteo de votos
create table if not exists public.pinata_votes (
  id integer primary key,
  votes integer not null default 0
);

-- 2. Insertar las 4 piñatas con 0 votos si no existen
insert into public.pinata_votes (id, votes) values 
  (1, 0),
  (2, 0),
  (3, 0),
  (4, 0)
on conflict (id) do nothing;

-- 3. Crear tabla para registrar los tokens únicos de dispositivos votantes
create table if not exists public.pinata_voters (
  voter_token text primary key,
  pinata_id integer not null,
  voted_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Habilitar Row Level Security (RLS)
alter table public.pinata_votes enable row level security;
alter table public.pinata_voters enable row level security;

-- 5. Permitir lectura pública de los votos
drop policy if exists "Lectura publica de votos" on public.pinata_votes;
create policy "Lectura publica de votos"
  on public.pinata_votes
  for select
  to anon, authenticated
  using (true);

-- 6. Función segura para votar evitando duplicados
-- Devuelve true si el voto fue registrado, false si el dispositivo ya votó
create or replace function public.vote_for_pinata(pinata_id integer, p_voter_token text)
returns boolean as $$
declare
  already_voted boolean;
begin
  -- Verificar si el token del dispositivo ya votó
  select exists(select 1 from public.pinata_voters where voter_token = p_voter_token) into already_voted;
  
  if already_voted then
    return false; -- Ya votó, se bloquea el voto
  end if;

  -- Registrar el voto del dispositivo
  insert into public.pinata_voters (voter_token, pinata_id)
  values (p_voter_token, pinata_id);

  -- Incrementar el contador de la piñata
  update public.pinata_votes
  set votes = votes + 1
  where id = pinata_id;

  return true; -- Voto exitoso
end;
$$ language plpgsql security definer;

-- 7. Función para reiniciar votos y dispositivos (panel admin)
create or replace function public.reset_all_votes()
returns void as $$
begin
  update public.pinata_votes set votes = 0 where id > 0;
  delete from public.pinata_voters where true;
end;
$$ language plpgsql security definer;

-- 8. Habilitar Supabase Realtime para que los votos se actualicen en vivo
alter publication supabase_realtime add table public.pinata_votes;
