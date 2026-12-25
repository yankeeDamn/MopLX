-- Optional: send scheduled issues every 5 minutes from Supabase itself.
-- Replace the two placeholders, then run in the SQL Editor.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('moplx-send-scheduled', '*/5 * * * *', $$
  select net.http_get(
    url := 'https://YOUR-SITE/api/cron/send',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET')
  );
$$);
