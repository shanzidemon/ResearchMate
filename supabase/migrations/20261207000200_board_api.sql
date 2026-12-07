begin;
create function public.board_catalog() returns jsonb language sql stable security definer set search_path=pg_catalog,rm as $$
 select jsonb_build_object('fields',(select jsonb_object_agg(domain,subdomains order by domain) from fields),
 'domains',(select jsonb_agg(domain order by domain) from allowed_domains))
$$;
create function public.board_feed() returns setof jsonb language sql stable security definer set search_path=pg_catalog,rm as $$
 select summary(p) from posts p where not hidden order by created_at desc,id
$$;
create function public.my_profile() returns jsonb language sql stable security definer set search_path=pg_catalog,rm as $$
 select to_jsonb(p) from profiles p where id=student_id()
$$;
create function rm.tags(v jsonb) returns text[] language sql immutable as $$
 select array(select distinct trim(t) from jsonb_array_elements_text(coalesce(v,'[]')) t where trim(t)<>'' order by 1)
$$;
create function public.save_profile(data jsonb) returns void language plpgsql security definer set search_path=pg_catalog,rm as $$
declare member uuid:=student_id();
begin
 if member is null then raise exception 'Verify your student email to continue.'; end if;
 insert into profiles values(member,trim(data->>'name'),trim(data->>'department'),tags(data->'interests'),tags(data->'skills'),tags(data->'roles'),(data->>'hours')::int)
 on conflict(id) do update set name=excluded.name,department=excluded.department,interests=excluded.interests,skills=excluded.skills,roles=excluded.roles,hours=excluded.hours;
end $$;
create function public.save_post(data jsonb, post_key uuid default null) returns uuid language plpgsql security definer set search_path=pg_catalog,rm as $$
declare
 member uuid:=member_id(); current_post posts; result_id uuid;
 sub text:=nullif(trim(data->>'subdomain'),''); previous_deadline date;
begin
 if post_key is not null then
   select * into current_post from posts where id=post_key and owner=member and not hidden for update;
   if not found then raise exception 'Post unavailable.'; end if;
   if (data->>'capacity')::int<accepted(post_key) then raise exception 'Places cannot be fewer than accepted applicants.'; end if;
   previous_deadline:=current_post.deadline;
 else perform limit_action(member,'post',6);
 end if;
 if data->'consent' is distinct from 'true'::jsonb then raise exception 'Confirm contact sharing before publishing.'; end if;
 if sub is not null and not coalesce((data->>'custom_subdomain')::boolean,false) and not exists(select from fields where domain=data->>'domain' and sub=any(subdomains)) then raise exception 'Choose a subdomain in this academic field.'; end if;
 if (data->>'deadline')::date<(now() at time zone 'Asia/Dhaka')::date and (data->>'deadline')::date is distinct from previous_deadline then raise exception 'Choose today or a later application date.'; end if;
 insert into posts as p(id,owner,kind,stage,title,domain,subdomain,description,existing,capacity,roles,skills,hours,supervisor,supervisor_name,meeting,deadline)
 values(coalesce(post_key,gen_random_uuid()),member,data->>'kind',data->>'stage',trim(data->>'title'),data->>'domain',sub,trim(data->>'description'),
 (data->>'existing')::int,(data->>'capacity')::int,tags(data->'roles'),tags(data->'skills'),(data->>'hours')::int,data->>'supervisor',nullif(trim(data->>'supervisor_name'),''),nullif(data->>'meeting',''),(data->>'deadline')::date)
 on conflict(id) do update set kind=excluded.kind,stage=excluded.stage,title=excluded.title,domain=excluded.domain,subdomain=excluded.subdomain,description=excluded.description,
 existing=excluded.existing,capacity=excluded.capacity,roles=excluded.roles,skills=excluded.skills,hours=excluded.hours,supervisor=excluded.supervisor,supervisor_name=excluded.supervisor_name,
 meeting=excluded.meeting,deadline=excluded.deadline,updated_at=now() returning id into result_id;
 insert into post_contacts values(result_id,trim(data->>'contact'),now()) on conflict(post_id) do update set email=excluded.email,consented_at=excluded.consented_at;
 return result_id;
end $$;
create function public.set_closed(post_key uuid, closed_value boolean) returns void language plpgsql security definer set search_path=pg_catalog,rm as $$
begin
 update posts set closed=closed_value,updated_at=now() where id=post_key and owner=member_id() and not hidden;
 if not found then raise exception 'Post unavailable.'; end if;
