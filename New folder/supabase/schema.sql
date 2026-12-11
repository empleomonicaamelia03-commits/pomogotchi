-- Run in Supabase: SQL Editor > New query
create table pets (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text default 'Hearty', theme text default 'pink',
  total_minutes int default 0, sessions int default 0,
  happiness int default 70, hunger int default 70,
  updated_at timestamptz default now());
create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, done boolean default false, pomodoros int default 0,
  created_at timestamptz default now());
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid references tasks on delete set null,
  minutes int not null, created_at timestamptz default now());
create table moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mood int not null check (mood between 0 and 4), note text,
  created_at timestamptz default now());

do $$ declare t text; begin
  foreach t in array array['pets','tasks','sessions','moods'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop; end $$;
