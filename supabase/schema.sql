create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  uid uuid,
  email text,
  name text,
  user_type text,
  type text,
  phone text,
  age integer,
  gender text,
  location text,
  coordinates jsonb,
  photo_url text,
  profile_completed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.lawyers (
  id uuid primary key references auth.users(id) on delete cascade,
  uid uuid,
  email text,
  name text,
  age integer,
  gender text,
  contact text,
  consultation_fees numeric,
  location text,
  latitude double precision,
  longitude double precision,
  years_of_experience integer,
  qualification text,
  type text[] default '{}',
  photo_url text,
  degree_image_url text,
  profile_completed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.lawyers add column if not exists "availableNow" boolean not null default false;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lawyer_id uuid references public.lawyers(id) on delete set null,
  lawyer_name text,
  name text,
  age integer,
  gender text,
  case_type text not null,
  query text not null,
  status text default 'pending',
  created_at timestamptz default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text,
  language text,
  explanation text,
  question text,
  answer text,
  created_at timestamptz default now()
);

create table if not exists public.chatbots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chats jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  article_link text,
  summary text,
  impact_analysis text,
  related_documents jsonb,
  priority text,
  status text default 'unread',
  read_at timestamptz,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.lawyers enable row level security;
alter table public.appointments enable row level security;
alter table public.documents enable row level security;
alter table public.chatbots enable row level security;
alter table public.alerts enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Authenticated users read lawyers" on public.lawyers;
create policy "Authenticated users read lawyers" on public.lawyers for select to authenticated
  using (true);

drop policy if exists "Lawyers manage own profile" on public.lawyers;
create policy "Lawyers manage own profile" on public.lawyers for insert to authenticated
  with check ((select auth.uid()) = id);
drop policy if exists "Lawyers update own profile" on public.lawyers;
create policy "Lawyers update own profile" on public.lawyers for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Users manage own appointments" on public.appointments;
drop policy if exists "Appointment participants read" on public.appointments;
create policy "Appointment participants read" on public.appointments for select to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) = lawyer_id);

drop policy if exists "Client requests appointment" on public.appointments;
create policy "Client requests appointment" on public.appointments for insert to authenticated
  with check ((select auth.uid()) = user_id and lawyer_id is not null and status = 'pending');

drop policy if exists "Assigned lawyer responds" on public.appointments;
create policy "Assigned lawyer responds" on public.appointments for update to authenticated
  using ((select auth.uid()) = lawyer_id and status = 'pending')
  with check ((select auth.uid()) = lawyer_id and status in ('accepted', 'rejected'));

drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents" on public.documents for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own chatbot" on public.chatbots;
create policy "Users manage own chatbot" on public.chatbots for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own alerts" on public.alerts;
create policy "Users manage own alerts" on public.alerts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images', 'profile-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
       ('case-files', 'case-files', false, 5242880, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users upload profile images" on storage.objects;
create policy "Users upload profile images" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Users update profile images" on storage.objects;
create policy "Users update profile images" on storage.objects for update to authenticated
  using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Users read profile images" on storage.objects;
create policy "Users read profile images" on storage.objects for select to authenticated
  using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Users manage case files" on storage.objects;
create policy "Users manage case files" on storage.objects for all to authenticated
  using (bucket_id = 'case-files' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'case-files' and (storage.foldername(name))[1] = (select auth.uid()::text));


create index if not exists appointments_lawyer_date on public.appointments (lawyer_id, created_at desc);
create index if not exists appointments_client_date on public.appointments (user_id, created_at desc);
create index if not exists documents_owner_date on public.documents (user_id, created_at desc);
create index if not exists alerts_owner_date on public.alerts (user_id, created_at desc);
create index if not exists lawyers_location on public.lawyers (latitude, longitude);

revoke all on public.profiles, public.lawyers, public.appointments, public.documents,
  public.chatbots, public.alerts from anon, authenticated, public;
grant select, insert, update on public.profiles, public.lawyers, public.documents,
  public.chatbots, public.alerts to authenticated;
grant select, insert, update(status) on public.appointments to authenticated;
