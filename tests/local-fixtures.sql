-- For an explicitly chosen local development database only.
begin;
do $fixture$
declare student uuid:='df8f6ab2-c008-47f7-836d-2620df68ad1c'; r record; new_post uuid;
begin
 if exists(select from rm.profiles where profiles.id=student) then return; end if;
 insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,created_at,updated_at)
 values(student,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','fixture-board@student.aiub.edu',now(),now(),now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',student)::text,true);
 perform public.save_profile('{"name":"Local fixture author","department":"CSE","skills":["annotation"],"interests":["NLP"],"roles":[],"hours":4}'::jsonb);
 for r in select * from (values
 ('Thesis','Detecting misleading Bangla product reviews','Data Science','NLP','Dataset annotation,Model evaluation','annotation,Python,NLP',4,2,1),
 ('Research','Mapping the walkability of campus routes','Design & Architecture','Urban Design','Field interviews','GIS,interviews,mapping',3,1,2),
 ('Thesis','Low-cost sensors for classroom air quality','Engineering','Electronics','Sensor prototyping','Arduino,prototyping',5,2,3),
 ('Research','How students choose mobile payment apps','Business','Marketing','Survey design','surveys,data analysis',3,1,4),
 ('Research','বাংলা শিক্ষাসামগ্রী খুঁজে পাওয়ার অভিজ্ঞতা','Computer Science','Human–Computer Interaction','Usability research','interviews,Bangla',4,2,5)
 ) f(kind,title,domain,subdomain,roles,skills,hours,capacity,days) loop
 new_post:=public.save_post(jsonb_build_object('kind',r.kind,'title',r.title,'stage',case when r.days=4 then 'Open to ideas' else 'Topic decided' end,'domain',r.domain,'subdomain',r.subdomain,
 'description',case when r.days=1 then 'We want to understand which signals distinguish misleading Bangla product reviews. Start by comparing a small batch of reviews and agreeing on annotation guidelines with the team.' else 'Help shape the research question, review related studies and plan a first round of data collection together.' end,
 'roles',string_to_array(r.roles,','),'skills',string_to_array(r.skills,','),'hours',r.hours,'existing',1,'capacity',r.capacity,'supervisor','Looking for one','contact','fixture-author@example.test','consent',true));
 update rm.posts set created_at=now()-make_interval(days=>r.days) where posts.id=new_post;
 end loop;
end $fixture$;
commit;
