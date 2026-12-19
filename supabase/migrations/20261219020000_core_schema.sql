-- TalentKwara core schema: profiles, experience, jobs, leads, applications,
-- CV exports and saved conversations. Every table lives in `public`, so every
-- table has RLS enabled and an explicit owner predicate.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user, anonymous users included)
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 160),
  email text not null default '' check (char_length(email) <= 180),
  phone text not null default '' check (char_length(phone) <= 60),
  city text not null default '' check (char_length(city) <= 100),
  state text not null default 'Kwara' check (char_length(state) <= 100),
  country text not null default 'Nigeria' check (char_length(country) <= 100),
  headline text not null default '' check (char_length(headline) <= 180),
  summary text not null default '' check (char_length(summary) <= 2500),
  skills text[] not null default '{}' check (cardinality(skills) <= 80),
  education text not null default '' check (char_length(education) <= 4000),
  projects text not null default '' check (char_length(projects) <= 6000),
  target_roles text[] not null default '{}' check (cardinality(target_roles) <= 10),
  work_modes text[] not null default '{onsite,hybrid,remote}'
    check (work_modes <@ array['onsite', 'hybrid', 'remote']::text[]),
  willing_to_relocate boolean not null default false,
  nysc text not null default 'unknown'
    check (nysc in ('unknown', 'completed', 'serving', 'exempt', 'not_started', 'not_applicable')),
  confirmed boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A confirmed profile must carry a name and at least one skill.
  constraint confirmed_profile_has_facts check (not confirmed or (char_length(btrim(name)) > 0 and cardinality(skills) > 0))
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

create table public.experiences (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id text not null default (gen_random_uuid()::text) check (char_length(entry_id) between 1 and 100),
  position smallint not null default 0,
  title text not null default '' check (char_length(title) <= 160),
  organization text not null default '' check (char_length(organization) <= 180),
  dates text not null default '' check (char_length(dates) <= 100),
  bullets text[] not null default '{}' check (cardinality(bullets) <= 20),
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);
create index experiences_user_idx on public.experiences (user_id, position);

-- ---------------------------------------------------------------------------
-- Leads: imported, unreviewed opportunities
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  company text not null default '' check (char_length(company) <= 200),
  location text not null default '' check (char_length(location) <= 200),
  work_mode text not null default 'unknown' check (work_mode in ('onsite', 'hybrid', 'remote', 'unknown')),
  eligible_countries text[] not null default '{}' check (cardinality(eligible_countries) <= 30),
  description text not null default '' check (char_length(description) <= 15000),
  required_skills text[] not null default '{}' check (cardinality(required_skills) <= 60),
  preferred_skills text[] not null default '{}' check (cardinality(preferred_skills) <= 30),
  salary text not null default '' check (char_length(salary) <= 300),
  deadline text check (char_length(deadline) <= 40),
  application_type text not null default 'unknown'
    check (application_type in ('external_form', 'email', 'whatsapp', 'direct_message', 'walk_in', 'unknown')),
  application_destination text check (char_length(application_destination) <= 2000),
  subject_line text check (char_length(subject_line) <= 300),
  required_documents text[] not null default '{}' check (cardinality(required_documents) <= 20),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  evidence jsonb not null default '[]' check (jsonb_typeof(evidence) = 'array'),
  questions text[] not null default '{}' check (cardinality(questions) <= 12),
  source_url text check (char_length(source_url) <= 2000),
  source_label text not null default 'Pasted vacancy' check (char_length(source_label) <= 240),
  media_path text check (char_length(media_path) <= 400),
  raw_text text not null default '' check (char_length(raw_text) <= 50000),
  status text not null default 'needs_review' check (status in ('needs_review', 'published')),
  warnings text[] not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index leads_user_idx on public.leads (user_id, created_at desc);
create unique index leads_user_source_unique on public.leads (user_id, source_url) where source_url is not null;

