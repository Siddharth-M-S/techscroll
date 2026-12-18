-- For installations created before publication dates became nullable.
begin;
alter table public.items alter column published_at drop not null;
update public.items set published_at=null where source_type='manual';
-- The original demo set these two timestamps to precisely the same value.
update public.items set published_at=case url
 when 'https://openai.com/index/hello-gpt-4o/' then '2024-05-13 00:00:00+00'::timestamptz
 when 'https://www.apple.com/newsroom/2024/10/apple-unveils-macbook-pro-featuring-m4-family-of-chips/' then '2024-10-30 00:00:00+00'::timestamptz
 else null end
where source_type='rss' and published_at=created_at and ai_confidence=1 and source_url=substring(url from '^https?://[^/]+');
commit;
