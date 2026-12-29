/**
 * Shared editorial helpers for Bloomly Studio, the public story reader,
 * and the homepage featured slot. Safe to load in the browser or Node.
 */
(function (root) {
  "use strict";

  var COVERS = [
    { id: "clay", label: "Clay", css: "linear-gradient(145deg, #F6E4DC 0%, #E7F3F1 100%)" },
    { id: "sage", label: "Sage", css: "linear-gradient(145deg, #E7F3F1 0%, #F6EFE6 100%)" },
    { id: "linen", label: "Linen", css: "linear-gradient(160deg, #EFE7D6 0%, #DCEAE6 100%)" },
    { id: "sand", label: "Sand", css: "linear-gradient(145deg, #F8EDE3 0%, #E4EFEA 100%)" },
    { id: "moss", label: "Moss", css: "linear-gradient(145deg, #E8F0E6 0%, #F7E6C8 100%)" },
  ];

  var CATEGORIES = [
    { slug: "reflections", label: "Reflections" },
    { slug: "school-study", label: "School & Study" },
    { slug: "poetry", label: "Poetry" },
    { slug: "guides", label: "Guides" },
    { slug: "opportunities", label: "Opportunities" },
  ];

  var PHOTOS = [
    { id: "window", category: "reflections", label: "Morning window", unsplash: "photo-1505691938895-1758d7feb511", credit: "Quiet morning light" },
    { id: "journal", category: "reflections", label: "Sunlit journal", unsplash: "photo-1455390582262-044cdead277a", credit: "A journal in warm daylight" },
    { id: "desk", category: "school-study", label: "Study desk", unsplash: "photo-1434030216411-0b793f4b4173", credit: "A calm desk" },
    { id: "notes", category: "school-study", label: "Open notes", unsplash: "photo-1488190211105-8b0e65b80b4e", credit: "Notes in the morning" },
    { id: "path", category: "poetry", label: "Quiet path", unsplash: "photo-1441974231531-c6227db76b6e", credit: "A path through the trees" },
    { id: "tea", category: "guides", label: "Warm tea", unsplash: "photo-1544787219-7f47ccb76574", credit: "Tea and a slow hour" },
  ];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function wordCount(text) {
    var match = String(text || "").trim().match(/\S+/g);
    return match ? match.length : 0;
  }

  function readingMinutes(text) {
    return Math.max(1, Math.round(wordCount(text) / 220));
  }

  function slugify(input) {
    return String(input || "")
      .toLowerCase()
      .trim()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function tagsOf(post) {
    return Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];
  }

  function isFeatured(post) {
    if (post && post.featured === true) return true;
    return tagsOf(post).indexOf("featured") !== -1;
  }

  function isAnonymous(post) {
    if (post && post.author_anonymous === true) return true;
    if (tagsOf(post).indexOf("anonymous") !== -1) return true;
    return /^anonymous$/i.test(String((post && post.author) || "").trim());
  }

  function coverId(post) {
    if (post && post.cover_theme && coverById(post.cover_theme)) return post.cover_theme;
    var tags = tagsOf(post);
    for (var i = 0; i < tags.length; i += 1) {
      if (String(tags[i]).indexOf("cover:") === 0) {
        var id = String(tags[i]).slice(6);
        if (coverById(id)) return id;
      }
    }
    return "clay";
  }

  function coverById(id) {
    for (var i = 0; i < COVERS.length; i += 1) {
      if (COVERS[i].id === id) return COVERS[i];
    }
    return null;
  }

  function coverCss(post) {
    var found = coverById(coverId(post));
    return found ? found.css : COVERS[0].css;
  }

  function photoSrc(unsplashId, width) {
    return "https://images.unsplash.com/" + unsplashId + "?auto=format&fit=crop&w=" + width + "&q=70";
  }

  function hashSlug(slug) {
    var total = 0;
    var text = String(slug || "story");
    for (var i = 0; i < text.length; i += 1) {
      total = (total + text.charCodeAt(i) * (i + 1)) % 997;
    }
    return total;
  }

  function fallbackPhoto(post) {
    var category = categoryFor(post).slug;
    var pool = PHOTOS.filter(function (photo) { return photo.category === category; });
    if (!pool.length) pool = PHOTOS;
    return pool[hashSlug(post && post.slug) % pool.length];
  }

  function photoById(id) {
    for (var i = 0; i < PHOTOS.length; i += 1) {
      if (PHOTOS[i].id === id) return PHOTOS[i];
    }
    return null;
  }

  function unsplashSrcset(unsplashId) {
    return [640, 960, 1400].map(function (width) {
      return photoSrc(unsplashId, width) + " " + width + "w";
    }).join(", ");
  }

  function photoRequest(unsplashId, spec) {
    var query = "auto=format&w=" + spec.w + "&q=" + spec.q;
    if (spec.fit) query = "auto=format&fit=crop&w=" + spec.w + "&q=" + spec.q;
    return "https://images.unsplash.com/" + unsplashId + "?" + query;
  }

  function cardSrcset(unsplashId) {
    return [640, 800].map(function (width) {
      return photoRequest(unsplashId, { w: width, q: 75, fit: true }) + " " + width + "w";
    }).join(", ");
  }

  function replaceParam(parts, key, value) {
    var next = [];
    var found = false;
    for (var i = 0; i < parts.length; i += 1) {
      if (parts[i].split("=")[0] === key) {
        if (!found) next.push(key + "=" + value);
        found = true;
      } else if (parts[i]) {
        next.push(parts[i]);
      }
    }
    if (!found) next.push(key + "=" + value);
    return next;
  }

  function rewriteUnsplash(url, spec) {
    var value = String(url || "");
    if (value.indexOf("images.unsplash.com/") === -1) return value;
    var hash = "";
    var hashAt = value.indexOf("#");
    if (hashAt !== -1) {
      hash = value.slice(hashAt);
      value = value.slice(0, hashAt);
    }
    var queryAt = value.indexOf("?");
    var base = queryAt === -1 ? value : value.slice(0, queryAt);
    var query = queryAt === -1 ? "" : value.slice(queryAt + 1);
    var parts = query ? query.split("&").filter(function (part) { return part; }) : [];
    parts = replaceParam(parts, "auto", "format");
    parts = replaceParam(parts, "w", String(spec.w));
    parts = replaceParam(parts, "q", String(spec.q));
    if (spec.fit) parts = replaceParam(parts, "fit", "crop");
    return base + "?" + parts.join("&") + hash;
  }

  function unsplashIdFromUrl(url) {
    var match = String(url || "").match(/images\.unsplash\.com\/(photo-[^?]+)/);
    return match ? match[1] : "";
  }

  function requestMode(widthOrOpts) {
    if (typeof widthOrOpts === "number") return { legacy: true, width: widthOrOpts };
    var opts = widthOrOpts || {};
    if (opts.hero) return { hero: true, w: 1200, q: 80, fit: false };
    if (opts.card) return { card: true, w: 800, q: 75, fit: true };
    return { legacy: true, width: opts.width || 960 };
  }

  function withUnsplashParams(url) {
    var value = String(url || "");
    if (value.indexOf("images.unsplash.com/") === -1) return value;
    var hash = "";
    var hashAt = value.indexOf("#");
    if (hashAt !== -1) {
      hash = value.slice(hashAt);
      value = value.slice(0, hashAt);
    }
    var queryAt = value.indexOf("?");
    var base = queryAt === -1 ? value : value.slice(0, queryAt);
    var query = queryAt === -1 ? "" : value.slice(queryAt + 1);
    var parts = query ? query.split("&").filter(function (part) { return part; }) : [];
    function has(key) {
      for (var i = 0; i < parts.length; i += 1) {
        if (parts[i].split("=")[0] === key) return true;
      }
      return false;
    }
    if (!has("w")) parts.push("w=1200");
    if (!has("q")) parts.push("q=80");
    if (!has("auto")) parts.push("auto=format");
    return base + "?" + parts.join("&") + hash;
  }

  function sizedUrl(url) {
    return withUnsplashParams(url);
  }

  function srcsetFor(url) {
    if (url.indexOf("images.unsplash.com/") === -1) return "";
    var match = url.match(/images\.unsplash\.com\/(photo-[^?]+)/);
    return match ? unsplashSrcset(match[1]) : "";
  }

  function coverLine(post) {
    return String((post && post.cover_image_caption) || "").trim();
  }

  function coverCredit(post) {
    return String((post && post.cover_image_credit) || "").trim();
  }

  function coverMeta(post) {
    var caption = coverLine(post);
    var credit = coverCredit(post);
    if (!caption || !credit) return "";
    return caption + " · " + credit.replace(/\s*·\s*/g, ", ");
  }

  function bareImageUrl(url) {
    return String(url || "").split("?")[0];
  }

  function paintCover(image, post, width) {
    if (!image || !post) return;
    var choice = coverChoice(post, { card: true });
    var current = image.getAttribute("src") || "";
    if (choice.custom && bareImageUrl(current) === bareImageUrl(choice.url)) {
      image.removeAttribute("srcset");
      return;
    }
    var next = versionedCoverUrl(choice.url, current, post.updated_at);
    if (choice.custom && next.indexOf("images.unsplash.com/") !== -1) return;
    image.src = next;
    if (!choice.custom && choice.srcset) image.setAttribute("srcset", choice.srcset);
    else image.removeAttribute("srcset");
  }

  var DISPLAY_COVERS = {
    "not-lonely-just-learning": "/public/covers/not-lonely-just-learning.jpg",
    "circles": "/public/covers/circles.jpg",
    "circles-": "/public/covers/circles.jpg",
    "vive-tu-vida": "/public/covers/vive-tu-vida.jpg",
    "the-beauty-of-imperfection": "/public/covers/the-beauty-of-imperfection.jpg",
    "built-different-and-proud-of-it": "/public/covers/built-different-and-proud-of-it.jpg",
    "when-effort-turned-into-exhaustion": "/public/covers/when-effort-turned-into-exhaustion.jpg",
    "its-okay-to-reflect": "/public/covers/its-okay-to-reflect.jpg",
    "is-it-really-the-phone-or-is-it-something-deeper": "/public/covers/is-it-really-the-phone-or-is-it-something-deeper.jpg",
    "i-dont-know-anymore": "/public/covers/i-dont-know-anymore.jpg",
    "do-you-still-feel-too-attached": "/public/covers/do-you-still-feel-too-attached.jpg",
    "feel-like-giving-up-you-arent-alone": "/public/covers/feel-like-giving-up-you-arent-alone.jpg",
    "new-year-new-me": "/public/covers/new-year-new-me.jpg",
    "deep-waters": "/public/covers/deep-waters.jpg",
  };

  function displayCover(post) {
    var slug = String((post && post.slug) || "").trim().toLowerCase();
    if (DISPLAY_COVERS[slug]) return DISPLAY_COVERS[slug];
    var trimmed = slug.replace(/-+$/, "");
    if (DISPLAY_COVERS[trimmed]) return DISPLAY_COVERS[trimmed];
    return "";
  }

  function coverChoice(post, widthOrOpts) {
    var mode = requestMode(widthOrOpts);
    var custom = String((post && post.cover_image_url) || "").trim();
    var caption = String((post && post.cover_image_caption) || "").trim();
    if (custom) {
      var display = displayCover(post);
      var url = display;
      var srcset = "";
      if (!display) {
        if (mode.card || mode.hero) {
          url = rewriteUnsplash(custom, mode);
          var photoId = mode.card ? unsplashIdFromUrl(custom) : "";
          srcset = photoId ? cardSrcset(photoId) : "";
        } else {
          url = sizedUrl(custom);
          srcset = srcsetFor(custom);
        }
      }
      return {
        url: url,
        srcset: srcset,
        caption: caption,
        custom: true,
      };
    }
    var photo = fallbackPhoto(post || {});
    if (mode.hero) {
      return {
        url: photoRequest(photo.unsplash, mode),
        srcset: "",
        caption: caption,
        custom: false,
        label: photo.label,
      };
    }
    if (mode.card) {
      return {
        url: photoRequest(photo.unsplash, mode),
        srcset: cardSrcset(photo.unsplash),
        caption: caption,
        custom: false,
        label: photo.label,
      };
    }
    return {
      url: photoSrc(photo.unsplash, mode.width || 960),
      srcset: unsplashSrcset(photo.unsplash),
      caption: caption,
      custom: false,
      label: photo.label,
    };
  }

  function coverAlt(post) {
    var title = String((post && post.title) || "").trim();
    if (title) return title;
    var caption = coverLine(post);
    if (caption) return caption;
    return "Story cover";
  }

  function coverImgHtml(post, options) {
    var opts = options || {};
    var mode = opts.hero ? { hero: true } : (opts.card ? { card: true } : (opts.width || 960));
    var choice = coverChoice(post, mode);
    var sizes = opts.sizes || "(max-width: 800px) 100vw, 33vw";
    var loading = opts.eager ? "eager" : "lazy";
    var srcset = choice.srcset ? ' srcset="' + escapeHtml(choice.srcset) + '" sizes="' + sizes + '"' : "";
    var priority = opts.eager ? ' fetchpriority="high"' : "";
    return '<img src="' + escapeHtml(choice.url) + '"' + srcset + ' alt="' + escapeHtml(coverAlt(post)) + '" loading="' + loading + '"' + priority + ' decoding="async" width="' + (opts.w || 1600) + '" height="' + (opts.h || 1000) + '">';
  }

  function categoryFor(post) {
    var slug = String((post && (post.category_slug || post.category)) || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (slug === "school-and-study") slug = "school-study";
    if (slug === "tips") slug = "guides";
    for (var i = 0; i < CATEGORIES.length; i += 1) {
      if (CATEGORIES[i].slug === slug || CATEGORIES[i].label.toLowerCase() === String((post && post.category) || "").trim().toLowerCase()) {
        return CATEGORIES[i];
      }
    }
    return CATEGORIES[0];
  }

  function isOpportunity(post) {
    var slug = String((post && (post.category_slug || post.category)) || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (slug === "opportunities") return true;
    return String((post && post.category) || "").trim().toLowerCase() === "opportunities";
  }

  function authorFor(post) {
    if (isAnonymous(post)) return "Anonymous";
    var name = String((post && post.author) || "").trim();
    return name || "Manuel Muhunami";
  }

  function displayMinutes(post, options) {
    var stored = Number(post && post.read_time_minutes);
    if (stored > 1) return stored;
    var body = options && options.card ? "" : String((post && post.content) || "");
    var text = body + " " + String((post && (post.excerpt || post.summary)) || "");
    return readingMinutes(text);
  }

  function authorHref(name) {
    return "/blog/?author=" + encodeURIComponent(name);
  }

  function storyHref(post) {
    var slug = String((post && post.slug) || "").trim();
    var url = String((post && post.url) || "");
    var blog = url.match(/\/blog\/([^/?#]+)/);
    if (blog && slug && decodeURIComponent(blog[1]).replace(/\/+$/, "").toLowerCase() === slug.toLowerCase()) {
      return url.charAt(url.length - 1) === "/" ? url : url + "/";
    }
    if (!slug) return "/blog/";
    return "/story/" + encodeURIComponent(slug);
  }

  function withTags(existing, options) {
    var opts = options || {};
    var next = tagsOf({ tags: existing }).filter(function (tag) {
      return tag !== "featured" && tag !== "anonymous" && String(tag).indexOf("cover:") !== 0 && String(tag).indexOf("submission:") !== 0;
    });
    if (opts.featured) next.push("featured");
    if (opts.cover) next.push("cover:" + opts.cover);
    if (opts.anonymous) next.push("anonymous");
    if (opts.submissionId) next.push("submission:" + opts.submissionId);
    return next;
  }

  function formatWhen(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-KE", {
      timeZone: "Africa/Nairobi",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function storyDate(post) {
    return formatWhen((post && (post.published_at || post.created_at || post.date)) || "");
  }

  function locationFor(post) {
    return String((post && (post.location || post.author_location)) || "").trim();
  }

  function kickerHtml(post, options) {
    var opts = options || {};
    var category = categoryFor(post);
    var minutes = displayMinutes(post, { card: opts.card !== false });
    var when = storyDate(post);
    var parts = ['<span class="tag-clay">' + escapeHtml(category.label) + "</span>"];
    if (when) parts.push('<span class="story-date">' + escapeHtml(when) + "</span>");
    parts.push('<span class="story-time">' + minutes + " min read</span>");
    return '<p class="story-kicker">' + parts.join('<span class="story-kicker-sep" aria-hidden="true"> · </span>') + "</p>";
  }

  function searchBlob(post) {
    return [
      post && post.title,
      post && (post.excerpt || post.summary),
      authorFor(post || {}),
      categoryFor(post || {}).label,
      post && post.category,
      post && post.content,
    ].map(function (value) { return String(value || ""); }).join(" ").replace(/\s+/g, " ").trim();
  }

  function plainExcerpt(body) {
    var plain = String(body || "")
      .replace(/^#{1,6}\s+(.+)$/gm, "$1. ")
      .replace(/^>\s?/gm, "")
      .replace(/^[-*]\s+/gm, "")
      .replace(/[*_]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (plain.length <= 180) return plain;
    return plain.slice(0, 177).trim() + "…";
  }

  function inlineMarkdown(escaped) {
    return escaped
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*]+)\*(?=$|[\s).,;:!?])/g, "$1<em>$2</em>");
  }

  function safeImageUrl(url) {
    var value = String(url || "").trim();
    if (/^https:\/\//i.test(value)) return value;
    if (value.indexOf("/") === 0 && value.indexOf("//") !== 0) return value;
    return "";
  }

  function imageHtml(raw) {
    var match = String(raw || "").match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (!match) return "";
    var url = withUnsplashParams(safeImageUrl(match[2]));
    if (!url) return "";
    var caption = match[3] || match[1] || "";
    var figure = '<figure class="story-inline-photo"><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(match[1] || "") + '" loading="lazy" decoding="async" width="1600" height="900">';
    if (caption) figure += "<figcaption>" + escapeHtml(caption) + "</figcaption>";
    return figure + "</figure>";
  }

  function storyMatchKeys(post) {
    var slug = String((post && post.slug) || "").trim().toLowerCase();
    var slugs = [];
    if (slug) slugs.push(slug);
    if (slug.length > 1 && slug.charAt(slug.length - 1) === "-") {
      var trimmed = slug.replace(/-+$/, "");
      if (trimmed && slugs.indexOf(trimmed) === -1) slugs.push(trimmed);
    }
    return {
      slugs: slugs,
      id: post && post.id != null && String(post.id) !== "" ? String(post.id) : "",
    };
  }

  function cardClaims(card, keys) {
    if (!card || !keys) return false;
    if (keys.id && card.dbId && String(card.dbId) === keys.id) return true;
    var postId = String(card.postId || "").trim().toLowerCase();
    return !!(postId && keys.slugs.indexOf(postId) !== -1);
  }

  function dedupedStories(posts) {
    var kept = [];
    var seenSlug = {};
    var seenId = {};
    (posts || []).forEach(function (post) {
      if (!post || !post.slug) return;
      var keys = storyMatchKeys(post);
      var clash = keys.slugs.some(function (slug) { return seenSlug[slug]; }) || (keys.id && seenId[keys.id]);
      if (clash) return;
      keys.slugs.forEach(function (slug) { seenSlug[slug] = true; });
      if (keys.id) seenId[keys.id] = true;
      kept.push(post);
    });
    return kept;
  }

  function planStoryGrid(cards, posts, options) {
    var limit = (options && options.limit) || 24;
    var list = dedupedStories(posts);
    var complete = list.length > 0 && list.length < limit;
    var nodes = cards || [];
    var claimedCard = {};
    var claimedSlug = {};
    var claimedId = {};
    var updates = [];
    var inserts = [];

    list.forEach(function (post) {
      var keys = storyMatchKeys(post);
      var cardIndex = -1;
      for (var i = 0; i < nodes.length; i += 1) {
        if (claimedCard[i]) continue;
        if (cardClaims(nodes[i], keys)) {
          cardIndex = i;
          break;
        }
      }
      keys.slugs.forEach(function (slug) { claimedSlug[slug] = true; });
      if (keys.id) claimedId[keys.id] = true;
      if (cardIndex === -1) {
        inserts.push(post);
        return;
      }
      claimedCard[cardIndex] = true;
      updates.push({ index: cardIndex, post: post });
    });

    var remove = [];
    if (complete) {
      nodes.forEach(function (card, index) {
        if (claimedCard[index]) return;
        var postId = String((card && card.postId) || "").trim().toLowerCase();
        var dbId = String((card && card.dbId) || "");
        if ((postId && claimedSlug[postId]) || (dbId && claimedId[dbId])) return;
        remove.push(index);
      });
    }

    return { updates: updates, inserts: inserts, remove: remove };
  }

  function versionedCoverUrl(nextUrl, currentUrl, updatedAt) {
    var next = String(nextUrl || "");
    var bareNext = next.split("?")[0];
    var bareCurrent = String(currentUrl || "").split("?")[0];
    if (!bareNext || bareNext.indexOf("images.unsplash.com/") !== -1) return next;
    if (bareCurrent && bareNext === bareCurrent && updatedAt) {
      return bareNext + "?v=" + encodeURIComponent(updatedAt);
    }
    return next;
  }

  function renderRich(raw) {
    var parts = String(raw || "").split(/(!\[[^\]]*\]\([^)]+\))/g);
    return parts.map(function (part) {
      if (part.charAt(0) === "!" && part.charAt(1) === "[") {
        return imageHtml(part) || inlineMarkdown(escapeHtml(part));
      }
      return inlineMarkdown(escapeHtml(part));
    }).join("");
  }

  function renderMarkdown(src) {
    var blocks = String(src || "").replace(/\r\n/g, "\n").split(/\n{2,}/);
    return blocks
      .map(function (block) {
        var lines = block.split("\n");
        var trimmed = lines.map(function (line) { return line.trim(); }).filter(function (line) { return line.length; });
        if (!trimmed.length) return "";
        if (trimmed.length === 1 && trimmed[0].charAt(0) === "!" && trimmed[0].charAt(1) === "[") {
          return imageHtml(trimmed[0]) || "<p>" + renderRich(trimmed[0]) + "</p>";
        }
        if (trimmed.every(function (line) { return line.indexOf("### ") === 0; })) {
          return trimmed.map(function (line) { return "<h3>" + inlineMarkdown(escapeHtml(line.slice(4))) + "</h3>"; }).join("");
        }
        if (trimmed.every(function (line) { return line.indexOf("## ") === 0; })) {
          return trimmed.map(function (line) { return "<h2>" + inlineMarkdown(escapeHtml(line.slice(3))) + "</h2>"; }).join("");
        }
        if (trimmed.every(function (line) { return line.indexOf("> ") === 0 || line === ">"; })) {
          var quote = trimmed.map(function (line) { return inlineMarkdown(escapeHtml(line.replace(/^>\s?/, ""))); }).join("<br>");
          return "<blockquote><p>" + quote + "</p></blockquote>";
        }
        if (trimmed.every(function (line) { return line.indexOf("- ") === 0; })) {
          return "<ul>" + trimmed.map(function (line) { return "<li>" + renderRich(line.slice(2)) + "</li>"; }).join("") + "</ul>";
        }
        return "<p>" + trimmed.map(function (line) { return renderRich(line); }).join("<br>") + "</p>";
      })
      .join("");
  }

  function heartHtml(slug) {
    return '<button type="button" class="story-heart" data-heart-for="' + slug + '" data-story-like aria-pressed="false" aria-label="Like this story, 0 likes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"/></svg><span data-heart-count>0</span></button>';
  }

  function shareHtml(slug) {
    return '<button type="button" class="story-share" data-story-share="' + slug + '" aria-haspopup="dialog" aria-expanded="false" aria-label="Share this story"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg></button>';
  }

  function cardActionsHtml(slug) {
    return '<div class="story-card-actions">' + heartHtml(slug) + shareHtml(slug) + "</div>";
  }

  function cardHtml(post, options) {
    var opts = options || {};
    var category = categoryFor(post);
    var href = storyHref(post);
    var slug = escapeHtml(post.slug || "");
    var meta = coverMeta(post);
    var metaHtml = meta ? '<p class="story-photo-meta">' + escapeHtml(meta) + "</p>" : "";
    var blurb = String((post && (post.excerpt || post.summary)) || "").trim();
    var excerptHtml = blurb ? '<p class="excerpt blog-card-excerpt">' + escapeHtml(blurb) + "</p>" : "";
    var dbId = post && post.id != null && String(post.id) !== "" ? ' data-db-id="' + escapeHtml(String(post.id)) + '"' : "";
    var search = escapeHtml(searchBlob(post));
    var imageOpts = { card: true, sizes: opts.featured ? "(max-width: 800px) 100vw, 52vw" : "(max-width: 700px) 100vw, (max-width: 1024px) 50vw, 33vw" };
    if (opts.eager) imageOpts.eager = true;
    var featuredClass = opts.featured ? " blog-card--featured" : "";
    return (
      '<article class="blog-card' + featuredClass + '" data-post-id="' + slug + '"' + dbId + ' data-category="' + escapeHtml(category.slug) + '" data-search="' + search + '">' +
        '<a class="story-cover" href="' + escapeHtml(href) + '" tabindex="-1">' + coverImgHtml(post, imageOpts) + "</a>" +
        '<div class="blog-card-content">' +
          kickerHtml(post, { card: true }) +
          "<h3><a href=\"" + escapeHtml(href) + "\">" + escapeHtml(post.title || "Untitled") + "</a></h3>" +
          excerptHtml +
          metaHtml +
          '<div class="story-card-foot">' +
            '<a class="story-author" href="' + escapeHtml(authorHref(authorFor(post))) + '">By ' + escapeHtml(authorFor(post)) + "</a>" +
            cardActionsHtml(slug) +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function featuredHtml(post) {
    if (!post) return "";
    return cardHtml(post, { featured: true, eager: true });
  }

  function articleHtml(post) {
    var name = authorFor(post);
    var blurb = String((post && (post.excerpt || post.summary)) || "").trim();
    var when = storyDate(post);
    var place = locationFor(post);
    var cover = "";
    var custom = String((post && post.cover_image_url) || "").trim();
    if (/^https:\/\//i.test(custom) || (custom.charAt(0) === "/" && custom.charAt(1) !== "/")) cover = custom;
    var meta = coverMeta(post);
    var photo = cover
      ? '<figure class="story-hero-photo"><img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(coverAlt(post)) + '" loading="eager" fetchpriority="high" decoding="async" width="1600" height="900">' +
        (meta ? '<figcaption class="story-photo-meta">' + escapeHtml(meta) + "</figcaption>" : "") +
        "</figure>"
      : "";
    var byline = '<p class="story-byline">By <a class="story-author" href="' + escapeHtml(authorHref(name)) + '">' + escapeHtml(name) + "</a>";
    if (place) byline += '<span class="story-byline-sep" aria-hidden="true"> · </span><span class="story-location">' + escapeHtml(place) + "</span>";
    if (when) byline += '<span class="story-byline-sep" aria-hidden="true"> · </span><time class="story-date" datetime="' + escapeHtml(String(post.published_at || post.created_at || "")) + '">' + escapeHtml(when) + "</time>";
    byline += "</p>";
    return '<header class="story-masthead">' +
      kickerHtml(post, { card: false }) +
      "<h1>" + escapeHtml(post.title || "Untitled") + "</h1>" +
      (blurb ? '<p class="story-reader-excerpt">' + escapeHtml(blurb) + "</p>" : "") +
      byline +
      "</header>" +
      photo +
      '<div class="article-body">' + renderMarkdown(post.content || "") + "</div>";
  }

  var api = {
    COVERS: COVERS,
    CATEGORIES: CATEGORIES,
    escapeHtml: escapeHtml,
    wordCount: wordCount,
    readingMinutes: readingMinutes,
    displayMinutes: displayMinutes,
    slugify: slugify,
    tagsOf: tagsOf,
    isFeatured: isFeatured,
    isAnonymous: isAnonymous,
    coverId: coverId,
    coverCss: coverCss,
    PHOTOS: PHOTOS,
    photoSrc: photoSrc,
    fallbackPhoto: fallbackPhoto,
    photoById: photoById,
    coverLine: coverLine,
    coverCredit: coverCredit,
    coverMeta: coverMeta,
    paintCover: paintCover,
    coverChoice: coverChoice,
    coverAlt: coverAlt,
    coverImgHtml: coverImgHtml,
    storyDate: storyDate,
    locationFor: locationFor,
    kickerHtml: kickerHtml,
    searchBlob: searchBlob,
    featuredHtml: featuredHtml,
    articleHtml: articleHtml,
    cardActionsHtml: cardActionsHtml,
    storyMatchKeys: storyMatchKeys,
    planStoryGrid: planStoryGrid,
    versionedCoverUrl: versionedCoverUrl,
    categoryFor: categoryFor,
    isOpportunity: isOpportunity,
    authorFor: authorFor,
    storyHref: storyHref,
    withTags: withTags,
    formatWhen: formatWhen,
    plainExcerpt: plainExcerpt,
    renderMarkdown: renderMarkdown,
    cardHtml: cardHtml,
  };

  root.BloomlyFormat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
