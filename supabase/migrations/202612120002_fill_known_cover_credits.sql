-- Owner names that were identified from the cover file itself.
-- Rows with no traceable source are left empty. No rows or columns are dropped.

update public.posts
set cover_image_credit = 'Freepik'
where id = 9
  and slug = 'built-different-and-proud-of-it'
  and cover_image_url = 'https://xmhyjttyarskimsxcfhl.supabase.co/storage/v1/object/public/blog-images/covers/1797061285849-zc8m1d.jpg'
  and cover_image_credit is null;
