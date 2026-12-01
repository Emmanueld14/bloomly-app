# Bloomly audit — 1 December 2026

This note records what the site was doing before the changes in this branch, and what this branch changes. It is not a claim that every Supabase policy is already applied in production. The SQL file has to be run in the Supabase SQL editor.

## What already worked

- Static pages for programmes, resources, the team, the newsletter, and twelve essays, with search and category filters on Explore (`/blog/`).
- Article pages with related essays and WhatsApp, X, and copy-link sharing.
- Supabase email/password accounts, profile setup, and an admin desk for posts, comments, media, categories, email logs, and users.
- Likes and comments on essays for signed-in members, with comment hide/delete in admin.
- Row Level Security on the main tables. The anon key in the browser is the public client key. Service-role keys stay in server scripts and Edge Functions.

## What was broken or incomplete

- The public homepage was a Next.js shell that only said “Loading essays…” until JavaScript fetched Supabase. Its navigation was Blog, Log in, and Sign up, so programmes, the team, resources, and the newsletter were easy to miss. Links to `/category/` and `/tag/` had no published pages.
- There was no way to submit a story, send feedback, join a writer list, volunteer, or register programme interest except by subscribing to the newsletter.
- “Join interest list” on programmes opened the newsletter form.
- Any signed-in member could set the public like counter to any number. The counter was also easy to get wrong when two people liked at once.
- Any signed-in member could read every row in `profiles`, including email addresses. Comment display already uses `public_profiles`, which does not include email.
- New comments were public immediately.
- The homepage and the marketing pages did not share one navigation or one footer.

## What this branch changes

- A static homepage with the real essays, the real programmes, and plain calls to action. No invented visitor counts.
- Shared navigation: Home, Explore, Programs, About, Get involved, Share. Resources and the newsletter stay in the footer.
- `/share/` for named or anonymous stories. Rows are not readable by the public.
- `/get-involved/` for feedback, the writer list, volunteering, and programme interest.
- About page sections for mission, vision, and how the team works, using the people already on the page.
- Admin pages for story decisions and messages. Approving a story does not auto-publish a post.
- Comments can be pending. After the migration, new comments stay hidden until an admin approves them. The author can still see their own pending comment.
- Like totals follow `user_post_likes`. Clients lose permission to write the counter directly.
- `profiles` select is limited to your own row or an admin.
- `robots.txt` and `sitemap.xml`.
- The production build keeps the committed essays when the Supabase export returns a non-JSON page, and CI runs on Node 20 because the admin export uses Next.js 16.

## Still true after this branch

- Two content paths remain: markdown essays at `/blog/…` and the Supabase post editor at `/admin/`. Publishing in admin does not rewrite the static essay HTML.
- Charla appointments stay switched off and redirect home.
- The migration is not applied by this repository’s deploy. Forms show the database error until `supabase/migrations/202612010001_community_intake_and_rls.sql` has been run.
- Programme registration records interest. It does not create a class or a payment.
- Essay pages keep their existing inlined stylesheet. The blog generator only adds the signed-in navigation chip styles, plus the updated navigation labels.
