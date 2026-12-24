/**
 * Renders one published studio story at /story/:slug
 * ?slug= still opens the same page. Drafts stay hidden.
 */
(function () {
  "use strict";

  var started = false;

  function slugFromLocation() {
    var path = location.pathname.replace(/\/+$/, "");
    var parts = path.split("/").filter(Boolean);
    if (parts[0] === "story" && parts[1] && parts[1] !== "index.html") {
      try {
        return decodeURIComponent(parts[1]);
      } catch (err) {
        return parts[1];
      }
    }
    return new URLSearchParams(location.search).get("slug") || "";
  }

  function preferCleanPath(slug) {
    if (!slug) return;
    var params = new URLSearchParams(location.search);
    if (!params.get("slug")) return;
    var path = location.pathname.replace(/\/+$/, "");
    var parts = path.split("/").filter(Boolean);
    if (parts[0] === "story" && parts[1] && parts[1] !== "index.html") return;
    history.replaceState(null, "", "/story/" + encodeURIComponent(slug) + location.hash);
  }

  function boot() {
    if (started) return;
    var fmt = window.BloomlyFormat;
    var mount = document.getElementById("story-mount");
    if (!fmt || !mount || !window.BloomlyAuth) return;
    var slug = slugFromLocation();
    preferCleanPath(slug);
    if (slug && mount.getAttribute("data-rendered-slug") === slug && mount.querySelector(".article-body")) {
      started = true;
      var painted = document.getElementById("story-post");
      if (painted) painted.setAttribute("data-post-id", slug);
      document.dispatchEvent(new CustomEvent("bloomly:story-ready"));
      bindReadingProgress();
      if (!document.querySelector(".story-next-list")) showNext(fmt, { slug: slug });
      return;
    }
    started = true;
    if (!slug) {
      mount.innerHTML = '<p class="story-reader-missing">Choose a story from <a href="/blog/">Stories</a>.</p>';
      return;
    }
    if ((location.hostname === "127.0.0.1" || location.hostname === "localhost") && slug === "preview") {
      render(fmt, mount, {
        title: "The night before the paper",
        excerpt: "A smaller plan for a loud evening.",
        content: "I sat with the notes until the words stopped meaning anything.\n\n![Notes on the desk](https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?auto=format&fit=crop&w=1200&q=70 \"A smaller pile of notes\")\n\n## What helped\n\nNot a new plan. A smaller one.\n\n> I was allowed to be a student, not a finished person.\n\n- One question\n- A glass of water\n- Leaving the desk once",
        category_slug: "school-study",
        author: "Amina",
        tags: ["cover:linen"],
        cover_image_caption: "Evening at the desk",
        read_time_minutes: 1,
        slug: "preview",
      });
      return;
    }
    window.BloomlyAuth.getClient().then(function (client) {
      function load(flags) {
        var columns = "title, slug, excerpt, summary, content, category, category_slug, author, tags, read_time_minutes, status, published, cover_image_url, published_at, seo_title, meta_description";
        if (flags.caption !== false) columns += ", cover_image_caption";
        if (flags.credit !== false) columns += ", cover_image_credit";
        return client.from("posts").select(columns).eq("slug", slug).maybeSingle().then(function (result) {
          var message = (result.error && result.error.message) || "";
          if (flags.caption !== false && /cover_image_caption/.test(message)) return load({ caption: false, credit: flags.credit });
          if (flags.credit !== false && /cover_image_credit/.test(message)) return load({ caption: flags.caption, credit: false });
          return result;
        });
      }
      return load({ caption: true, credit: true });
    }).then(function (result) {
      if (!result || result.error || !result.data || result.data.status !== "published") {
        mount.innerHTML = '<p class="story-reader-missing">This story is not on the site yet. <a href="/blog/">Read other stories</a>.</p>';
        return;
      }
      render(fmt, mount, result.data);
    }).catch(function () {
      mount.innerHTML = '<p class="story-reader-missing">This story could not be opened. <a href="/blog/">Back to Stories</a>.</p>';
    });
  }

  function setMeta(attr, key, value) {
    if (!value) return;
    var selector = "meta[" + attr + '="' + key + '"]';
    var el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute("content", value);
  }

  function setCanonical(url) {
    var link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = url;
  }

  function shareDescription(post) {
    var custom = String(post.meta_description || "").trim();
    var text = custom || String(post.excerpt || post.summary || "").replace(/\s+/g, " ").trim();
    if (!text) text = "A story on Bloomly.";
    if (custom) return text;
    if (text.length <= 160) return text;
    var cut = text.slice(0, 157);
    var space = cut.lastIndexOf(" ");
    return (space > 80 ? cut.slice(0, space) : cut).replace(/[.,;:]+$/, "") + "…";
  }

  function applyJsonLd(post, description, image, pageUrl) {
    var headline = String(post.seo_title || "").trim() || post.title || "Story";
    var data = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: headline,
      description: description,
      image: image,
      mainEntityOfPage: pageUrl,
    };
    var authorName = window.BloomlyFormat && window.BloomlyFormat.authorFor
      ? window.BloomlyFormat.authorFor(post)
      : String(post.author || "").trim();
    if (authorName && authorName !== "Anonymous") {
      data.author = { "@type": "Person", name: authorName };
    }
    if (post.published_at) data.datePublished = post.published_at;
    var script = document.getElementById("bloomly-article-jsonld");
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = "bloomly-article-jsonld";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(data);
  }

  function applyShareMeta(post) {
    var seo = String(post.seo_title || "").trim();
    var title = seo || (post.title || "Story") + " · Bloomly";
    var description = shareDescription(post);
    var image = String(post.cover_image_url || "").trim();
    if (!/^https?:\/\//i.test(image)) image = "https://bloomly.co.ke/og-image.png";
    var url = "https://bloomly.co.ke/story/" + encodeURIComponent(post.slug || "");
    document.title = title;
    setCanonical(url);
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", "article");
    setMeta("property", "og:url", url);
    setMeta("property", "og:image", image);
    setMeta("property", "og:image:alt", post.title || "Bloomly");
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);
    applyJsonLd(post, description, image, url);
  }

  function bindReadingProgress() {
    var bar = document.querySelector("[data-reading-progress]");
    var article = document.querySelector(".story-reader .article-body") || document.getElementById("story-mount");
    if (!bar || !article || bar.dataset.bloomlyProgress === "true") return;
    bar.dataset.bloomlyProgress = "true";
    var track = bar.closest(".reading-progress") || bar;
    var metrics = { nav: 0, start: 0, scrollable: 1 };

    function headerOffset() {
      var nav = document.getElementById("navbar");
      if (!nav) return 0;
      var box = nav.getBoundingClientRect();
      var position = getComputedStyle(nav).position;
      if (position === "fixed" || position === "sticky") return Math.max(0, box.top + box.height);
      return Math.max(0, box.bottom);
    }

    function measure() {
      var navH = headerOffset();
      document.documentElement.style.setProperty("--bloomly-nav-offset", navH + "px");
      track.style.top = navH + "px";
      metrics.nav = navH;
      metrics.start = article.getBoundingClientRect().top + window.scrollY;
      metrics.scrollable = Math.max(1, article.offsetHeight - (window.innerHeight - navH));
    }

    function paint() {
      var scrolled = window.scrollY + metrics.nav - metrics.start;
      var progress = Math.min(1, Math.max(0, scrolled / metrics.scrollable));
      bar.style.transform = "scaleX(" + progress + ")";
    }

    var ticking = false;
    var needsMeasure = false;
    function schedule(measureToo) {
      if (measureToo) needsMeasure = true;
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        if (needsMeasure) {
          needsMeasure = false;
          measure();
        }
        paint();
      });
    }

    measure();
    paint();
    window.addEventListener("scroll", function () {
      schedule(false);
    }, { passive: true });
    window.addEventListener("resize", function () {
      schedule(true);
    });
  }

  function storyCoverUrl(post) {
    var value = String((post && post.cover_image_url) || "").trim();
    if (/^https:\/\//i.test(value)) return value;
    if (value.indexOf("/") === 0 && value.indexOf("//") !== 0) return value;
    return "";
  }

  function followingStories(posts, slug, count) {
    var limit = count || 3;
    var list = (posts || []).filter(function (item) {
      if (!(item && item.slug && item.status === "published" && item.published !== false)) return false;
      var fmt = window.BloomlyFormat;
      if (fmt && typeof fmt.isOpportunity === "function" && fmt.isOpportunity(item)) return false;
      return true;
    });
    if (list.length < 2) return [];
    var index = -1;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].slug === slug) {
        index = i;
        break;
      }
    }
    var out = [];
    for (var step = 1; step < list.length && out.length < limit; step += 1) {
      var item = list[(index === -1 ? step - 1 : index + step) % list.length];
      if (!item || item.slug === slug) continue;
      var seen = false;
      for (var s = 0; s < out.length; s += 1) {
        if (out[s].slug === item.slug) seen = true;
      }
      if (!seen) out.push(item);
    }
    return out;
  }

  function nextStoriesHtml(fmt, posts) {
    if (!posts.length) return "";
    var items = posts.map(function (post) {
      var href = "/story/" + encodeURIComponent(post.slug || "");
      var cover = storyCoverUrl(post);
      var category = fmt.categoryFor(post);
      var minutes = fmt.displayMinutes ? fmt.displayMinutes(post, { card: true }) : 1;
      var thumb = cover
        ? '<img src="' + fmt.escapeHtml(cover) + '" alt="" width="96" height="64" loading="lazy" decoding="async">'
        : "";
      return '<li><a class="story-next-link" href="' + fmt.escapeHtml(href) + '">' +
        thumb +
        '<span class="story-next-copy"><span class="tag-clay">' + fmt.escapeHtml(category.label) + "</span>" +
        '<span class="story-next-title">' + fmt.escapeHtml(post.title || "Untitled") + "</span>" +
        '<span class="story-next-meta">' + minutes + " min read</span></span></a></li>";
    }).join("");
    var heading = posts.length > 1 ? "Next stories" : "Next story";
    return '<div class="container"><h2>' + heading + '</h2><ul class="story-next-list">' + items + "</ul></div>";
  }

  function showNext(fmt, post) {
    var mount = document.getElementById("story-next");
    if (!mount || !window.BloomlyAuth) return;
    function columns(flags) {
      var list = "id, title, slug, excerpt, summary, category, category_slug, tags, author, read_time_minutes, url, status, published, published_at, created_at, updated_at, cover_image_url";
      if (!flags || flags.featured !== false) list += ", featured";
      if (!flags || flags.caption !== false) list += ", cover_image_caption";
      if (!flags || flags.credit !== false) list += ", cover_image_credit";
      return list;
    }
    function run(client, flags) {
      return client.from("posts").select(columns(flags)).eq("status", "published").order("published_at", { ascending: false }).limit(50).then(function (result) {
        var message = (result.error && result.error.message) || "";
        if (flags.featured !== false && /featured/.test(message) && /column|schema cache/i.test(message)) {
          return run(client, { featured: false, caption: flags.caption, credit: flags.credit });
        }
        if (flags.caption !== false && /cover_image_caption/.test(message)) {
          return run(client, { featured: flags.featured, caption: false, credit: flags.credit });
        }
        if (flags.credit !== false && /cover_image_credit/.test(message)) {
          return run(client, { featured: flags.featured, caption: flags.caption, credit: false });
        }
        return result;
      });
    }
    window.BloomlyAuth.getClient().then(function (client) {
      return run(client, { featured: true, caption: true, credit: true });
    }).then(function (result) {
      if (!result || result.error || !result.data) return;
      if (mount.querySelector(".story-next-list")) return;
      var next = followingStories(result.data, post.slug, 3);
      if (!next.length) return;
      mount.hidden = false;
      mount.innerHTML = nextStoriesHtml(fmt, next);
    }).catch(function () {});
  }

  function render(fmt, mount, post) {
    var minutes = fmt.displayMinutes ? fmt.displayMinutes(post) : fmt.readingMinutes((post.content || "") + " " + (post.excerpt || ""));
    var category = fmt.categoryFor(post);
    applyShareMeta(post);
    var article = document.getElementById("story-post");
    if (article) article.setAttribute("data-post-id", post.slug || "");
    var meta = fmt.coverMeta ? fmt.coverMeta(post) : "";
    var blurb = String(post.excerpt || post.summary || "").trim();
    var authorName = fmt.authorFor(post);
    var cover = storyCoverUrl(post);
    var photo = cover
      ? '<figure class="story-hero-photo"><img src="' + fmt.escapeHtml(cover) + '" alt="" loading="eager" fetchpriority="high" decoding="async" width="1600" height="900">' +
        (meta ? '<figcaption class="story-photo-meta">' + fmt.escapeHtml(meta) + "</figcaption>" : "") +
        "</figure>"
      : "";
    mount.setAttribute("data-rendered-slug", post.slug || "");
    mount.innerHTML =
      "<h1>" + fmt.escapeHtml(post.title || "Untitled") + "</h1>" +
      '<p class="story-reader-meta"><span class="tag-clay">' + fmt.escapeHtml(category.label) + "</span><span>" + minutes + " min read</span><a class=\"story-author\" href=\"/blog/?author=" + encodeURIComponent(authorName) + "\">" + fmt.escapeHtml(authorName) + "</a></p>" +
      photo +
      (blurb ? "<p class=\"story-reader-excerpt\">" + fmt.escapeHtml(blurb) + "</p>" : "") +
      '<div class="article-body">' + fmt.renderMarkdown(post.content || "") + "</div>";
    document.dispatchEvent(new CustomEvent("bloomly:story-ready"));
    bindReadingProgress();
    if (!(fmt.isOpportunity && fmt.isOpportunity(post))) showNext(fmt, post);
  }

  document.addEventListener("bloomly:auth", boot);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
