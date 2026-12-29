/**
 * Pulls the homepage hero and any new studio stories from published posts.
 * The featured tag (or featured column) chooses the large homepage card.
 * Stories already painted in the static grid are updated in place.
 * A story that is not in that grid is saved so the next view can paint it
 * before the cards are shown, and it is never inserted a second time.
 * The homepage hero stays hidden until the featured story's cover is the
 * image in the card, so a previous cover is never shown and then swapped.
 */
(function () {
  "use strict";

  var started = false;
  var liveClient = null;
  var heroSettled = false;
  var heroClosed = false;
  var GRID_LIMIT = 24;

  function settleHero() {
    if (heroSettled) return;
    heroSettled = true;
    document.documentElement.classList.remove("bloomly-hero-pending");
  }

  function imageReady(image) {
    if (image.complete && image.naturalWidth > 0) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = function () { resolve(); };
      image.addEventListener("load", done, { once: true });
      image.addEventListener("error", done, { once: true });
      window.setTimeout(done, 5000);
    });
  }

  function coversReady(root) {
    if (!root) return Promise.resolve();
    var images = root.querySelectorAll(".story-cover img");
    var jobs = [];
    for (var i = 0; i < images.length; i += 1) jobs.push(imageReady(images[i]));
    return Promise.all(jobs);
  }

  function format() {
    return window.BloomlyFormat;
  }

  function boot() {
    if (started || !window.BloomlyAuth || !format()) return;
    var homeCards = document.querySelectorAll(".home-feature-grid .story-card");
    var grid = document.getElementById("blogGrid");
    if (!homeCards.length && !grid) return;
    started = true;
    window.BloomlyAuth.getClient().then(function (client) {
      liveClient = client;
      if (homeCards.length) fillHome(client, homeCards);
      if (grid) fillGrid(client, grid);
    }).catch(function () {
      started = false;
    });
  }

  function selectPosts(flags) {
    var columns = "id, title, slug, excerpt, summary, content, category, category_slug, tags, author, read_time_minutes, url, status, published, published_at, created_at, updated_at, cover_image_url";
    if (!flags || flags.featured !== false) columns += ", featured";
    if (!flags || flags.caption !== false) columns += ", cover_image_caption";
    if (!flags || flags.credit !== false) columns += ", cover_image_credit";
    return columns;
  }

  function queryPosts(client, build) {
    function run(flags) {
      return build(client.from("posts").select(selectPosts(flags))).then(function (result) {
        var message = (result.error && result.error.message) || "";
        if (flags.featured !== false && /featured/.test(message) && /column|schema cache/i.test(message)) {
          return run({ featured: false, caption: flags.caption, credit: flags.credit });
        }
        if (flags.caption !== false && /cover_image_caption/.test(message)) {
          return run({ featured: flags.featured, caption: false, credit: flags.credit });
        }
        if (flags.credit !== false && /cover_image_credit/.test(message)) {
          return run({ featured: flags.featured, caption: flags.caption, credit: false });
        }
        return result;
      });
    }
    return run({ featured: true, caption: true, credit: true });
  }

  function cardSlug(card) {
    var heart = card.querySelector("[data-heart-for]");
    var fromHeart = heart && heart.getAttribute("data-heart-for");
    if (fromHeart) return fromHeart;
    var link = card.querySelector("a.story-cover, h3 a");
    var href = link ? link.getAttribute("href") || "" : "";
    var blog = href.match(/\/blog\/([^/?#]+)/);
    if (blog) return decodeURIComponent(blog[1]);
    var pathStory = href.match(/\/story\/([^/?#]+)/);
    if (pathStory && pathStory[1] !== "index.html") return decodeURIComponent(pathStory[1]);
    var story = href.match(/[?&]slug=([^&]+)/);
    if (story) return decodeURIComponent(story[1]);
    return card.getAttribute("data-post-id") || "";
  }

  function markUsed(used, post) {
    var keys = format().storyMatchKeys(post);
    keys.slugs.forEach(function (slug) { used[slug] = true; });
    if (keys.id) used["id:" + keys.id] = true;
  }

  function alreadyUsed(used, post) {
    var keys = format().storyMatchKeys(post);
    if (keys.id && used["id:" + keys.id]) return true;
    return keys.slugs.some(function (slug) { return used[slug]; });
  }

  function livePost(post) {
    if (!(post && post.slug && post.published !== false)) return false;
    var fmt = format();
    if (fmt && typeof fmt.isOpportunity === "function" && fmt.isOpportunity(post)) return false;
    return true;
  }

  function fillHero(nodeList, posts) {
    var fmt = format();
    var featured = [];
    var rest = [];
    for (var i = 0; i < posts.length; i += 1) {
      if (!livePost(posts[i])) continue;
      if (fmt.isFeatured(posts[i])) featured.push(posts[i]);
      else rest.push(posts[i]);
    }
    var used = {};
    var slot = 0;
    var featuredSlots = Math.min(featured.length, nodeList.length, 3);
    for (var f = 0; f < featured.length && slot < featuredSlots; f += 1) {
      if (alreadyUsed(used, featured[f])) continue;
      applyPostToCard(nodeList[slot], featured[f], slot === 0 ? 1400 : 960);
      markUsed(used, featured[f]);
      slot += 1;
    }
    for (var s = slot; s < nodeList.length && s < 3; s += 1) {
      var slug = String(cardSlug(nodeList[s]) || "").toLowerCase();
      var match = null;
      for (var p = 0; p < posts.length; p += 1) {
        if (!livePost(posts[p])) continue;
        var keys = fmt.storyMatchKeys(posts[p]);
        if (slug && keys.slugs.indexOf(slug) !== -1) {
          match = posts[p];
          break;
        }
      }
      if (match && !alreadyUsed(used, match)) {
        applyPostToCard(nodeList[s], match, 960);
        markUsed(used, match);
        continue;
      }
      var fallback = null;
      var pool = featured.length ? rest : [];
      for (var r = 0; r < pool.length; r += 1) {
        if (alreadyUsed(used, pool[r])) continue;
        fallback = pool[r];
        break;
      }
      if (fallback) {
        applyPostToCard(nodeList[s], fallback, 960);
        markUsed(used, fallback);
      }
    }
  }

  function fillHome(client, nodeList) {
    var grid = document.querySelector(".home-feature-grid");
    queryPosts(client, function (query) {
      return query.eq("status", "published").order("published_at", { ascending: false }).limit(GRID_LIMIT);
    })
      .then(function (result) {
        if (heroClosed) return;
        if (!result || result.error || !result.data) {
          settleHero();
          return;
        }
        if (grid && document.documentElement.classList.contains("bloomly-hero-pending")) {
          var stale = grid.querySelectorAll(".story-cover img");
          for (var cleared = 0; cleared < stale.length; cleared += 1) {
            stale[cleared].removeAttribute("src");
            stale[cleared].removeAttribute("srcset");
          }
        }
        fillHero(nodeList, result.data);
        var images = document.querySelectorAll(".home-feature-grid .story-cover img");
        for (var n = 0; n < images.length; n += 1) {
          if (n === 0) {
            images[n].loading = "eager";
            images[n].setAttribute("fetchpriority", "high");
          } else {
            images[n].loading = "lazy";
            images[n].removeAttribute("fetchpriority");
          }
        }
        if (grid) {
          try { localStorage.setItem("bloomly:home-hero", grid.innerHTML); } catch (err) {}
        }
        return coversReady(grid);
      })
      .then(function () {
        if (!heroClosed) settleHero();
      })
      .catch(function () { settleHero(); });
  }

  function applyCoverImage(image, post, width) {
    format().paintCover(image, post, width || 960);
  }

  function currentHref(post) {
    return format().storyHref(post);
  }

  function syncFigcaption(card, className, text) {
    var existing = card.querySelector("." + className);
    if (!text) {
      if (existing) existing.textContent = "";
      else if (className === "story-photo-meta" && card.classList.contains("blog-card")) {
        existing = document.createElement("p");
        existing.className = className;
        var emptyContent = card.querySelector(".blog-card-content, .story-card-body");
        var emptyFoot = emptyContent && emptyContent.querySelector(".story-card-foot");
        if (emptyContent && emptyFoot) emptyContent.insertBefore(existing, emptyFoot);
        else if (emptyContent) emptyContent.appendChild(existing);
      }
      return;
    }
    if (!existing) {
      existing = document.createElement(card.classList.contains("blog-card") ? "p" : "figcaption");
      existing.className = className;
      var content = card.querySelector(".blog-card-content, .story-card-body");
      var foot = content && content.querySelector(".story-card-foot");
      if (content && foot) content.insertBefore(existing, foot);
      else if (content) card.insertBefore(existing, content);
      else card.appendChild(existing);
    }
    existing.textContent = text;
  }

  function syncCardCaption(card, post) {
    var fmt = format();
    var text = fmt.coverMeta ? fmt.coverMeta(post) : "";
    syncFigcaption(card, "story-photo-meta", text);
    syncFigcaption(card, "story-photo-caption", "");
    syncFigcaption(card, "story-photo-credit", "");
  }

  function applyPostToCard(card, post, width) {
    if (!card || !post) return;
    var fmt = format();
    if (post.id != null) card.setAttribute("data-db-id", String(post.id));
    if (post.slug) card.setAttribute("data-post-id", post.slug);
    var href = currentHref(post);
    var links = card.querySelectorAll("a.story-cover, h3 a");
    for (var i = 0; i < links.length; i += 1) links[i].setAttribute("href", href);
    var image = card.querySelector(".story-cover img");
    if (image) applyCoverImage(image, post, width || 960);
    var heart = card.querySelector("[data-heart-for]");
    if (heart && post.slug) heart.setAttribute("data-heart-for", post.slug);
    var share = card.querySelector("[data-story-share]");
    if (share && post.slug) share.setAttribute("data-story-share", post.slug);
    var category = fmt.categoryFor(post);
    if (category && category.slug) card.setAttribute("data-category", category.slug);
    var tag = card.querySelector(".tag-clay");
    if (tag && category) tag.textContent = category.label;
    if (fmt.kickerHtml) {
      var nextKicker = fmt.kickerHtml(post, { card: card.classList.contains("blog-card") });
      var currentKicker = card.querySelector(".story-kicker, .story-card-top");
      if (nextKicker && currentKicker) {
        currentKicker.outerHTML = nextKicker;
      } else if (nextKicker && !currentKicker) {
        var content = card.querySelector(".blog-card-content, .story-card-body");
        if (content) content.insertAdjacentHTML("afterbegin", nextKicker);
      }
    }
    if (fmt.searchBlob) card.setAttribute("data-search", fmt.searchBlob(post));
    var title = card.querySelector("h3 a");
    if (title) title.textContent = post.title || "Untitled";
    var blurb = String(post.excerpt || post.summary || "").trim();
    var excerpt = card.querySelector("p.excerpt");
    if (excerpt) {
      excerpt.textContent = blurb;
    } else {
      var body = card.querySelector(".story-card-body, .blog-card-content");
      var foot = card.querySelector(".story-card-foot");
      var paragraph = document.createElement("p");
      paragraph.className = card.classList.contains("blog-card") ? "excerpt blog-card-excerpt" : "excerpt";
      paragraph.textContent = blurb;
      if (body && foot && foot.parentNode === body) body.insertBefore(paragraph, foot);
      else if (body) body.appendChild(paragraph);
    }
    var author = card.querySelector(".story-author");
    if (author) {
      var name = fmt.authorFor(post);
      if (author.tagName !== "A") {
        var link = document.createElement("a");
        link.className = "story-author";
        author.replaceWith(link);
        author = link;
      }
      author.textContent = card.classList.contains("blog-card") ? "By " + name : name;
      author.href = "/blog/?author=" + encodeURIComponent(name);
    }
    syncCardCaption(card, post);
    if (image && fmt.coverAlt) image.alt = fmt.coverAlt(post);
    card.style.display = "";
  }

  function markCoverLoading(grid) {
    var images = grid.querySelectorAll(".blog-card .story-cover img");
    if (!images.length) return;
    images[0].loading = "eager";
    images[0].setAttribute("fetchpriority", "high");
  }

  function paintFeatured(posts) {
    var mount = document.getElementById("storiesFeatured");
    if (!mount) return;
    var fmt = format();
    var list = (posts || []).filter(livePost);
    var featured = null;
    for (var i = 0; i < list.length; i += 1) {
      if (fmt.isFeatured(list[i])) {
        featured = list[i];
        break;
      }
    }
    if (!featured) featured = list[0] || null;
    if (!featured) {
      mount.hidden = true;
      mount.innerHTML = "";
      mount.removeAttribute("data-featured-slug");
      return;
    }
    mount.hidden = false;
    mount.setAttribute("data-featured-slug", featured.slug || "");
    mount.innerHTML = fmt.featuredHtml ? fmt.featuredHtml(featured) : fmt.cardHtml(featured, { featured: true, eager: true });
  }

  function fillGrid(client, grid) {
    queryPosts(client, function (query) {
      return query.eq("status", "published").order("published_at", { ascending: false }).limit(GRID_LIMIT);
    })
      .then(function (result) {
        if (!result || result.error) return;
        var posts = (result.data || []).filter(function (post) { return livePost(post); });
        var fmt = format();
        var nodes = grid.querySelectorAll(".blog-card");
        var cards = [];
        for (var i = 0; i < nodes.length; i += 1) {
          cards.push({
            postId: nodes[i].getAttribute("data-post-id") || cardSlug(nodes[i]),
            dbId: nodes[i].getAttribute("data-db-id") || "",
          });
        }
        var plan = fmt.planStoryGrid(cards, posts, { limit: GRID_LIMIT });
        plan.updates.forEach(function (update) {
          applyPostToCard(nodes[update.index], update.post);
        });
        var removed = 0;
        plan.remove.slice().sort(function (a, b) { return b - a; }).forEach(function (index) {
          if (nodes[index]) {
            nodes[index].remove();
            removed += 1;
          }
        });
        function domClaims(post) {
          var keys = fmt.storyMatchKeys(post);
          var current = grid.querySelectorAll(".blog-card");
          for (var n = 0; n < current.length; n += 1) {
            var postId = String(current[n].getAttribute("data-post-id") || cardSlug(current[n]) || "").trim().toLowerCase();
            var dbId = current[n].getAttribute("data-db-id") || "";
            if (keys.id && dbId && dbId === keys.id) return true;
            if (postId && keys.slugs.indexOf(postId) !== -1) return true;
          }
          return false;
        }
        var queued = {};
        var fresh = [];
        plan.inserts.forEach(function (post) {
          if (!post || !post.slug || domClaims(post)) return;
          var keys = fmt.storyMatchKeys(post);
          if (keys.slugs.some(function (slug) { return queued[slug]; })) return;
          if (keys.id && queued["id:" + keys.id]) return;
          keys.slugs.forEach(function (slug) { queued[slug] = true; });
          if (keys.id) queued["id:" + keys.id] = true;
          fresh.push(post);
        });
        if (fresh.length) {
          var html = fresh.map(function (post, index) {
            return fmt.cardHtml(post, { eager: index === 0 });
          }).join("");
          grid.insertAdjacentHTML("afterbegin", html);
        }
        markCoverLoading(grid);
        rememberGridPrefix(grid, posts);
        paintFeatured(posts);
        document.documentElement.classList.remove("bloomly-stories-pending");
        document.dispatchEvent(new CustomEvent("bloomly:stories-updated"));
        fillHearts(client, posts.map(function (post) { return post.slug; }).filter(Boolean));
      })
      .catch(function () {
        document.documentElement.classList.remove("bloomly-stories-pending");
      });
  }

  function rememberGridPrefix(grid, posts) {
    var fmt = format();
    if (!grid || !fmt) return;
    var known = {};
    String(grid.getAttribute("data-static-ids") || "").split(",").forEach(function (id) {
      var slug = id.trim().toLowerCase();
      if (slug) known[slug] = true;
    });
    var prefix = [];
    var seen = {};
    (posts || []).forEach(function (post) {
      if (!livePost(post)) return;
      var keys = fmt.storyMatchKeys(post);
      if (keys.slugs.some(function (slug) { return known[slug] || seen[slug]; })) return;
      if (keys.id && seen["id:" + keys.id]) return;
      keys.slugs.forEach(function (slug) { seen[slug] = true; });
      if (keys.id) seen["id:" + keys.id] = true;
      prefix.push({
        slug: String(post.slug),
        html: fmt.cardHtml(post, { eager: prefix.length === 0 }),
      });
    });
    try {
      localStorage.setItem("bloomly:grid-prefix", JSON.stringify(prefix));
    } catch (err) {}
  }

  function fillHearts(client, slugs) {
    var ids = (slugs || []).filter(Boolean);
    if (!ids.length) return;
    client
      .from("likes")
      .select("post_id, count")
      .in("post_id", ids)
      .then(function (result) {
        (result.data || []).forEach(function (row) {
          document.querySelectorAll('[data-heart-for="' + row.post_id + '"]').forEach(function (node) {
            var el = node.querySelector("[data-heart-count]");
            var count = row.count || 0;
            if (el) el.textContent = String(count);
            if (node.hasAttribute("data-story-like")) {
              var liked = node.getAttribute("aria-pressed") === "true";
              node.setAttribute("aria-label", (liked ? "Unlike this story, " : "Like this story, ") + count + (count === 1 ? " like" : " likes"));
            }
          });
        });
      })
      .catch(function () {});
  }

  document.addEventListener("bloomly:auth", boot);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  var tries = 0;
  var timer = window.setInterval(function () {
    tries += 1;
    boot();
    if (liveClient || tries > 80) window.clearInterval(timer);
  }, 50);
  window.setTimeout(function () {
    if (heroSettled) return;
    heroClosed = true;
    settleHero();
  }, 15000);

  window.addEventListener("storage", function (event) {
    if (event.key !== "bloomly:stories-revision" || !liveClient) return;
    var grid = document.getElementById("blogGrid");
    if (grid) fillGrid(liveClient, grid);
    var homeCards = document.querySelectorAll(".home-feature-grid .story-card");
    if (homeCards.length) fillHome(liveClient, homeCards);
  });
})();
