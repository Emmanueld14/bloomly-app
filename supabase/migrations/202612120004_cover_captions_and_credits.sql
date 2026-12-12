-- Manuel's exact cover caption and owner for each published story.
-- Replaces the Unsplash and Freepik placeholders. No rows or columns are dropped.

update public.posts as p
set
  cover_image_caption = v.caption,
  cover_image_credit = v.credit
from (
  values
    (23, 'deep-waters', 'Deep ocean water surface', 'Jonas Allert · Unsplash'),
    (4, 'circles-', 'Circular motion / repeating rings', 'Matheo Jbt · Unsplash'),
    (7, 'vive-tu-vida', 'Floral / life-inspired artwork', 'Saffu'),
    (2, 'not-lonely-just-learning', 'Wide scenic landscape', 'Benjamin Davies · Unsplash'),
    (8, 'the-beauty-of-imperfection', 'Sculptural / textured form', 'Mirella Callage · Unsplash'),
    (9, 'built-different-and-proud-of-it', 'Stylized cover artwork', 'Magnific'),
    (10, 'when-effort-turned-into-exhaustion', 'Moody / dramatic scene', 'Pooria Anvari · Unsplash'),
    (11, 'its-okay-to-reflect', 'Calm reflective scene', 'Jose M Reyes · Unsplash'),
    (12, 'is-it-really-the-phone-or-is-it-something-deeper', 'Screen / digital-life scene', 'Kristina Bekher · Unsplash'),
    (13, 'i-dont-know-anymore', 'Atmospheric / quiet mood', 'Tim Mossholder'),
    (14, 'do-you-still-feel-too-attached', 'Human connection scene', 'Ruthson Zimmerman'),
    (15, 'feel-like-giving-up-you-arent-alone', 'Hopeful / grounding scene', 'Surya Kleji · Unsplash'),
    (16, 'new-year-new-me', 'Fresh start scene', 'Joonas Slid · Unsplash')
) as v(id, slug, caption, credit)
where p.id = v.id
  and p.slug = v.slug
  and p.status = 'published';