-- ---------------------------------------------------------------------------
-- Jobs: shared samples (owner_id null) and each user's reviewed imports
-- ---------------------------------------------------------------------------
create table public.jobs (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,150}$'),
  owner_id uuid references auth.users (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  company text not null check (char_length(btrim(company)) between 1 and 200),
  location text not null default '' check (char_length(location) <= 200),
  category text not null default 'Imported' check (char_length(category) <= 80),
  work_mode text not null default 'unknown' check (work_mode in ('onsite', 'hybrid', 'remote', 'unknown')),
  eligible_countries text[] not null default '{}',
  required_skills text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  task_keywords text[] not null default '{}',
  experience_level text not null default 'any' check (experience_level in ('entry', 'mid', 'any')),
  description text not null default '' check (char_length(description) <= 15000),
  responsibilities text[] not null default '{}',
  salary text not null default 'Not stated' check (char_length(salary) <= 300),
  posted_at date not null default current_date,
  deadline date,
  status text not null default 'unknown' check (status in ('open', 'closed', 'unknown')),
  source_url text,
  source_label text not null default '',
  last_checked timestamptz,
  application_type text not null default 'unknown'
    check (application_type in ('external_form', 'email', 'whatsapp', 'direct_message', 'walk_in', 'unknown')),
  application_destination text,
  subject_line text,
  required_documents text[] not null default '{}',
  instructions text not null default '',
  is_demo boolean not null default false,
  review_status text not null default 'candidate_reviewed'
    check (review_status in ('sample', 'candidate_reviewed', 'source_checked')),
  evidence jsonb not null default '[]' check (jsonb_typeof(evidence) = 'array'),
  created_at timestamptz not null default now(),
  -- Only shared rows may claim to be samples or source checked.
  constraint owned_jobs_are_candidate_reviewed check (owner_id is null or review_status = 'candidate_reviewed')
);
create index jobs_owner_idx on public.jobs (owner_id, created_at desc);
create index jobs_lead_idx on public.jobs (lead_id);
create index jobs_deadline_idx on public.jobs (deadline) where deadline is not null and status <> 'closed';

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------
create table public.applications (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  status text not null default 'saved'
    check (status in ('saved', 'preparing', 'applied', 'interview', 'offer', 'archived')),
  notes text not null default '' check (char_length(notes) <= 5000),
  updated_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create index applications_job_idx on public.applications (job_id);
create trigger applications_touch before update on public.applications
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- CV exports: a snapshot of exactly what was downloaded
-- ---------------------------------------------------------------------------
create table public.cv_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id text references public.jobs (id) on delete set null,
  label text not null check (char_length(label) <= 260),
  profile jsonb not null,
  storage_path text,
  created_at timestamptz not null default now()
);
create index cv_exports_user_idx on public.cv_exports (user_id, created_at desc);
create index cv_exports_job_idx on public.cv_exports (job_id);

-- ---------------------------------------------------------------------------
-- Conversations: resumable guided flows
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  flow text not null check (flow in ('profile', 'import', 'tailor', 'apply', 'learn')),
  job_id text references public.jobs (id) on delete set null,
  messages jsonb not null default '[]' check (jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) <= 200),
  state jsonb not null default '{}' check (jsonb_typeof(state) = 'object'),
  status text not null default 'active' check (status in ('active', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_user_idx on public.conversations (user_id, flow, updated_at desc);
create index conversations_job_idx on public.conversations (job_id);
create trigger conversations_touch before update on public.conversations
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Rate limits (written only through consume_rate_limit)
-- ---------------------------------------------------------------------------
create table private.rate_limits (
  user_id uuid not null,
  bucket text not null,
  hits integer not null default 0,
  window_start timestamptz not null default now(),
  primary key (user_id, bucket)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.experiences enable row level security;
alter table public.leads enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.cv_exports enable row level security;
alter table public.conversations enable row level security;

create policy "profiles: owner reads" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "profiles: owner inserts" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "profiles: owner updates" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "profiles: owner deletes" on public.profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "experiences: owner reads" on public.experiences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "experiences: owner inserts" on public.experiences for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "experiences: owner updates" on public.experiences for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "experiences: owner deletes" on public.experiences for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "leads: owner reads" on public.leads for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "leads: owner inserts" on public.leads for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'needs_review');
create policy "leads: owner updates" on public.leads for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "leads: owner deletes" on public.leads for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "jobs: shared and own are readable" on public.jobs for select to authenticated
  using (owner_id is null or (select auth.uid()) = owner_id);
create policy "jobs: anyone reads shared samples" on public.jobs for select to anon
  using (owner_id is null);
create policy "jobs: owner inserts reviewed imports" on public.jobs for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "jobs: owner updates" on public.jobs for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "jobs: owner deletes" on public.jobs for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- The job sub-select runs under the caller's RLS, so a user can only track
-- applications for a sample or for a job they own.
create policy "applications: owner reads" on public.applications for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "applications: owner inserts visible jobs" on public.applications for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.jobs j where j.id = job_id));
create policy "applications: owner updates" on public.applications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.jobs j where j.id = job_id));
create policy "applications: owner deletes" on public.applications for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "cv_exports: owner reads" on public.cv_exports for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "cv_exports: owner inserts" on public.cv_exports for insert to authenticated
  with check ((select auth.uid()) = user_id and (job_id is null or exists (select 1 from public.jobs j where j.id = job_id)));
