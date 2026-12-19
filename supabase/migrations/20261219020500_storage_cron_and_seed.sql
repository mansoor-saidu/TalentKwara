-- Storage buckets and shared sample vacancies.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'user-cvs',
    'user-cvs',
    false,
    8388608,
    array[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ]
  ),
  (
    'vacancy-media',
    'vacancy-media',
    false,
    10485760,
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime'
    ]
  ),
  (
    'cv-exports',
    'cv-exports',
    false,
    8388608,
    array['application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "talentkwara storage: owner reads own folder"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('user-cvs', 'vacancy-media', 'cv-exports')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "talentkwara storage: owner uploads own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('user-cvs', 'vacancy-media', 'cv-exports')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "talentkwara storage: owner updates own folder"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('user-cvs', 'vacancy-media', 'cv-exports')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id in ('user-cvs', 'vacancy-media', 'cv-exports')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "talentkwara storage: owner deletes own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('user-cvs', 'vacancy-media', 'cv-exports')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create or replace function private.maintain_vacancies()
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.jobs
  set status = 'closed',
      last_checked = now()
  where deadline is not null
    and deadline < current_date
    and status <> 'closed';
end;
$$;

revoke execute on function private.maintain_vacancies() from public, anon, authenticated;

insert into public.jobs (
  id, owner_id, title, company, location, category, work_mode, eligible_countries,
  required_skills, preferred_skills, task_keywords, experience_level, description,
  responsibilities, salary, posted_at, deadline, status, source_url, source_label,
  application_type, application_destination, subject_line, required_documents,
  instructions, is_demo, review_status, evidence
) values
  (
    'sample-social', null, 'Social Media Assistant', 'Northline Creative', 'Ilorin, Kwara',
    'Marketing', 'hybrid', array['Nigeria'],
    array['Canva', 'Instagram', 'Content creation'], array['Copywriting'], array['graphics', 'posted'], 'entry',
    'Support a small creative team with social content, simple graphics, and an organized publishing calendar. This fictional listing demonstrates a local opportunity.',
    array['Create branded graphics and social posts.', 'Schedule content and respond to community enquiries.', 'Keep a simple record of content performance.'],
    '₦100,000–₦150,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-support', null, 'Customer Support Associate', 'Relay Commerce', 'Remote, Nigeria',
    'Customer service', 'remote', array['Nigeria'],
    array['Customer service', 'Microsoft Excel'], array['Zendesk'], array['customer', 'enquiries'], 'entry',
    'Help customers resolve product and order questions through email and chat. This fictional role is open to candidates based in Nigeria.',
    array['Respond to customer enquiries in writing.', 'Maintain accurate support records.', 'Escalate complex issues to the operations team.'],
    '₦150,000–₦220,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-admin', null, 'Administrative Assistant', 'Cedar Learning', 'Ilorin, Kwara',
    'Administration', 'onsite', array['Nigeria'],
    array['Microsoft Excel', 'Customer service'], array['Microsoft Word', 'Scheduling'], array['records', 'stock'], 'entry',
    'Support the day-to-day administration of a learning centre, including records and front-desk enquiries. Illustrative vacancy only.',
    array['Organize daily administrative records.', 'Welcome visitors and answer enquiries.', 'Maintain spreadsheets and appointment schedules.'],
    '₦90,000–₦130,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-va', null, 'Virtual Assistant', 'Pinework Partners', 'Remote, Nigeria',
    'Administration', 'remote', array['Nigeria'],
    array['Microsoft Excel', 'Scheduling', 'Email management'], array['Google Workspace'], array['records'], 'entry',
    'Organize schedules, inboxes and research tasks for a distributed team. This is an example role, not an active vacancy.',
    array['Manage calendars and email correspondence.', 'Keep shared documents organized.', 'Research and summarize operational information.'],
    '$300–$500 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-retail', null, 'Retail Operations Assistant', 'Everyday Market', 'Offa, Kwara',
    'Operations', 'onsite', array['Nigeria'],
    array['Stock management', 'Customer service', 'Microsoft Excel'], array[]::text[], array['stock', 'customer'], 'entry',
    'Assist a retail team with inventory, customer service and daily records. This is a fictional example.',
    array['Update stock records.', 'Assist customers with product questions.', 'Support routine inventory checks.'],
    '₦80,000–₦110,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-design', null, 'Junior Graphic Designer', 'Form & Field', 'Remote, Nigeria',
    'Design', 'remote', array['Nigeria'],
    array['Canva', 'Figma', 'Typography'], array['Adobe Photoshop'], array['design', 'graphics'], 'entry',
    'Produce digital design assets for social campaigns and websites. Illustrative opportunity with a portfolio requirement.',
    array['Design social and web graphics.', 'Apply typography and layout principles.', 'Share a portfolio of original work.'],
    '₦140,000–₦200,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV', 'Portfolio'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-dev', null, 'Junior Frontend Developer', 'Stackwell Labs', 'Remote, Nigeria',
    'Technology', 'remote', array['Nigeria'],
    array['React', 'TypeScript', 'HTML', 'CSS'], array['Next.js', 'Git'], array['website', 'application'], 'entry',
    'Build accessible web interfaces with a small product team. Fictional listing for testing technical skill matching.',
    array['Build and maintain React interfaces.', 'Use TypeScript and Git.', 'Test responsive and accessible behavior.'],
    '₦200,000–₦350,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  ),
  (
    'sample-us', null, 'Community Coordinator', 'Common Ground', 'Remote, United States only',
    'Marketing', 'remote', array['United States'],
    array['Instagram', 'Content creation', 'Customer service'], array[]::text[], array[]::text[], 'entry',
    'Example of a remote vacancy restricted to the United States. It should not be recommended to a candidate based in Nigeria.',
    array['Coordinate community content and enquiries.'],
    '$2,000 / month', '2026-12-12', null, 'open', null, 'Illustrative vacancy',
    'unknown', null, null, array['CV'],
    'This is a sample vacancy for exploring TalentKwara. Applications are not accepted.',
    true, 'sample', '[]'::jsonb
  )
on conflict (id) do update set
  title = excluded.title,
  company = excluded.company,
  location = excluded.location,
  category = excluded.category,
  work_mode = excluded.work_mode,
  eligible_countries = excluded.eligible_countries,
  required_skills = excluded.required_skills,
  preferred_skills = excluded.preferred_skills,
  task_keywords = excluded.task_keywords,
  description = excluded.description,
  responsibilities = excluded.responsibilities,
  salary = excluded.salary,
  required_documents = excluded.required_documents,
  instructions = excluded.instructions;