end $$;
create function public.post_detail(post_key uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,rm as $$
declare p posts; member uuid:=student_id(); result jsonb;
begin
 select * into p from posts where id=post_key and not hidden;
 if not found then return null; end if;
 result:=summary(p);
 if member is null then return result; end if;
 return result||jsonb_build_object('owner',p.owner,'author',(select name from profiles where id=p.owner),'department',(select department from profiles where id=p.owner),
   'description',p.description,'existing',p.existing,'capacity',p.capacity,'accepted',accepted(p.id),'supervisor',p.supervisor,'supervisor_name',p.supervisor_name,
   'meeting',p.meeting,'deadline',p.deadline,'closed',p.closed,'mine',member=p.owner,
   'contact',case when member=p.owner then (select email from post_contacts where post_id=p.id) end,
   'application',(select status from applications where post_id=p.id and applicant=member order by created_at desc limit 1));
end $$;
create function public.apply_to_post(post_key uuid,data jsonb) returns uuid language plpgsql security definer set search_path=pg_catalog,rm as $$
declare p posts; member uuid:=member_id(); app_id uuid; state text;
begin
 select * into p from posts where id=post_key and not hidden for update;
 if not found then raise exception 'Post unavailable.'; end if;
 if p.owner=member then raise exception 'You already own this post.'; end if;
 state:=recruitment(p);
 if state<>'Open' then raise exception '%',state; end if;
 if data->'consent' is distinct from 'true'::jsonb then raise exception 'Confirm contact sharing before applying.'; end if;
 if exists(select from applications where post_id=p.id and applicant=member and status in ('Pending','Accepted')) then raise exception 'You already have an active application.'; end if;
 perform limit_action(member,'apply',15);
 insert into applications(post_id,applicant,intro,role,hours) values(p.id,member,trim(data->>'intro'),trim(data->>'role'),(data->>'hours')::int) returning id into app_id;
 insert into application_contacts(application_id,email) values(app_id,trim(data->>'contact'));
 return app_id;
end $$;
create function public.decide_application(application_key uuid, decision text) returns text language plpgsql security definer set search_path=pg_catalog,rm as $$
declare member uuid:=member_id(); p posts; a applications; state text;
begin
 -- Every capacity edit, application and decision serializes on the same post.
 select p0.* into p from posts p0 join applications a0 on a0.post_id=p0.id where a0.id=application_key and
 ((decision='Withdrawn' and a0.applicant=member) or (decision in ('Accepted','Declined') and p0.owner=member)) for update of p0;
 if not found then raise exception 'Application unavailable.'; end if;
 select * into strict a from applications where id=application_key for update;
 if a.status=decision then return decision; end if;
 if a.status<>'Pending' then raise exception 'This application has already been decided.'; end if;
 if decision='Accepted' then
   state:=recruitment(p);
   if state<>'Open' then raise exception '%',state; end if;
   update application_contacts set accepted_author_email=(select email from post_contacts where post_id=p.id) where application_id=a.id;
 end if;
 update applications set status=decision,decided_at=now() where id=a.id;
 return decision;
end $$;
create function public.send_message(post_key uuid,body text,thread_key uuid default null) returns uuid language plpgsql security definer set search_path=pg_catalog,rm as $$
declare member uuid:=member_id(); author_id uuid; result_id uuid;
begin
 select owner into author_id from posts where id=post_key and not hidden;
 if not found then raise exception 'Post unavailable.'; end if;
 perform limit_action(member,'message',30);
 if thread_key is null then
   if author_id=member then raise exception 'Open a student question in My Activity.'; end if;
   insert into threads(post_id,student) values(post_key,member) on conflict(post_id,student) do update set student=excluded.student returning id into result_id;
 else
   select id into result_id from threads where post_id=post_key and id=thread_key and member in (author_id,student);
   if not found then raise exception 'Thread unavailable.'; end if;
 end if;
 insert into messages(thread_id,sender,body) values(result_id,member,trim(body));
 return result_id;
end $$;
create function public.report_post(post_key uuid,reason text) returns void language plpgsql security definer set search_path=pg_catalog,rm as $$
declare member uuid:=member_id();
begin
 if not exists(select from posts where id=post_key and not hidden) then raise exception 'Post unavailable.'; end if;
 perform limit_action(member,'report',10);
 insert into reports(post_id,reporter,reason) values(post_key,member,trim(reason)) on conflict(post_id,reporter) do nothing;
end $$;
create function public.my_activity() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,rm as $$
declare member uuid:=member_id();
begin return jsonb_build_object(
 'posts',coalesce((select jsonb_agg(summary(p)||jsonb_build_object('closed',p.closed,'hidden',p.hidden) order by p.created_at desc) from posts p where p.owner=member),'[]'),
 'applications',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'post_id',p.id,'title',p.title,'review',p.owner=member,'status',a.status,'state',recruitment(p),'intro',a.intro,
 'role',a.role,'hours',a.hours,'name',pr.name,'interests',pr.interests,'department',pr.department,'author',owner_profile.name,
 'contact',case when a.status='Accepted' then case when p.owner=member then c.email else c.accepted_author_email end end,
 'own_contact',case when a.status='Accepted' then case when p.owner=member then c.accepted_author_email else c.email end end) order by (a.status='Pending') desc,a.created_at desc)
 from applications a join posts p on p.id=a.post_id join profiles pr on pr.id=a.applicant join profiles owner_profile on owner_profile.id=p.owner join application_contacts c on c.application_id=a.id where member in (a.applicant,p.owner)),'[]'),
 'threads',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'post_id',p.id,'title',p.title,'hidden',p.hidden,
 'other',case when member=p.owner then s.name else o.name end,'messages',(select jsonb_agg(jsonb_build_object('body',m.body,'mine',m.sender=member,'created_at',m.created_at) order by m.id) from messages m where m.thread_id=t.id))
 order by (select max(m.id) from messages m where m.thread_id=t.id) desc)
 from threads t join posts p on p.id=t.post_id join profiles s on s.id=t.student join profiles o on o.id=p.owner where member in(t.student,p.owner)),'[]')
 ); end $$;

-- Supabase installations may assign explicit default grants to API roles.
do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('board_catalog','board_feed','my_profile','save_profile','save_post','set_closed','post_detail','apply_to_post','decide_application','send_message','report_post','my_activity') loop
   execute format('revoke all on function %s from public,anon,authenticated',f);
   execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
grant execute on function public.board_catalog(),public.board_feed(),public.post_detail(uuid) to anon;
revoke all on all functions in schema rm from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