create policy "cv_exports: owner deletes" on public.cv_exports for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "conversations: owner reads" on public.conversations for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "conversations: owner inserts" on public.conversations for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "conversations: owner updates" on public.conversations for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "conversations: owner deletes" on public.conversations for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Data API grants (RLS above decides which rows)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.experiences, public.leads,
  public.applications, public.conversations to authenticated;
grant select, insert, delete on public.cv_exports to authenticated;
grant select, insert, update, delete on public.jobs to authenticated;
grant select on public.jobs to anon;

-- ---------------------------------------------------------------------------
-- RPC: save a whole profile atomically (profile row + ordered experience)
-- SECURITY INVOKER, so every write still passes the policies above.
-- ---------------------------------------------------------------------------
create or replace function public.save_profile(p jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item jsonb;
  i integer := 0;
begin
  if uid is null then
    raise exception 'Sign in to save your profile.' using errcode = '28000';
  end if;
  if jsonb_array_length(coalesce(p -> 'experience', '[]'::jsonb)) > 30 then
    raise exception 'Keep your experience to 30 entries or fewer.' using errcode = '22023';
  end if;

  insert into public.profiles as pr (
    user_id, name, email, phone, city, state, country, headline, summary, skills,
    education, projects, target_roles, work_modes, willing_to_relocate, nysc, confirmed, is_demo
  ) values (
    uid,
    coalesce(p ->> 'name', ''), coalesce(p ->> 'email', ''), coalesce(p ->> 'phone', ''),
    coalesce(p ->> 'city', ''), coalesce(p ->> 'state', 'Kwara'), coalesce(p ->> 'country', 'Nigeria'),
    coalesce(p ->> 'headline', ''), coalesce(p ->> 'summary', ''),
    coalesce(array(select jsonb_array_elements_text(p -> 'skills')), '{}'),
    coalesce(p ->> 'education', ''), coalesce(p ->> 'projects', ''),
    coalesce(array(select jsonb_array_elements_text(p -> 'targetRoles')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p -> 'workModes')), '{onsite,hybrid,remote}'),
    coalesce((p ->> 'willingToRelocate')::boolean, false),
    coalesce(p ->> 'nysc', 'unknown'),
    coalesce((p ->> 'confirmed')::boolean, false),
    coalesce((p ->> 'isDemo')::boolean, false)
  )
  on conflict (user_id) do update set
    name = excluded.name, email = excluded.email, phone = excluded.phone, city = excluded.city,
    state = excluded.state, country = excluded.country, headline = excluded.headline,
    summary = excluded.summary, skills = excluded.skills, education = excluded.education,
    projects = excluded.projects, target_roles = excluded.target_roles, work_modes = excluded.work_modes,
    willing_to_relocate = excluded.willing_to_relocate, nysc = excluded.nysc,
    confirmed = excluded.confirmed, is_demo = excluded.is_demo;

  delete from public.experiences where user_id = uid;
  for item in select * from jsonb_array_elements(coalesce(p -> 'experience', '[]'::jsonb)) loop
    insert into public.experiences (user_id, entry_id, position, title, organization, dates, bullets)
    values (
      uid,
      coalesce(nullif(btrim(item ->> 'id'), ''), gen_random_uuid()::text),
      i,
      coalesce(item ->> 'title', ''), coalesce(item ->> 'organization', ''), coalesce(item ->> 'dates', ''),
      coalesce(array(select jsonb_array_elements_text(item -> 'bullets')), '{}')
    )
    on conflict (user_id, entry_id) do update set
      position = excluded.position,
      title = excluded.title,
      organization = excluded.organization,
      dates = excluded.dates,
      bullets = excluded.bullets;
    i := i + 1;
  end loop;
