/**
 * Card likes and share for Bloomly Stories.
 * Reuses the existing likes / user_post_likes tables and BloomlyAuth.requireUser.
 * Share uses the canonical story URL. Downloads fetch the magazine PNG from /og.
 */
(function () {
  "use strict";

  var SITE = "https://bloomly.co.ke";
  var HEART_PATH = "M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z";
  var SHARE_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg>';
  var likedBySlug = {};
  var countBySlug = {};
  var popover = null;
  var openShareButton = null;
  var bound = false;

  function waitForAuth(timeoutMs) {
    return new Promise(function (resolve) {
      if (window.BloomlyAuth && window.BloomlyAuth.getState && window.BloomlyAuth.getState().ready) {
        resolve(window.BloomlyAuth);
        return;
      }
      var started = Date.now();
      var onReady = function () {
        document.removeEventListener("bloomly:auth", onReady);
        resolve(window.BloomlyAuth);
      };
      document.addEventListener("bloomly:auth", onReady);
      var timer = setInterval(function () {
        if (window.BloomlyAuth && window.BloomlyAuth.getState && window.BloomlyAuth.getState().ready) {
          clearInterval(timer);
          document.removeEventListener("bloomly:auth", onReady);
          resolve(window.BloomlyAuth);
        } else if (Date.now() - started > (timeoutMs || 8000)) {
          clearInterval(timer);
          document.removeEventListener("bloomly:auth", onReady);
          resolve(window.BloomlyAuth || null);
        }
      }, 50);
    });
  }

  function listingCards() {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".blog-card[data-post-id]"));
    var story = document.getElementById("story-post");
    if (story && String(story.getAttribute("data-post-id") || "").trim()) cards.push(story);
    return cards;
  }

  function slugOf(card) {
    return String((card && card.getAttribute("data-post-id")) || "").trim();
  }

  function likeButtons(slug) {
    var selector = slug
      ? '[data-story-like][data-heart-for="' + slug + '"]'
      : "[data-story-like]";
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  function likeLabel(count, liked) {
    var n = typeof count === "number" ? count : 0;
    var likes = n + (n === 1 ? " like" : " likes");
    return (liked ? "Unlike this story, " : "Like this story, ") + likes;
  }

  function paintLike(slug) {
    var count = typeof countBySlug[slug] === "number" ? countBySlug[slug] : 0;
    var liked = Boolean(likedBySlug[slug]);
    likeButtons(slug).forEach(function (button) {
      var label = button.querySelector("[data-heart-count]");
      if (label) label.textContent = String(count);
      button.classList.toggle("is-liked", liked);
      button.setAttribute("aria-pressed", liked ? "true" : "false");
      button.setAttribute("aria-label", likeLabel(count, liked));
    });
  }

  function heartButtonHtml(slug, count) {
    var n = typeof count === "number" ? count : 0;
    return (
      '<button type="button" class="story-heart" data-heart-for="' +
      slug +
      '" data-story-like aria-pressed="false" aria-label="' +
      likeLabel(n, false) +
      '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      HEART_PATH +
      '"/></svg><span data-heart-count>' +
      n +
      "</span></button>"
    );
  }

  function shareButtonHtml(slug) {
    return (
      '<button type="button" class="story-share" data-story-share="' +
      slug +
      '" aria-haspopup="dialog" aria-expanded="false" aria-label="Share this story">' +
      SHARE_SVG +
      "</button>"
    );
  }

  function upgradeCard(card) {
    var slug = slugOf(card);
    if (!slug) return;
    var foot = card.querySelector(".story-card-foot");
    if (!foot) return;
    var actions = foot.querySelector(".story-card-actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "story-card-actions";
      foot.appendChild(actions);
    }
    var heart = foot.querySelector("[data-heart-for]");
    var count = 0;
    if (heart) {
      var countNode = heart.querySelector("[data-heart-count]");
      count = countNode ? parseInt(countNode.textContent, 10) || 0 : 0;
      if (heart.tagName !== "BUTTON") {
        var wrap = document.createElement("div");
        wrap.innerHTML = heartButtonHtml(slug, count);
        heart.replaceWith(wrap.firstChild);
        heart = actions.querySelector("[data-story-like]") || foot.querySelector("[data-story-like]");
      }
    } else {
      var created = document.createElement("div");
      created.innerHTML = heartButtonHtml(slug, 0);
      heart = created.firstChild;
    }
    if (heart && heart.parentNode !== actions) actions.appendChild(heart);
    var share = foot.querySelector("[data-story-share]");
    if (!share) {
      var shareWrap = document.createElement("div");
      shareWrap.innerHTML = shareButtonHtml(slug);
      share = shareWrap.firstChild;
    }
    share.setAttribute("data-story-share", slug);
    if (share.parentNode !== actions) actions.appendChild(share);
    if (typeof countBySlug[slug] !== "number") countBySlug[slug] = count;
    paintLike(slug);
  }

  function canonicalStoryUrl(card) {
    var href = "";
    var titleLink = card && card.querySelector("h3 a");
    var coverLink = card && card.querySelector("a.story-cover");
    if (titleLink) href = titleLink.getAttribute("href") || "";
    if (!href && coverLink) href = coverLink.getAttribute("href") || "";
    try {
      var parsed = new URL(href, SITE);
      var path = parsed.pathname || "";
      var blog = path.match(/^\/blog\/([^/]+)\/?$/);
      if (blog && blog[1] && blog[1] !== "index.html") {
        return SITE + "/blog/" + blog[1] + "/";
      }
      var story = path.match(/^\/story\/([^/]+)\/?$/);
      if (story && story[1] && story[1] !== "index.html") {
        return SITE + "/story/" + encodeURIComponent(decodeURIComponent(story[1]));
      }
    } catch (err) {}
    var slug = slugOf(card);
    return slug ? SITE + "/story/" + encodeURIComponent(slug) : SITE + "/blog/";
  }

  function cardTitle(card) {
    var title = card && (card.querySelector("h3") || card.querySelector("h1"));
    return String((title && title.textContent) || "A Bloomly story").trim();
  }

  function cardAuthor(card) {
    var author = card && card.querySelector(".story-author");
    return String((author && author.textContent) || "")
      .replace(/^By\s+/i, "")
      .trim();
  }

  function cardCategory(card) {
    var tag = card && card.querySelector(".tag-clay");
    return String((tag && tag.textContent) || "").trim();
  }

  function cardCover(card) {
    var image = card && (card.querySelector(".story-cover img") || card.querySelector(".story-hero-photo img"));
    return image ? image.currentSrc || image.src || "" : "";
  }

  function stopCardNav(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  function ensurePopover() {
    if (popover) return popover;
    popover = document.createElement("div");
    popover.className = "story-share-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "Share this story");
    popover.hidden = true;
    popover.innerHTML =
      '<p class="story-share-kicker">Share this story</p>' +
      '<a class="story-share-item" data-share-whatsapp target="_blank" rel="noopener noreferrer">WhatsApp</a>' +
      '<a class="story-share-item" data-share-x target="_blank" rel="noopener noreferrer">X</a>' +
      '<button type="button" class="story-share-item" data-share-copy>Copy link</button>' +
      '<button type="button" class="story-share-item" data-share-native>Share</button>' +
      '<button type="button" class="story-share-item" data-share-download>Download card</button>' +
      '<button type="button" class="story-share-item" data-share-portrait>Download quote card</button>' +
      '<p class="story-share-status" data-share-status hidden></p>';
    document.body.appendChild(popover);
    popover.addEventListener("click", function (event) {
      event.stopPropagation();
    });
    popover.querySelector("[data-share-copy]").addEventListener("click", copyCanonical);
    popover.querySelector("[data-share-native]").addEventListener("click", nativeShare);
    popover.querySelector("[data-share-download]").addEventListener("click", downloadCard);
    popover.querySelector("[data-share-portrait]").addEventListener("click", downloadPortraitCard);
    return popover;
  }

  function setShareStatus(text) {
    var status = popover && popover.querySelector("[data-share-status]");
    if (!status) return;
    if (!text) {
      status.hidden = true;
      status.textContent = "";
      return;
    }
    status.hidden = false;
    status.textContent = text;
  }

  function closePopover() {
    if (!popover) return;
    popover.hidden = true;
    if (openShareButton) openShareButton.setAttribute("aria-expanded", "false");
    openShareButton = null;
  }

  function placePopover(button) {
    var box = button.getBoundingClientRect();
    var width = popover.offsetWidth || 220;
    var left = Math.min(window.innerWidth - width - 12, Math.max(12, box.right - width));
    var top = box.bottom + 8;
    if (top + popover.offsetHeight > window.innerHeight - 12) {
      top = Math.max(12, box.top - popover.offsetHeight - 8);
    }
    popover.style.left = left + window.scrollX + "px";
    popover.style.top = top + window.scrollY + "px";
  }

  function openPopover(button, card) {
    ensurePopover();
    if (openShareButton === button && !popover.hidden) {
      closePopover();
      return;
    }
    closePopover();
    var url = canonicalStoryUrl(card);
    var title = cardTitle(card);
    popover.dataset.storyUrl = url;
    popover.dataset.storyTitle = title;
    popover.dataset.storySlug = slugOf(card);
    popover._card = card;
    var encodedUrl = encodeURIComponent(url);
    var encodedTitle = encodeURIComponent(title);
    popover.querySelector("[data-share-whatsapp]").href =
      "https://wa.me/?text=" + encodedTitle + "%20" + encodedUrl;
    popover.querySelector("[data-share-x]").href =
      "https://twitter.com/intent/tweet?text=" + encodedTitle + "&url=" + encodedUrl;
    var nativeBtn = popover.querySelector("[data-share-native]");
    nativeBtn.hidden = typeof navigator.share !== "function";
    setShareStatus("");
    popover.hidden = false;
    openShareButton = button;
    button.setAttribute("aria-expanded", "true");
    placePopover(button);
  }

  async function copyCanonical() {
    var url = popover && popover.dataset.storyUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("Link copied");
    } catch (err) {
      window.prompt("Copy this story link:", url);
      setShareStatus("Copy this story link");
    }
  }

  async function nativeShare() {
    var url = popover && popover.dataset.storyUrl;
    var title = popover && popover.dataset.storyTitle;
    if (!url || typeof navigator.share !== "function") return;
    try {
      await navigator.share({ title: title, text: title, url: url });
    } catch (err) {
      if (err && err.name === "AbortError") return;
      setShareStatus("Could not open share");
    }
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) {
        resolve(null);
        return;
      }
      var image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = function () {
        resolve(image);
      };
      image.onerror = function () {
        resolve(null);
      };
      image.src = src;
    });
  }

  function cardPathLabel(card) {
    try {
      var parsed = new URL(canonicalStoryUrl(card));
      return parsed.host + parsed.pathname;
    } catch (err) {
      return "bloomly.co.ke";
    }
  }

  function ogCardPath(card, portrait) {
    var slug = slugOf(card) || "story";
    var folder = "story";
    try {
      var path = new URL(canonicalStoryUrl(card)).pathname || "";
      if (/^\/blog\//.test(path)) folder = "blog";
    } catch (err) {}
    var href = "/og/" + folder + "/" + encodeURIComponent(slug) + ".png";
    return portrait ? href + "?format=portrait" : href;
  }

  function wrapText(ctx, text, maxWidth, maxLines) {
    var words = String(text || "").split(/\s+/).filter(Boolean);
    var lines = [];
    var current = "";
    words.forEach(function (word) {
      var next = current ? current + " " + word : word;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    });
    if (current) lines.push(current);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length && ctx.measureText(last + "…").width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last.replace(/[.,;:]+$/, "") + "…";
    }
    return lines;
  }

  function coverLooksLikeLettering(image) {
    var canvas = document.createElement("canvas");
    var width = Math.min(48, image.naturalWidth || image.width || 0);
    var height = Math.min(48, image.naturalHeight || image.height || 0);
    if (!width || !height) return false;
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext("2d");
    if (!ctx) return false;
    try {
      ctx.drawImage(image, 0, 0, width, height);
      var pixels = ctx.getImageData(0, 0, width, height).data;
    } catch (err) {
      return true;
    }
    var light = 0;
    var total = 0;
    for (var i = 0; i < pixels.length; i += 4) {
      total += 1;
      if (pixels[i] >= 242 && pixels[i + 1] >= 242 && pixels[i + 2] >= 242) light += 1;
    }
    return total > 0 && light / total >= 0.42;
  }

  function drawContained(ctx, image, x, y, w, h, pad) {
    var coverW = image.naturalWidth || image.width;
    var coverH = image.naturalHeight || image.height;
    var innerW = Math.max(1, w - pad * 2);
    var innerH = Math.max(1, h - pad * 2);
    var scale = Math.min(innerW / coverW, innerH / coverH);
    var drawW = coverW * scale;
    var drawH = coverH * scale;
    ctx.drawImage(image, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
  }

  function drawCoverCrop(ctx, image, x, y, w, h) {
    var coverW = image.naturalWidth || image.width;
    var coverH = image.naturalHeight || image.height;
    var scale = Math.max(w / coverW, h / coverH);
    var drawW = coverW * scale;
    var drawH = coverH * scale;
    var dx = x + (w - drawW) / 2;
    var dy = y + Math.max(h - drawH, Math.min(0, (h - drawH) * 0.24));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(image, dx, dy, drawW, drawH);
    ctx.restore();
  }

  async function drawStoryCard(card) {
    var canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    var ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = "#FAF8F3";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(31,29,26,0.22)";
    ctx.strokeRect(28.5, 28.5, 1143, 573);

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (err) {}

    ctx.fillStyle = "#2C6E63";
    ctx.font = "500 22px Newsreader, Georgia, serif";
    ctx.fillText("BLOOMLY", 56, 78);
    ctx.fillStyle = "#5C574F";
    ctx.textAlign = "right";
    ctx.fillText("STORIES", 1144, 78);
    ctx.textAlign = "left";
    ctx.strokeStyle = "rgba(31,29,26,0.22)";
    ctx.beginPath();
    ctx.moveTo(56, 94);
    ctx.lineTo(1144, 94);
    ctx.stroke();

    var cover = await loadImage(cardCover(card));
    var coverW = cover ? cover.naturalWidth || cover.width : 0;
    var coverH = cover ? cover.naturalHeight || cover.height : 0;
    var hasCover = Boolean(cover && coverW && coverH);
    var textX = 56;
    var textW = 1088;
    if (hasCover) {
      ctx.fillStyle = "#F3EBDD";
      ctx.fillRect(56, 116, 500, 424);
      try {
        if (coverLooksLikeLettering(cover)) drawContained(ctx, cover, 56, 116, 500, 424, 22);
        else drawCoverCrop(ctx, cover, 76, 136, 460, 384);
        textX = 596;
        textW = 548;
      } catch (err) {
        hasCover = false;
      }
    }

    var y = hasCover ? 168 : 188;
    var category = cardCategory(card);
    if (category) {
      ctx.fillStyle = "#D99A4E";
      ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(category.toUpperCase(), textX, y);
      y += hasCover ? 46 : 58;
    }
    ctx.fillStyle = "#1F1D1A";
    ctx.font = hasCover ? "500 52px Newsreader, Georgia, serif" : "500 64px Newsreader, Georgia, serif";
    wrapText(ctx, cardTitle(card) || "A Bloomly story", textW, 3).forEach(function (line) {
      ctx.fillText(line, textX, y);
      y += hasCover ? 56 : 68;
    });
    var author = cardAuthor(card);
    if (author) {
      y += 12;
      ctx.fillStyle = "#1F1D1A";
      ctx.font = "500 16px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("By " + author, textX, y);
    }
    ctx.fillStyle = "#2C6E63";
    ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(cardPathLabel(card), 56, 574);
    return canvas;
  }

  function triggerDownload(blob, filename) {
    var href = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(href);
    }, 1500);
  }

  async function fetchCardBlob(card, portrait) {
    var response = await fetch(ogCardPath(card, portrait), { credentials: "same-origin" });
    if (!response.ok) throw new Error("Card unavailable");
    var type = String(response.headers.get("content-type") || "");
    if (type.indexOf("image/png") === -1) throw new Error("Card unavailable");
    return response.blob();
  }

  async function canvasBlob(card) {
    var canvas = await drawStoryCard(card);
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (result) {
          if (result) resolve(result);
          else reject(new Error("Card export failed"));
        }, "image/png");
      } catch (err) {
        reject(err);
      }
    });
  }

  async function downloadCard() {
    var card = popover && popover._card;
    var slug = (popover && popover.dataset.storySlug) || "story";
    if (!card) return;
    setShareStatus("Preparing card…");
    try {
      var blob;
      try {
        blob = await fetchCardBlob(card, false);
      } catch (err) {
        blob = await canvasBlob(card);
      }
      triggerDownload(blob, slug + "-bloomly.png");
      setShareStatus("Card downloaded");
    } catch (err) {
      setShareStatus("Could not make a card. The story link still works.");
    }
  }

  async function downloadPortraitCard() {
    var card = popover && popover._card;
    var slug = (popover && popover.dataset.storySlug) || "story";
    if (!card) return;
    setShareStatus("Preparing quote card…");
    try {
      var blob = await fetchCardBlob(card, true);
      triggerDownload(blob, slug + "-bloomly-quote.png");
      setShareStatus("Quote card downloaded");
    } catch (err) {
      setShareStatus("Could not make a quote card. The story link still works.");
    }
  }

  async function readLikeCount(client, slug, fallback) {
    var counted = await client
      .from("user_post_likes")
      .select("post_id", { count: "exact", head: true })
      .eq("post_id", slug);
    if (!counted.error && typeof counted.count === "number") return counted.count;
    var row = await client.from("likes").select("count").eq("post_id", slug).maybeSingle();
    return typeof row.data?.count === "number" ? row.data.count : fallback;
  }

  async function publishLikeCount(client, slug, nextCount) {
    var written = await client.from("likes").upsert(
      { post_id: slug, count: nextCount },
      { onConflict: "post_id" }
    );
    if (!written.error) return nextCount;
    var row = await client.from("likes").select("count").eq("post_id", slug).maybeSingle();
    return typeof row.data?.count === "number" ? row.data.count : nextCount;
  }

  async function toggleLike(button) {
    var card = button.closest(".blog-card, #story-post");
    var slug = (button.getAttribute("data-heart-for") || slugOf(card) || "").trim();
    if (!slug) return;
    var auth = await waitForAuth();
    if (!auth || typeof auth.requireUser !== "function") return;
    var authed = await auth.requireUser({
      message: "Log in to like this story.",
    });
    if (!authed || !authed.user) return;
    if (button.disabled) return;

    var prevLiked = Boolean(likedBySlug[slug]);
    var prevCount = typeof countBySlug[slug] === "number" ? countBySlug[slug] : 0;
    var nextLiked = !prevLiked;
    likedBySlug[slug] = nextLiked;
    countBySlug[slug] = Math.max(0, prevCount + (nextLiked ? 1 : -1));
    paintLike(slug);
    likeButtons(slug).forEach(function (node) {
      node.disabled = true;
    });

    try {
      var client = await auth.getClient();
      if (nextLiked) {
        var inserted = await client.from("user_post_likes").insert({
          post_id: slug,
          user_id: authed.user.id,
        });
        if (inserted.error && inserted.error.code !== "23505") throw inserted.error;
      } else {
        var removed = await client
          .from("user_post_likes")
          .delete()
          .eq("post_id", slug)
          .eq("user_id", authed.user.id);
        if (removed.error) throw removed.error;
      }
      var nextCount = await publishLikeCount(client, slug, await readLikeCount(client, slug, countBySlug[slug]));
      countBySlug[slug] = nextCount;
      paintLike(slug);
    } catch (err) {
      likedBySlug[slug] = prevLiked;
      countBySlug[slug] = prevCount;
      paintLike(slug);
      console.warn("Like failed", err);
    } finally {
      likeButtons(slug).forEach(function (node) {
        node.disabled = false;
      });
    }
  }

  async function hydrateLikes() {
    var auth = await waitForAuth();
    if (!auth || typeof auth.getClient !== "function") return;
    var slugs = listingCards().map(slugOf).filter(Boolean);
    if (!slugs.length) return;
    try {
      var client = await auth.getClient();
      var likes = await client.from("likes").select("post_id, count").in("post_id", slugs);
      (likes.data || []).forEach(function (row) {
        countBySlug[row.post_id] = typeof row.count === "number" ? row.count : 0;
      });
      var state = auth.getState ? auth.getState() : {};
      if (state.user) {
        var mine = await client
          .from("user_post_likes")
          .select("post_id")
          .eq("user_id", state.user.id)
          .in("post_id", slugs);
        var liked = {};
        (mine.data || []).forEach(function (row) {
          liked[row.post_id] = true;
        });
        slugs.forEach(function (slug) {
          likedBySlug[slug] = Boolean(liked[slug]);
        });
      }
      slugs.forEach(paintLike);
    } catch (err) {}
  }

  function onCardClick(event) {
    var like = event.target.closest("[data-story-like]");
    var share = event.target.closest("[data-story-share]");
    if (!like && !share) return;
    var card = event.target.closest(".blog-card, #story-post");
    if (!card) return;
    stopCardNav(event);
    if (like) {
      closePopover();
      void toggleLike(like);
      return;
    }
    upgradeCard(card);
    openPopover(share, card);
  }

  function bind() {
    listingCards().forEach(upgradeCard);
    if (bound) return;
    bound = true;
    document.addEventListener("click", onCardClick);
    document.addEventListener("click", function (event) {
      if (!popover || popover.hidden) return;
      if (event.target.closest(".story-share-popover") || event.target.closest("[data-story-share]")) return;
      closePopover();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closePopover();
    });
    window.addEventListener("resize", closePopover);
    document.addEventListener("bloomly:stories-updated", function () {
      listingCards().forEach(upgradeCard);
      void hydrateLikes();
    });
    document.addEventListener("bloomly:story-ready", function () {
      listingCards().forEach(upgradeCard);
      void hydrateLikes();
    });
    document.addEventListener("bloomly:auth", function () {
      void hydrateLikes();
    });
  }

  function init() {
    if (!listingCards().length && !document.getElementById("story-post")) return;
    bind();
    void hydrateLikes();
  }

  window.BloomlyStoryEngage = {
    canonicalStoryUrl: canonicalStoryUrl,
    drawStoryCard: drawStoryCard,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
