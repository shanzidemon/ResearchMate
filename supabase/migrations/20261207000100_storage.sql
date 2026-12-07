begin;
create schema rm;
revoke all on schema rm from public, anon, authenticated;
create table rm.allowed_domains(domain text primary key check(domain = lower(domain)));
insert into rm.allowed_domains values ('student.aiub.edu');
create table rm.fields(domain text primary key, subdomains text[] not null);
insert into rm.fields values
 ('Data Science',array['NLP','Machine Learning','Computer Vision','Statistics']),
 ('Computer Science',array['Human–Computer Interaction','Software Engineering','Networks','Algorithms']),
 ('Engineering',array['Energy Systems','Electronics','Robotics','Telecommunications']),
 ('Business',array['Marketing','Finance','Management','Supply Chain']),
 ('Social Sciences',array['Education','Communication','Development Studies']),
 ('Design & Architecture',array['Urban Design','Architecture','Interaction Design']),
 ('Life Sciences',array['Public Health','Environmental Science','Biology']),
 ('Other',array[]::text[]);

create function rm.eligible(email text) returns boolean language sql stable
set search_path=pg_catalog,rm as $$
 select email ~ '^[^@[:space:]]+@[^@[:space:]]+$' and exists(select from allowed_domains d where d.domain=lower(split_part(email,'@',2)))
