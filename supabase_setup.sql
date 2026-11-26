-- ========================================================
-- SCRIPT DE CONFIGURACIÓN DE SUPABASE PARA VOTACIÓN DE PIÑATAS
-- ========================================================
-- Pega este código en el "SQL Editor" de tu proyecto de Supabase
-- y pulsa el botón "Run" (Ejecutar).

-- 1. Crear tabla de votos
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

-- 3. Habilitar Row Level Security (RLS)
alter table public.pinata_votes enable row level security;

-- 4. Permitir lectura pública de los votos para que cualquier visitante los vea
drop policy if exists "Lectura publica de votos" on public.pinata_votes;
create policy "Lectura publica de votos"
  on public.pinata_votes
  for select
  to anon, authenticated
  using (true);

-- 5. Función segura para sumar 1 voto (evita colisiones cuando votan al mismo tiempo)
create or replace function public.vote_for_pinata(pinata_id integer)
returns void as $$
begin
  update public.pinata_votes
  set votes = votes + 1
  where id = pinata_id;
end;
$$ language plpgsql security definer;

-- 6. Función para reiniciar votos (usada por el panel admin)
create or replace function public.reset_all_votes()
returns void as $$
begin
  update public.pinata_votes
  set votes = 0;
end;
$$ language plpgsql security definer;

-- 7. Habilitar Supabase Realtime para que los votos se actualicen en vivo
alter publication supabase_realtime add table public.pinata_votes;
