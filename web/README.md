# AetherPress — Next.js + Supabase Blog

Full-stack editorial blog with public essays and a clean admin CMS.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Supabase Auth, Postgres, and Storage

## Setup

1. Copy env vars:

```bash
cp .env.example .env.local
```

2. Fill in:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

3. Apply the SQL migration from the repo root:

```text
supabase/migrations/20260804010000_nextjs_blog_schema.sql
```

Run it in the Supabase SQL editor (or via Supabase CLI). It creates `categories`, `tags`, `post_tags`, adds CMS columns on `posts`, RLS policies, and storage policies for `blog-images`.

4. Install & run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Routes

| Path | Description |
|------|-------------|
| `/` | Paginated published posts |
| `/posts/[slug]` | Single essay (markdown) |
| `/category/[slug]`, `/tag/[slug]` | Filters |
| `/login`, `/signup` | Supabase email/password auth |
| `/admin` | Bloomly Studio |
| `/admin/editor` | Story editor |
| `/api/health` | Keep-alive ping for free-tier pause |

## Auth & roles

- Public nav has **Log in** / **Sign up** for everyone.
- New accounts get role `user` in `public.profiles`.
- `/account` is for all signed-in users.
- `/admin/*` requires role `admin` (client auth gate + RLS).

### Deployed on bloomly.co.ke

Bloomly Studio is served at **`https://bloomly.co.ke/admin/`**. The story editor is **`/admin/editor/`**. Older writing-desk paths redirect there.

### Make the first admin

After signing up once, run this in the Supabase SQL editor (replace the email):

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

Then sign in and open `/admin/`.

## Keep Supabase awake

Hit `/api/health` on a schedule (cron / uptime monitor) so free-tier projects are less likely to stay paused.
