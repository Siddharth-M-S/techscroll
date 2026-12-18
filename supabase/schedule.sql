-- Optional alternative to GitHub Actions. Configure the two Vault secrets first.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
begin
 if not exists (select from vault.decrypted_secrets where name='techscroll_origin' and decrypted_secret ~ '^https://[a-z0-9-]+[.]vercel[.]app$')
 or not exists (select from vault.decrypted_secrets where name='techscroll_cron' and length(decrypted_secret)>=32) then
 raise exception 'Set techscroll_origin and techscroll_cron in Vault first';
 end if;
end $$;
select cron.schedule('techscroll-refresh','17 0,2,4,8,10,12,14,16,18,20,22 * * *',
$job$
 select net.http_get(
   url := (select decrypted_secret from vault.decrypted_secrets where name='techscroll_origin') || '/api/ingest',
   headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='techscroll_cron')),
   timeout_milliseconds := 65000
 );
$job$);
