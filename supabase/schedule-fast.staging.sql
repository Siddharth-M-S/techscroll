-- LOCAL PATCH ONLY. Apply later to an isolated staging Supabase project if approved.
-- Run supabase/schedule.sql first with its staging-only Vault secrets.
-- Replaces (not duplicates) the same named job. Reapply schedule.sql to roll back.
-- 720 polls/day before the separate daily fallback; validate quotas and source policy first.
-- Runs on even minutes, unlike the daily Vercel fallback at minute 17.
do $$
begin
 if not exists (select from cron.job where jobname='techscroll-refresh') then
   raise exception 'Configure the existing TechScroll refresh job first';
 end if;
 perform cron.schedule('techscroll-refresh','*/2 * * * *',
 $job$
 select net.http_get(
   url := (select decrypted_secret from vault.decrypted_secrets where name='techscroll_origin') || '/api/ingest',
   headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='techscroll_cron')),
   timeout_milliseconds := 65000
 );
 $job$);
end $$;
