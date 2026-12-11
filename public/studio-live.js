/**
 * Pulls the homepage hero and any new studio stories from published posts.
 * The featured tag (or featured column) chooses the large homepage card.
 * Static essays stay in place when nothing is featured.
 */
(function () {
  "use strict";

  var started = false;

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
      if (lead) fillHero(client, lead);
      if (grid) fillGrid(client, grid);
    }).catch(function () {
      /* The static page stays as designed when the studio feed is unreachable. */
    });
  }

  function selectPosts(withCaption) {
    var columns = "title, slug, excerpt, summary, content, category, category_slug, author, tags, read_time_minutes, url, status, published, cover_image_url";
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
            var choice = fmt.coverChoice(post, 1400);
            image.src = choice.url;
            if (choice.srcset) image.srcset = choice.srcset;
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

  function fillGrid(client, grid) {
    queryPosts(client, function (query) {
      return query.eq("status", "published").order("published_at", { ascending: false }).limit(24);
    })
      .then(function (result) {
        var posts = result.data || [];
        if (!posts.length) return;
        var html = "";
        var slugs = [];
        posts.forEach(function (post) {
          if (!post.slug) return;
          var href = format().storyHref(post);
          if (grid.querySelector('a[href="' + href.replace(/"/g, "") + '"]')) return;
          html += format().cardHtml(post);
          slugs.push(post.slug);
        });
        if (!html) return;
        grid.insertAdjacentHTML("afterbegin", html);
        document.dispatchEvent(new CustomEvent("bloomly:stories-updated"));
        fillHearts(client, slugs);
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
})();
