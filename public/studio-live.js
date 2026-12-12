/**
 * Pulls the homepage hero and any new studio stories from published posts.
 * The featured tag (or featured column) chooses the large homepage card.
 * Static essays stay in place when nothing is featured.
 */
(function () {
  "use strict";

  var started = false;
  var liveClient = null;
  var GRID_LIMIT = 24;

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
      /* The static page stays as designed when the studio feed is unreachable. */
    });
  }

  function selectPosts(flags) {
    var columns = "id, title, slug, excerpt, summary, content, category, category_slug, author, tags, read_time_minutes, url, status, published, cover_image_url, updated_at";
    if (!flags || flags.caption !== false) columns += ", cover_image_caption";
    if (!flags || flags.credit !== false) columns += ", cover_image_credit";
    return columns;
  }

  function queryPosts(client, build) {
    function run(flags) {
      return build(client.from("posts").select(selectPosts(flags))).then(function (result) {
        var message = (result.error && result.error.message) || "";
        if (flags.caption !== false && /cover_image_caption/.test(message)) {
          return run({ caption: false, credit: flags.credit });
        }
        if (flags.credit !== false && /cover_image_credit/.test(message)) {
          return run({ caption: flags.caption, credit: false });
        }
        return result;
      });
    }
    return run({ caption: true, credit: true });
  }

  function cardSlug(card) {
    var heart = card.querySelector("[data-heart-for]");
    var fromHeart = heart && heart.getAttribute("data-heart-for");
    if (fromHeart) return fromHeart;
    var link = card.querySelector("a.story-cover, h3 a");
    var href = link ? link.getAttribute("href") || "" : "";
    var blog = href.match(/\/blog\/([^/?#]+)/);
    if (blog) return decodeURIComponent(blog[1]);
    var story = href.match(/[?&]slug=([^&]+)/);
    if (story) return decodeURIComponent(story[1]);
    return card.getAttribute("data-post-id") || "";
  }

  function fillHome(client, nodeList) {
    queryPosts(client, function (query) {
      return query.eq("status", "published").order("published_at", { ascending: false }).limit(GRID_LIMIT);
    })
      .then(function (result) {
        if (!result || result.error || !result.data) return;
        var posts = result.data;
        var fmt = format();
        var cards = [];
        for (var i = 0; i < nodeList.length; i += 1) {
          cards.push({ postId: cardSlug(nodeList[i]), dbId: nodeList[i].getAttribute("data-db-id") || "" });
        }
        var plan = fmt.planStoryGrid(cards, posts, { limit: GRID_LIMIT });
        plan.updates.forEach(function (update) {
          applyPostToCard(nodeList[update.index], update.post, 1400);
        });
        var featured = null;
        for (var p = 0; p < posts.length; p += 1) {
          if (fmt.isFeatured(posts[p])) {
            featured = posts[p];
            break;
          }
        }
        if (featured && nodeList[0]) {
          var keys = fmt.storyMatchKeys(featured);
          var leadSlug = String(cardSlug(nodeList[0]) || "").toLowerCase();
          if (keys.slugs.indexOf(leadSlug) === -1) {
            applyPostToCard(nodeList[0], featured, 1400);
            var leadHref = canonicalCardHref(nodeList[0], featured);
            for (var s = 1; s < nodeList.length; s += 1) {
              var side = nodeList[s].querySelector("h3 a");
              if (side && side.getAttribute("href") === leadHref) nodeList[s].style.display = "none";
            }
          }
        }
        var images = document.querySelectorAll(".home-feature-grid .story-cover img");
        for (var n = 0; n < images.length; n += 1) {
          if (n < 3) {
            images[n].loading = "eager";
            if (n === 0) images[n].setAttribute("fetchpriority", "high");
          }
        }
      })
      .catch(function () {});
  }

  function applyCoverImage(image, post, width) {
    format().paintCover(image, post, width || 960);
  }

  function canonicalCardHref(card, post) {
    var links = card.querySelectorAll("a");
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href.indexOf("/blog/") === 0) return href;
    }
    return format().storyHref(post);
  }

  function syncFigcaption(card, className, text) {
    var existing = null;
    for (var i = 0; i < card.children.length; i += 1) {
      var child = card.children[i];
      if (child.tagName === "FIGCAPTION" && child.classList.contains(className)) {
        existing = child;
        break;
      }
    }
    if (!text) {
      if (existing) existing.remove();
      return;
    }
    if (!existing) {
      existing = document.createElement("figcaption");
      existing.className = className;
      var content = card.querySelector(".blog-card-content, .story-card-body");
      if (content) card.insertBefore(existing, content);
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
    if (post.id != null) card.setAttribute("data-db-id", String(post.id));
    var href = canonicalCardHref(card, post);
    var links = card.querySelectorAll("a.story-cover, h3 a");
    for (var i = 0; i < links.length; i += 1) links[i].setAttribute("href", href);
    var image = card.querySelector(".story-cover img");
    if (image) applyCoverImage(image, post, width || 960);
    var heart = card.querySelector("[data-heart-for]");
    if (heart && post.slug) heart.setAttribute("data-heart-for", post.slug);
    syncCardCaption(card, post);
  }

  function markCoverLoading(grid) {
    var images = grid.querySelectorAll(".blog-card .story-cover img");
    for (var i = 0; i < images.length; i += 1) {
      if (i < 3) {
        images[i].loading = "eager";
        images[i].setAttribute("fetchpriority", "high");
      } else {
        images[i].loading = "lazy";
        images[i].removeAttribute("fetchpriority");
      }
    }
  }

  function fillGrid(client, grid) {
    queryPosts(client, function (query) {
      return query.eq("status", "published").order("published_at", { ascending: false }).limit(GRID_LIMIT);
    })
      .then(function (result) {
        if (!result || result.error) return;
        var posts = result.data || [];
        var fmt = format();
        var nodes = grid.querySelectorAll(".blog-card");
        var cards = [];
        for (var i = 0; i < nodes.length; i += 1) {
          cards.push({
            postId: nodes[i].getAttribute("data-post-id") || "",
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
        if (plan.inserts.length) {
          var html = plan.inserts.map(function (post, index) {
            return fmt.cardHtml(post, { eager: index < 3 });
          }).join("");
          grid.insertAdjacentHTML("afterbegin", html);
        }
        markCoverLoading(grid);
        if (plan.inserts.length || removed) {
          document.dispatchEvent(new CustomEvent("bloomly:stories-updated"));
        }
        fillHearts(client, plan.inserts.map(function (post) { return post.slug; }).filter(Boolean));
      })
      .catch(function () {});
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
          document.querySelectorAll('[data-heart-for="' + row.post_id + '"] [data-heart-count]').forEach(function (el) {
            el.textContent = String(row.count || 0);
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

  window.addEventListener("storage", function (event) {
    if (event.key !== "bloomly:stories-revision" || !liveClient) return;
    var grid = document.getElementById("blogGrid");
    if (grid) fillGrid(liveClient, grid);
    var homeCards = document.querySelectorAll(".home-feature-grid .story-card");
    if (homeCards.length) fillHome(liveClient, homeCards);
  });
})();