end;
$$;
revoke execute on function public.save_profile(jsonb) from public, anon;
grant execute on function public.save_profile(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: publish a reviewed lead as one of the user's jobs, atomically.
-- ---------------------------------------------------------------------------
create or replace function public.publish_lead(lead_id uuid, opportunity jsonb)
returns setof public.jobs
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  l public.leads;
  dl text := nullif(btrim(coalesce(opportunity ->> 'deadline', '')), '');
  dest text := nullif(btrim(coalesce(opportunity ->> 'applicationDestination', '')), '');
  app_type text := coalesce(opportunity ->> 'applicationType', 'unknown');
  new_id text;
begin
  select * into l from public.leads where id = lead_id;
  if not found then
    raise exception 'This opportunity was not found in your workspace.' using errcode = 'P0002';
  end if;
  if btrim(coalesce(opportunity ->> 'title', '')) = '' or btrim(coalesce(opportunity ->> 'company', '')) = '' then
    raise exception 'Add a job title and employer before saving.' using errcode = '22023';
  end if;
  if dl is not null and dl !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Enter a valid deadline or leave it blank.' using errcode = '22023';
  end if;
  if dest is not null and app_type = 'email' and dest !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Check the application email address.' using errcode = '22023';
  end if;
  if dest is not null and app_type = 'external_form' and dest !~ '^https://[^\s/@:]+(/\S*)?$' then
    raise exception 'Application links must be public https:// addresses.' using errcode = '22023';
  end if;

  update public.leads set
    title = opportunity ->> 'title', company = opportunity ->> 'company',
    location = coalesce(opportunity ->> 'location', ''),
    work_mode = coalesce(opportunity ->> 'workMode', 'unknown'),
    eligible_countries = coalesce(array(select jsonb_array_elements_text(opportunity -> 'eligibleCountries')), '{}'),
    description = coalesce(opportunity ->> 'description', ''),
    required_skills = coalesce(array(select jsonb_array_elements_text(opportunity -> 'requiredSkills')), '{}'),
    preferred_skills = coalesce(array(select jsonb_array_elements_text(opportunity -> 'preferredSkills')), '{}'),
    salary = coalesce(opportunity ->> 'salary', ''), deadline = dl,
    application_type = app_type, application_destination = dest,
    subject_line = nullif(btrim(coalesce(opportunity ->> 'subjectLine', '')), ''),
    required_documents = coalesce(array(select jsonb_array_elements_text(opportunity -> 'requiredDocuments')), '{}'),
    instructions = coalesce(opportunity ->> 'instructions', ''),
    status = 'published'
  where id = lead_id
  returning * into l;

  new_id := 'import-' || l.id::text;
  insert into public.jobs (
    id, owner_id, lead_id, title, company, location, category, work_mode, eligible_countries,
    required_skills, preferred_skills, description, salary, posted_at, deadline, status, source_url,
    source_label, application_type, application_destination, subject_line, required_documents,
    instructions, is_demo, review_status, evidence
  ) values (
    new_id, uid, l.id, l.title, l.company, l.location, 'Imported', l.work_mode, l.eligible_countries,
    l.required_skills, l.preferred_skills, l.description, coalesce(nullif(l.salary, ''), 'Not stated'),
    l.created_at::date, dl::date, 'unknown', l.source_url, l.source_label, l.application_type,
    l.application_destination, l.subject_line, l.required_documents, l.instructions, l.is_demo,
    'candidate_reviewed', l.evidence
  )
  on conflict (id) do update set
    title = excluded.title, company = excluded.company, location = excluded.location,
    work_mode = excluded.work_mode, eligible_countries = excluded.eligible_countries,
    required_skills = excluded.required_skills, preferred_skills = excluded.preferred_skills,
    description = excluded.description, salary = excluded.salary, deadline = excluded.deadline,
    application_type = excluded.application_type, application_destination = excluded.application_destination,
    subject_line = excluded.subject_line, required_documents = excluded.required_documents,
    instructions = excluded.instructions;

  return query select * from public.jobs where id = new_id;
end;
$$;
revoke execute on function public.publish_lead(uuid, jsonb) from public, anon;
grant execute on function public.publish_lead(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: per-user rate limit for Edge Functions. SECURITY DEFINER is required
-- to write the private table; it only ever touches the caller's own rows.
-- ---------------------------------------------------------------------------
create or replace function public.consume_rate_limit(bucket text, max_per_minute integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  current_hits integer;
begin
  if uid is null then
    return false;
  end if;
  if char_length(bucket) > 40 or max_per_minute < 1 or max_per_minute > 120 then
    raise exception 'Invalid rate limit request.' using errcode = '22023';
  end if;
  insert into private.rate_limits as r (user_id, bucket, hits, window_start)
  values (uid, bucket, 1, now())
  on conflict (user_id, bucket) do update set
    hits = case when r.window_start < now() - interval '1 minute' then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - interval '1 minute' then now() else r.window_start end
  returning hits into current_hits;
  return current_hits <= max_per_minute;
end;
$$;
revoke execute on function public.consume_rate_limit(text, integer) from public, anon;
grant execute on function public.consume_rate_limit(text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: clear the signed-in user's workspace (leaves shared sample jobs intact)
-- ---------------------------------------------------------------------------
create or replace function public.reset_workspace()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Sign in to manage your workspace.' using errcode = '28000';
  end if;
  delete from public.conversations where user_id = uid;
  delete from public.cv_exports where user_id = uid;
  delete from public.applications where user_id = uid;
  delete from public.jobs where owner_id = uid;
  delete from public.leads where user_id = uid;
  delete from public.experiences where user_id = uid;
  delete from public.profiles where user_id = uid;
end;
$$;
revoke execute on function public.reset_workspace() from public, anon;
grant execute on function public.reset_workspace() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: push workspace changes to the signed-in owner (RLS applies)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.leads, public.jobs, public.applications, public.cv_exports, public.conversations;
