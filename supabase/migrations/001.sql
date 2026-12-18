begin;
create schema if not exists private;
revoke all on schema private from public;
create table users(id uuid primary key references auth.users on delete cascade, username text unique not null check(username ~ '^[a-z0-9_]{3,24}$'),avatar_url text,created_at timestamptz default now());
create table sources(id uuid primary key default gen_random_uuid(),name text unique not null,type text not null check(type in ('rss','youtube')),url_or_query text not null,active boolean default true,last_fetched_at timestamptz);
create table items(
 id uuid primary key default gen_random_uuid(),external_id text unique not null,
 source_type text not null check(source_type in ('rss','youtube','manual')),
 source_name text not null,source_url text not null,title text not null,description text not null,brief jsonb,
 url text unique not null check(url ~ '^https?://'), image_url text,
 category text not null check(category in ('AI','Coding','Gadgets','Security','Cloud','Robotics','Web3','Other')),
 is_tech boolean not null check(is_tech), ai_confidence real not null check(ai_confidence between 0.6 and 1),
 classification_cached boolean not null default true check(classification_cached),
 submitted_by uuid references users on delete set null,published_at timestamptz(3),
 created_at timestamptz(3) not null default clock_timestamp());
create table likes(item_id uuid references items on delete cascade,user_id uuid references users on delete cascade,created_at timestamptz default now(),primary key(item_id,user_id));
create table bookmarks(item_id uuid references items on delete cascade,user_id uuid references users on delete cascade,created_at timestamptz default now(),primary key(item_id,user_id));
create index latest on items(created_at desc,id desc);
create index by_category on items(category,created_at desc);
create index tech on items(is_tech) where is_tech;
create index search_idx on items using gin(to_tsvector('english',title||' '||description));
create index recent_likes on likes(created_at,item_id);
create index saved_by on bookmarks(user_id,item_id);
create table private.limits(k text primary key,n integer not null,until_at timestamptz not null);
create table private.decisions(hash text primary key, verdict jsonb not null);
alter table private.limits enable row level security;
alter table private.decisions enable row level security;
revoke all on all tables in schema private from public,anon,authenticated;
create function private.member() returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from public.users where id=auth.uid())
$$;
grant usage on schema private to authenticated;
revoke all on function private.member() from public;
grant execute on function private.member() to authenticated;
do $$
declare t text;
begin
 foreach t in array array['users','items','sources','likes','bookmarks'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public,anon,authenticated',t);
 execute format('grant select on %I to authenticated',t);
 execute format('create policy members on %I for select to authenticated using ((select private.member()))',t);
 if t in ('likes','bookmarks') then
 execute format('grant insert(item_id,user_id),delete on %I to authenticated',t);
 execute format('create policy add_own on %I for insert to authenticated with check (user_id=auth.uid() and private.member())',t);
 execute format('create policy remove_own on %I for delete to authenticated using (user_id=auth.uid())',t);
 end if;
 end loop;
end $$;
-- Only the server sets this transaction-local value after classification.
grant insert on items to authenticated;
create policy approved_links on items for insert to authenticated with check (
 private.member() and submitted_by=auth.uid() and source_type='manual'
 and external_id=current_setting('app.approved',true));
insert into sources(name,type,url_or_query) values
('Hacker News','rss','https://news.ycombinator.com/rss'),
('The Verge','rss','https://www.theverge.com/rss/index.xml'),
('Ars Technica','rss','https://feeds.arstechnica.com/arstechnica/index'),
('TechCrunch','rss','https://techcrunch.com/feed/'),
('MIT Technology Review','rss','https://www.technologyreview.com/feed/'),
('WIRED','rss','https://www.wired.com/feed/rss'),
('VentureBeat','rss','https://venturebeat.com/feed/'),
('Engadget','rss','https://www.engadget.com/rss.xml'),
('YouTube','youtube','artificial intelligence|coding|gadgets|cybersecurity|cloud computing|robotics');
commit;
