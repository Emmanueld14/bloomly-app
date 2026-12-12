-- Optional owner of a cover illustration. Empty when the owner is unknown.
-- cover_image_caption remains the photo description. No existing column is dropped.

alter table public.posts
  add column if not exists cover_image_credit text;

notify pgrst, 'reload schema';