$$;
create function public.student_signup(event jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,rm as $$
begin
 if eligible(event->'user'->>'email') is not true then
   return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Use an eligible student mailbox.'));
 end if;
 return '{}'::jsonb;
end $$;
revoke all on function public.student_signup(jsonb) from public, anon, authenticated;
grant execute on function public.student_signup(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
create function rm.guard_email() returns trigger language plpgsql security definer set search_path=pg_catalog,rm as $$
begin
 if eligible(new.email) is not true or (nullif(new.email_change,'') is not null and eligible(new.email_change) is not true) then
   raise exception 'Use an eligible student mailbox.';
 end if;
 return new;
end $$;
create trigger researchmate_email before insert or update of email,email_change on auth.users for each row execute function rm.guard_email();
create function rm.student_id() returns uuid language sql stable security definer set search_path=pg_catalog,rm as $$
 select id from auth.users where id=auth.uid() and email_confirmed_at is not null and eligible(email)
$$;
create function rm.valid_tags(tags text[]) returns boolean language sql immutable as $$
 select cardinality(tags)<=12 and not exists(select from unnest(tags) as v where v is null or length(trim(v)) not between 1 and 60)
$$;
create domain rm.short_text as text check(length(trim(value)) between 1 and 120);
create domain rm.body_text as text check(length(trim(value)) between 1 and 4000);
create domain rm.mailbox as text check(length(value)<=254 and value ~ '^[^@[:space:][:cntrl:]]+@[^@[:space:][:cntrl:]]+[.][^@[:space:][:cntrl:]]+$');
create domain rm.hours as int check(value between 1 and 168);
create table rm.profiles(
 id uuid primary key references auth.users on delete cascade,
 name rm.short_text not null, department rm.short_text not null,
 interests text[] not null check(rm.valid_tags(interests)), skills text[] not null check(rm.valid_tags(skills)),
 roles text[] not null check(rm.valid_tags(roles)), hours rm.hours
);
create table rm.posts(
 id uuid primary key default gen_random_uuid(), owner uuid not null references rm.profiles,
 kind text not null check(kind in ('Thesis','Research')), stage text not null check(stage in ('Topic decided','Open to ideas')),
 title text not null check(length(trim(title)) between 1 and 180), domain text not null references rm.fields, subdomain rm.short_text,
 description rm.body_text not null, existing int not null check(existing between 1 and 1000), capacity int not null check(capacity between 1 and 1000),
 roles text[] not null check(rm.valid_tags(roles)), skills text[] not null check(rm.valid_tags(skills)), hours rm.hours,
 supervisor text not null check(supervisor in ('Looking for one','In discussion','Confirmed','Not applicable')), supervisor_name rm.short_text,
 meeting text check(meeting in ('On campus','Online','Hybrid')), deadline date,
 closed boolean not null default false, hidden boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index posts_feed on rm.posts(created_at desc,id) where not hidden;
create index posts_owner on rm.posts(owner,created_at desc);
create table rm.post_contacts(post_id uuid primary key references rm.posts, email rm.mailbox not null, consented_at timestamptz not null default now());
create table rm.applications(
 id uuid primary key default gen_random_uuid(), post_id uuid not null references rm.posts, applicant uuid not null references rm.profiles,
 intro rm.body_text not null, role rm.short_text not null, hours rm.hours,
 status text not null default 'Pending' check(status in ('Pending','Accepted','Declined','Withdrawn')),
 created_at timestamptz not null default now(), decided_at timestamptz
);
create unique index applications_active on rm.applications(post_id,applicant) where status in ('Pending','Accepted');
create index applications_review on rm.applications(post_id,status,created_at desc);
create index applications_activity on rm.applications(applicant,created_at desc);
create table rm.application_contacts(application_id uuid primary key references rm.applications, email rm.mailbox not null, consented_at timestamptz not null default now(), accepted_author_email rm.mailbox);
create table rm.threads(id uuid primary key default gen_random_uuid(),post_id uuid not null references rm.posts,student uuid not null references rm.profiles,unique(post_id,student));
create index threads_student on rm.threads(student);
create table rm.messages(id bigint generated always as identity primary key,thread_id uuid not null references rm.threads,sender uuid not null references rm.profiles,body rm.body_text not null,created_at timestamptz not null default now());
create index messages_thread on rm.messages(thread_id,id);
create table rm.reports(id bigint generated always as identity primary key,post_id uuid not null references rm.posts,reporter uuid not null references rm.profiles,reason rm.body_text not null,created_at timestamptz not null default now(),unique(post_id,reporter));
create table rm.rate_windows(student uuid not null, action text not null, bucket timestamptz not null, count int not null, primary key(student,action));
create function rm.limit_action(member uuid, action_name text, hourly_max int) returns void language plpgsql set search_path=pg_catalog,rm as $$
declare n int; window_start timestamptz:=date_trunc('hour',now());
begin
 insert into rate_windows as r values(member,action_name,window_start,1)
 on conflict(student,action) do update set bucket=window_start,count=case when r.bucket=window_start then r.count+1 else 1 end returning count into n;
 if n>hourly_max then raise exception 'Hourly limit reached. Try again next hour.'; end if;
end $$;
create function rm.member_id() returns uuid language plpgsql stable set search_path=pg_catalog,rm as $$
declare member uuid:=student_id();
begin
 if member is null then raise exception 'Verify your student email to continue.'; end if;
 if not exists(select from profiles where id=member) then raise exception 'Complete your profile to continue.'; end if;
 return member;
end $$;
create function rm.accepted(p uuid) returns int language sql stable set search_path=pg_catalog,rm as $$
 select count(*)::int from applications where post_id=p and status='Accepted'
$$;
create function rm.recruitment(p rm.posts) returns text language sql stable set search_path=pg_catalog,rm as $$
 select case when p.hidden or p.closed then 'Closed' when p.deadline<(now() at time zone 'Asia/Dhaka')::date then 'Expired'
 when p.capacity<=accepted(p.id) then 'Team full' else 'Open' end
$$;
-- Deliberately enumerate every guest-visible field.
create function rm.summary(p rm.posts) returns jsonb language sql stable set search_path=pg_catalog,rm as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'stage',p.stage,'title',p.title,'domain',p.domain,'subdomain',p.subdomain,
 'roles',p.roles,'skills',p.skills,'hours',p.hours,'places',p.capacity-accepted(p.id),'state',recruitment(p),'created_at',p.created_at)
$$;
do $$ declare t record; begin for t in select tablename from pg_tables where schemaname='rm' loop
 execute format('alter table rm.%I enable row level security',t.tablename);
end loop; end $$;
revoke all on all tables in schema rm from public,anon,authenticated;
revoke all on all functions in schema rm from public,anon,authenticated;
commit;
