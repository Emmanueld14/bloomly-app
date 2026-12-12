-- Manuel said the remaining published covers came from Unsplash.
-- Fill only an empty credit so a name typed later in the studio is kept.
-- Post 9 stays Freepik. No rows or columns are dropped.

update public.posts
set cover_image_credit = 'Unsplash'
where id in (2, 4, 7, 8, 10, 11, 12, 13, 14, 15, 16, 23)
  and status = 'published'
  and (cover_image_credit is null or btrim(cover_image_credit) = '');
