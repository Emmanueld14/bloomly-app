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
    var lead = document.querySelector(".story-card--lead");
    var grid = document.getElementById("blogGrid");
    if (!lead && !grid) return;
    started = true;
    window.BloomlyAuth.getClient().then(function (client) {
      liveClient = client;
      if (lead) fillHero(client, lead);
      if (grid) fillGrid(client, grid);
    }).catch(function () {
      /* The static page stays as designed when the studio feed is unreachable. */
    });
  }

  function selectPosts(withCaption) {
    var columns = "id, title, slug, excerpt, summary, content, category, category_slug, author, tags, read_time_minutes, url, status, published, cover_image_url, updated_at";
    return withCaption ? columns + ", cover_image_caption" : columns;
  }

  function queryPosts(client, build) {
    function run(withCaption) {
      return build(client.from("posts").select(selectPosts(withCaption))).then(function (result) {
        if (withCaption && result.error && /cover_image_caption/.test(result.error.message || "")) return run(false);
        return result;
      });
    }
    return run(true);
  }

  function fillHero(client, lead) {
    queryPosts(client, function (query) {
      return query.eq("status", "published").contains("tags", ["featured"]).limit(1);
    })
      .then(function (result) {
        var post = result.data && result.data[0];
        if (!post) return;
        var fmt = format();
        var href = fmt.storyHref(post);
        var cover = lead.querySelector(".story-cover");
        if (cover) {
          cover.setAttribute("href", href);
          cover.style.background = "";
          var image = cover.querySelector("img");
          if (!image) {
            cover.innerHTML = fmt.coverImgHtml(post, { width: 1400, w: 1600, h: 1000, sizes: "(max-width: 800px) 100vw, 60vw" });
          } else {
            applyCoverImage(image, post, 1400);
          }
        }
        var tag = lead.querySelector(".tag-clay");
        if (tag) tag.textContent = fmt.categoryFor(post).label;
        var time = lead.querySelector(".story-time");
        if (time) {
          var minutes = post.read_time_minutes || fmt.readingMinutes((post.content || "") + " " + (post.excerpt || ""));
          time.textContent = minutes + " min read";
        }
        var title = lead.querySelector("h3 a");
        if (title) {
          title.textContent = post.title || "Untitled";
          title.setAttribute("href", href);
        }
        var excerpt = lead.querySelector(".excerpt");
        if (excerpt) excerpt.textContent = post.excerpt || post.summary || "";
        var author = lead.querySelector(".story-author");
        if (author) author.textContent = fmt.authorFor(post);
        var heart = lead.querySelector("[data-heart-for]");
        if (heart) heart.setAttribute("data-heart-for", post.slug || "");
        document.querySelectorAll(".home-feature-side .story-card").forEach(function (card) {
          var link = card.querySelector("h3 a");
          if (link && link.getAttribute("href") === href) card.style.display = "none";
        });
        fillHearts(client, [post.slug]);
      })
      .catch(function () {});
  }

  function applyCoverImage(image, post, width) {
    var fmt = format();
    var choice = fmt.coverChoice(post, width || 960);
    var next = fmt.versionedCoverUrl(choice.url, image.getAttribute("src") || "", post.updated_at);
    image.src = next;
    if (choice.srcset && next.indexOf("images.unsplash.com/") !== -1) image.setAttribute("srcset", choice.srcset);
    else image.removeAttribute("srcset");
  }

  function canonicalCardHref(card, post) {
    var links = card.querySelectorAll("a");
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href.indexOf("/blog/") === 0) return href;
    }
    return format().storyHref(post);
  }

  function syncCardCaption(card, caption) {
    var text = String(caption || "").trim();
    var existing = null;
    for (var i = 0; i < card.children.length; i += 1) {
      var child = card.children[i];
      if (child.tagName === "FIGCAPTION" && child.classList.contains("story-photo-caption")) {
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
      existing.className = "story-photo-caption";
      var content = card.querySelector(".blog-card-content");
      if (content) card.insertBefore(existing, content);
      else card.appendChild(existing);
    }
    existing.textContent = text;
  }

  function applyPostToCard(card, post) {
    if (!card || !post) return;
    if (post.id != null) card.setAttribute("data-db-id", String(post.id));
    var href = canonicalCardHref(card, post);
    var links = card.querySelectorAll("a.story-cover, h3 a");
    for (var i = 0; i < links.length; i += 1) links[i].setAttribute("href", href);
    var image = card.querySelector(".story-cover img");
    if (image) applyCoverImage(image, post, 960);
    syncCardCaption(card, post.cover_image_caption);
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
        fillHearts(client, posts.map(function (post) { return post.slug; }).filter(Boolean));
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
  });
})();
