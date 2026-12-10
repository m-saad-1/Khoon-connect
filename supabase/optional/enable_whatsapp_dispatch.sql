-- Optional only: create Vault secrets named supabase_function_url and supabase_secret_key
-- before applying. Do not put credentials in this file.
create extension if not exists pg_net;

select cron.schedule(
  'khoon-connect-whatsapp-dispatch',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'supabase_function_url'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'supabase_secret_key')
      ),
      body := '{}'::jsonb
    );
  $job$
);
