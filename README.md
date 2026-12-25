# MopLX

A DevOps newsletter and learning site built with Next.js, Supabase and Resend.

## What admins can do (`/admin`)

- **Newsletter:** visual editor with autosave and version history, website and email preview, test send, send now or schedule, delivery counts.
- **Articles:** the same editor, plus cover image, drafts, search and bulk actions.
- **Media:** upload, caption, reuse and delete images and videos. You can also drag or paste images into the editor.
- **Animated workflows:** add steps and arrows, choose an animation. The website plays it live; email gets a GIF of it.

Readers confirm their address before they're added, and can unsubscribe in one click.

## Setup

You need Node.js 20.9 or newer, a Supabase project and a Resend account with a verified domain.

1. **Database.** In Supabase → SQL Editor, run all of `supabase/schema.sql`. It's safe to run again on an existing project. Then add yourself:
   ```sql
   insert into public.admin_users (email) values ('you@example.com');
   ```
2. **Your login.** Supabase → Authentication → Users → add a user with that same email. Then turn **off** "Allow new users to sign up". Readers don't need accounts.
3. **Environment.** Copy `.env.example` to `.env.local` and fill it in. Set the same values in your host.
4. **Run.**
   ```bash
   npm install
   npm run dev
   ```
5. **Tracking (optional).** In Resend → Webhooks, add `https://your-site/api/webhooks/resend` for delivered, opened, clicked, bounced and complained. Put its signing secret in `RESEND_WEBHOOK_SECRET`. Open and click tracking must also be on for your Resend domain.

## Scheduled sending

`vercel.json` runs `/api/cron/send` once a day at 09:00 IST (03:30 UTC), so a scheduled issue goes out at the next run after its time. For 5-minute precision, fill in and run `supabase/scheduler.sql`.

## Limits

- Images up to 10 MB (wider than 1600 px are resized), videos up to 50 MB.
- A workflow has up to 30 steps, and arrows point downwards only (no loops).
- Paid articles are hidden from readers; there is no payment integration yet.
- Your Resend plan caps how many emails you can send per day.

## Commands

```bash
npm run dev     # local server
npm run lint
npm run build
```
