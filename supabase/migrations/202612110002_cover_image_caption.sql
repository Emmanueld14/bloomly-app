-- Editorial cover photos. cover_image_url already exists on posts;
-- this keeps both columns present and adds an optional caption.
-- Admins upload JPG, PNG, and WebP into the existing public blog-images bucket.

alter table public.posts
  add column if not exists cover_image_url text,
  add column if not exists cover_image_caption text;

notify pgrst, 'reload schema';
