/**
 * Bloomly Studio. Standalone /admin and /admin/editor pages.
 * Reads and writes the existing posts, story_submissions, and comments tables.
 * Only a signed-in profile with role "admin" gets past the gate.
 * Local preview: /admin/?preview=1 on localhost. It never runs on the public host.
 */
(function () {
  "use strict";

  var F = function () { return window.BloomlyFormat; };
  var root = document.getElementById("studio-root");
  var mode = document.body.getAttribute("data-studio") || "desk";
  var PREVIEW_KEY = "bloomly-studio-preview";

  var state = {
    preview: false,
    columns: false,
    captionColumn: false,
    creditColumn: false,
    notifyColumn: false,
    client: null,
    profileName: "",
    posts: [],
    submissions: [],
    comments: [],
    errors: {},
    notice: "",
    tab: "submissions",
    dialog: null,
    busy: false,
  };

  var story = blankStory();
  var insertAt = { start: 0, end: 0 };

  function blankStory() {
    return {
      id: null,
      submissionId: null,
      title: "",
      excerpt: "",
      content: "",
      status: "draft",
      featured: false,
      category: "reflections",
      author: "",
      anonymous: false,
      cover: "clay",
      coverUrl: "",
      caption: "",
      credit: "",
      tags: [],
      url: "",
      slug: "",
      published_at: null,
      email: "",
      notifyReaders: true,
      notified_at: null,
    };
  }

  function isLocal() {
    return location.hostname === "127.0.0.1" || location.hostname === "localhost";
  }

  function withPreview(path) {
    if (!state.preview) return path;
    var url = new URL(path, location.origin);
    url.searchParams.set("preview", "1");
    url.searchParams.delete("reset");
    return url.pathname + url.search + url.hash;
  }

  function seed() {
    return {
      posts: [
        {
          id: 1,
          title: "Feel Like Giving Up? You Aren’t Alone",
          slug: "feel-like-giving-up-you-arent-alone",
          excerpt: "For the days when the burden feels too heavy, and quitting looks easier than changing one small thing.",
          content: "You know that point where throwing in the towel looks easier than one small change.\n\n## A smaller next step\n\nThe work got kinder when it stopped having to save the whole day.\n\n> Stay for one page.\n\n- Drink some water\n- Open the window\n- Write one honest line",
          status: "published",
          published: true,
          category: "Guides",
          category_slug: "guides",
          author: "Manuel Muhunami",
          tags: ["featured", "cover:clay"],
          read_time_minutes: 2,
          url: "/blog/feel-like-giving-up-you-arent-alone/",
          published_at: "2026-12-01T08:00:00.000Z",
          updated_at: "2026-12-10T07:00:00.000Z",
          created_at: "2026-12-01T08:00:00.000Z",
        },
        {
          id: 2,
          title: "Notes from a quieter week",
          slug: "notes-from-a-quieter-week",
          excerpt: "A draft about putting the phone in another room and noticing who is still there.",
          content: "This is still a draft. The middle is not ready.",
          status: "draft",
          published: false,
          category: "Reflections",
          category_slug: "reflections",
          author: "Manuel Muhunami",
          tags: ["cover:sage"],
          read_time_minutes: 1,
          url: "/story/?slug=notes-from-a-quieter-week",
          published_at: null,
          updated_at: "2026-12-09T07:00:00.000Z",
          created_at: "2026-12-09T07:00:00.000Z",
        },
      ],
      submissions: [
        {
          id: "sub-1",
          title: "The night before the paper",
          body: "I sat with the notes until the words stopped meaning anything. In the morning I only had to open the first page.\n\n## What helped\n\nNot a new plan. A smaller one.\n\n> I was allowed to be a student, not a finished person.\n\n- One question\n- A glass of water\n- Leaving the desk once",
          is_anonymous: false,
          author_name: "Amina",
          email: "amina@example.com",
          status: "pending",
          created_at: "2026-12-10T06:30:00.000Z",
        },
      ],
      comments: [
        {
          id: 9,
          post_id: "feel-like-giving-up-you-arent-alone",
          nick: "Wanjiku",
          text: "I read this on the bus home and it made the evening feel smaller, in a good way.",
          timestamp: "2026-12-10T15:00:00.000Z",
          status: "pending",
        },
      ],
    };
  }

  function readPreview() {
    var params = new URLSearchParams(location.search);
    if (params.get("reset") === "1") sessionStorage.removeItem(PREVIEW_KEY);
    try {
      var saved = sessionStorage.getItem(PREVIEW_KEY);
      if (saved) return JSON.parse(saved);
    } catch (err) {
      /* use a fresh desk */
    }
    var fresh = seed();
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function writePreview() {
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify({
      posts: state.posts,
      submissions: state.submissions,
      comments: state.comments,
    }));
  }

  function gate(html) {
    root.innerHTML = '<div class="studio-gate"><div class="studio-gate-card">' + html + "</div></div>";
  }

  function boot() {
    if (window.__bloomlyStudio) return;
    window.__bloomlyStudio = true;
    state.preview = isLocal() && new URLSearchParams(location.search).get("preview") === "1";
    var hash = (location.hash || "").replace("#", "");
    if (hash === "stories" || hash === "comments" || hash === "submissions") state.tab = hash;
    if (state.preview) {
      var stored = readPreview();
      state.posts = stored.posts || [];
      state.submissions = stored.submissions || [];
      state.comments = stored.comments || [];
      state.profileName = "Manuel Muhunami";
      if (mode === "editor") loadEditorFromState();
      paint();
      return;
    }
    waitForAuth();
  }

  function waitForAuth() {
    var started = false;
    function go() {
      if (started) return;
      var auth = window.BloomlyAuth;
      if (!auth || !auth.getState || !auth.getState().ready) return;
      started = true;
      authorize(auth);
    }
    document.addEventListener("bloomly:auth", go);
    go();
    window.setTimeout(function () {
      if (!started) {
        gate("<h1>Bloomly Studio</h1><p>Sign-in did not finish. Check the connection and try again.</p><p><a href=\"/login/?next=" + encodeURIComponent(location.pathname + location.search) + "\">Go to login</a></p>");
      }
    }, 8000);
  }

  function authorize(auth) {
    var session = auth.getState();
    if (!session.user) {
      location.replace("/login/?next=" + encodeURIComponent(location.pathname + location.search + location.hash));
      return;
    }
    auth.getClient().then(function (client) {
      state.client = client;
      return client
        .from("profiles")
        .select("role, is_active, display_name")
        .eq("id", session.user.id)
        .maybeSingle();
    }).then(function (result) {
      var profile = result && result.data;
      if (!profile || profile.role !== "admin") {
        location.replace("/account/?error=admin_required");
        return;
      }
      if (profile.is_active === false) {
        state.client.auth.signOut().finally(function () {
          location.replace("/login/?error=account_deactivated");
        });
        return;
      }
      state.profileName = profile.display_name || session.profile.display_name || "Bloomly";
      var job = mode === "editor" ? loadEditor() : loadDesk();
      return job.then(paint).catch(function (err) {
        state.errors.posts = err.message || "Could not open the studio.";
        paint();
      });
    }).catch(function (err) {
      gate("<h1>Bloomly Studio</h1><p>" + F().escapeHtml(err.message || "Auth check failed") + "</p><p><a href=\"/login/?next=" + encodeURIComponent("/admin/") + "\">Go to login</a></p>");
    });
  }

  function postSelect() {
    var base = "id, title, slug, excerpt, summary, content, status, published, category, category_slug, author, tags, read_time_minutes, url, created_at, updated_at, published_at, cover_image_url";
    if (state.captionColumn) base += ", cover_image_caption";
    if (state.creditColumn) base += ", cover_image_credit";
    if (state.notifyColumn) base += ", notified_at";
    return state.columns ? base + ", featured, cover_theme, author_anonymous" : base;
  }

  function loadDesk() {
    return state.client
      .from("posts")
      .select("featured, cover_theme, author_anonymous, cover_image_caption, cover_image_credit")
      .limit(1)
      .then(function (probe) {
        var message = (probe.error && probe.error.message) || "";
        state.creditColumn = !/cover_image_credit/.test(message);
        if (probe.error && /cover_image_credit/.test(message)) {
          return state.client.from("posts").select("featured, cover_theme, author_anonymous, cover_image_caption").limit(1);
        }
        return probe;
      })
      .then(function (probe) {
        var message = (probe.error && probe.error.message) || "";
        state.columns = !probe.error || /cover_image_caption/.test(message);
        state.captionColumn = !/cover_image_caption/.test(message);
        if (probe.error && /cover_image_caption/.test(message)) {
          return state.client.from("posts").select("featured, cover_theme, author_anonymous").limit(1);
        }
        return probe;
      })
      .then(function (probe) {
        if (probe && probe.error && /featured|cover_theme|author_anonymous/.test(probe.error.message || "")) state.columns = false;
        else if (probe && !probe.error) state.columns = true;
        return state.client.from("posts").select("notified_at").limit(1);
      })
      .then(function (probe) {
        state.notifyColumn = !(probe && probe.error);
        return Promise.all([
          state.client.from("posts").select(postSelect()).order("updated_at", { ascending: false }).limit(200),
          state.client.from("story_submissions").select("id, title, body, is_anonymous, author_name, email, status, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(100),
          state.client.from("comments").select("id, post_id, nick, text, timestamp, status").in("status", ["pending", "hidden"]).order("timestamp", { ascending: false }).limit(200),
        ]);
      })
      .then(function (rows) {
        state.posts = rows[0].data || [];
        state.submissions = rows[1].data || [];
        state.comments = rows[2].data || [];
        state.errors = {
          posts: rows[0].error && rows[0].error.message,
          submissions: rows[1].error && rows[1].error.message,
          comments: rows[2].error && rows[2].error.message,
        };
      });
  }

  function loadEditor() {
    var params = new URLSearchParams(location.search);
    var id = params.get("id");
    var submissionId = params.get("submission");
    return state.client
      .from("posts")
      .select("featured, cover_theme, author_anonymous, cover_image_caption, cover_image_credit")
      .limit(1)
      .then(function (probe) {
        var message = (probe.error && probe.error.message) || "";
        state.creditColumn = !/cover_image_credit/.test(message);
        if (probe.error && /cover_image_credit/.test(message)) {
          return state.client.from("posts").select("featured, cover_theme, author_anonymous, cover_image_caption").limit(1);
        }
        return probe;
      })
      .then(function (probe) {
        var message = (probe.error && probe.error.message) || "";
        state.captionColumn = !/cover_image_caption/.test(message);
        state.columns = !probe.error || /cover_image_caption/.test(message);
        if (probe.error && /cover_image_caption/.test(message)) {
          return state.client.from("posts").select("featured, cover_theme, author_anonymous").limit(1);
        }
        return probe;
      })
      .then(function (probe) {
        if (probe && probe.error) state.columns = false;
        return state.client.from("posts").select("notified_at").limit(1);
      })
      .then(function (probe) {
        state.notifyColumn = !(probe && probe.error);
        var jobs = [];
        jobs.push(id
          ? state.client.from("posts").select(postSelect()).eq("id", id).maybeSingle()
          : Promise.resolve({ data: null, error: null }));
        jobs.push(submissionId
          ? state.client.from("story_submissions").select("id, title, body, is_anonymous, author_name, email, status, created_at").eq("id", submissionId).maybeSingle()
          : Promise.resolve({ data: null, error: null }));
        jobs.push(submissionId && !id
          ? state.client.from("posts").select(postSelect()).contains("tags", ["submission:" + submissionId]).limit(1)
          : Promise.resolve({ data: [], error: null }));
        return Promise.all(jobs);
      })
      .then(function (rows) {
        if (rows[0].error) throw rows[0].error;
        if (rows[1].error) throw rows[1].error;
        var post = rows[0].data;
        var submission = rows[1].data;
        var tagged = rows[2] && rows[2].data && rows[2].data[0];
        if (!post && tagged) post = tagged;
        if (id && !post) throw new Error("That story is not in the studio.");
        if (post) applyPost(post);
        else if (submission) applySubmission(submission);
        else story.author = state.profileName;
        if (submissionId) {
          story.submissionId = submissionId;
          if (submission) story.email = submission.email || "";
        }
      });
  }

  function loadEditorFromState() {
    var params = new URLSearchParams(location.search);
    var id = params.get("id");
    var submissionId = params.get("submission");
    var post = null;
    if (id) post = findPost(id);
    if (!post && submissionId) {
      post = state.posts.filter(function (row) {
        return (row.tags || []).indexOf("submission:" + submissionId) !== -1;
      })[0] || null;
    }
    var submission = submissionId
      ? state.submissions.filter(function (row) { return row.id === submissionId; })[0]
      : null;
    if (id && !post) {
      state.errors.posts = "That story is not in the studio.";
      return;
    }
    if (post) applyPost(post);
    else if (submission) applySubmission(submission);
    else story.author = state.profileName;
    if (submission) {
      story.submissionId = submission.id;
      story.email = submission.email || "";
    } else if (submissionId) {
      story.submissionId = submissionId;
    }
  }

  function findPost(id) {
    return state.posts.filter(function (row) { return String(row.id) === String(id); })[0] || null;
  }

  function applyPost(post) {
    var fmt = F();
    story.id = post.id;
    story.title = post.title || "";
    story.excerpt = post.excerpt || post.summary || "";
    story.content = post.content || "";
    story.status = post.status === "published" ? "published" : "draft";
    story.featured = fmt.isFeatured(post);
    story.category = fmt.categoryFor(post).slug;
    story.author = fmt.isAnonymous(post) ? "Anonymous" : (post.author || "");
    story.anonymous = fmt.isAnonymous(post);
    story.cover = fmt.coverId(post);
    story.coverUrl = post.cover_image_url || "";
    story.caption = post.cover_image_caption || "";
    story.credit = post.cover_image_credit || "";
    story.tags = fmt.tagsOf(post);
    story.url = post.url || "";
    story.slug = post.slug || "";
    story.published_at = post.published_at || null;
    story.notified_at = post.notified_at || null;
    story.notifyReaders = defaultNotify(post);
    var submissionTag = fmt.tagsOf(post).filter(function (tag) { return String(tag).indexOf("submission:") === 0; })[0];
    if (submissionTag) story.submissionId = submissionTag.slice("submission:".length);
  }

  function applySubmission(row) {
    story.submissionId = row.id;
    story.title = row.title || "";
    story.content = row.body || "";
    story.excerpt = F().plainExcerpt(row.body);
    story.anonymous = !!row.is_anonymous;
    story.author = row.is_anonymous ? "Anonymous" : (row.author_name || "");
    story.email = row.email || "";
    story.status = "draft";
    story.cover = "clay";
    story.category = "reflections";
    story.notifyReaders = true;
    story.notified_at = null;
  }

  function defaultNotify(post) {
    if (!post || post.notified_at) return false;
    if (post.status === "published" || post.published === true) return false;
    return true;
  }

  function publishedCount() {
    return state.posts.filter(function (post) { return post.status === "published" || post.published === true; }).length;
  }

  function storyTitle(postId) {
    var found = state.posts.filter(function (post) {
      return post.slug === postId || String(post.id) === String(postId);
    })[0];
    return found ? found.title : postId;
  }

  function leaf() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 19c7.2-.8 13-6.6 14-14C12.2 5.2 6.4 10.6 5 19z"/><path d="M9 16.2c2-2.2 4.2-4 7.2-5.4" fill="none" stroke="#FAF9F6" stroke-width="1.3" stroke-linecap="round"/></svg>';
  }

  function star() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.1 4.6 5 .6-3.7 3.4.9 5-4.3-2.4L7.7 17l.9-5L4.9 8.8l5-.6L12 3.6z"/></svg>';
  }

  var mailNoticeLoaded = false;

  function stashMailNotice(text) {
    state.notice = text;
    try { sessionStorage.setItem("bloomly-studio-mail", text); } catch (err) { /* preview storage can be blocked */ }
  }

  function consumeMailNotice() {
    if (mailNoticeLoaded) return;
    mailNoticeLoaded = true;
    try {
      var text = sessionStorage.getItem("bloomly-studio-mail");
      if (!text) return;
      sessionStorage.removeItem("bloomly-studio-mail");
      if (!state.notice) state.notice = text;
    } catch (err) { /* ignore */ }
  }

  function requestStoryEmail(postId) {
    var client = state.client;
    if (!client || !client.functions || typeof client.functions.invoke !== "function") {
      return Promise.resolve("Story email skipped. The notifier did not answer.");
    }
    return client.functions.invoke("notify-subscribers", {
      body: { post_id: postId, notify: true },
    }).then(function (result) {
      var data = result && result.data;
      if (data && data.message) return data.message;
      return "Story email skipped. The notifier did not answer.";
    }).catch(function () {
      return "Story email skipped. The notifier did not answer.";
    });
  }

  function paint() {
    if (!root) return;
    consumeMailNotice();
    if (mode === "editor") paintEditor();
    else paintDesk();
  }

  function banner() {
    var html = "";
    if (state.preview) {
      html += '<p class="studio-banner studio-preview-note">Local preview. Nothing here is written to Bloomly.</p>';
    }
    if (state.notice) html += '<p class="studio-note">' + F().escapeHtml(state.notice) + "</p>";
    var err = state.errors.posts || state.errors.submissions || state.errors.comments;
    if (mode === "desk") err = state.errors[state.tab] || "";
    if (err) html += '<p class="studio-banner">' + F().escapeHtml(err) + "</p>";
    return html;
  }

  function topBar(extra) {
    return (
      '<header class="studio-top">' +
        '<a class="studio-brand" href="' + withPreview("/admin/") + '">' + leaf() + "Bloomly Studio</a>" +
        '<div class="studio-top-actions">' +
          '<a class="studio-text-link" href="https://bloomly.co.ke/" target="_blank" rel="noopener noreferrer">View live site</a>' +
          '<button type="button" class="studio-text-link" data-action="sign-out">Sign out</button>' +
          (extra || "") +
        "</div>" +
      "</header>"
    );
  }

  function paintDesk() {
    var fmt = F();
    var pendingStories = state.submissions.length;
    var pendingComments = state.comments.length;
    var stats = [
      ["Published stories", publishedCount(), false],
      ["Pending submissions", pendingStories, pendingStories > 0],
      ["Pending comments", pendingComments, false],
    ];
    root.innerHTML =
      '<div class="studio">' +
        topBar('<a class="studio-btn studio-btn-primary" href="' + withPreview("/admin/editor/") + '">+ New Story</a>') +
        '<section class="studio-stats" aria-label="Studio summary">' +
          stats.map(function (item) {
            return '<article class="studio-stat' + (item[2] ? " is-alert" : "") + '"><span>' + item[0] + "</span><strong>" + item[1] + "</strong></article>";
          }).join("") +
        "</section>" +
        banner() +
        '<div class="studio-tabs" role="tablist">' +
          tabButton("submissions", "Pending Submissions", pendingStories) +
          tabButton("stories", "Published & Drafts", state.posts.length) +
          tabButton("comments", "Comment Moderation", pendingComments) +
        "</div>" +
        '<div class="studio-panel">' + panel() + "</div>" +
        dialogHtml() +
      "</div>";

    function tabButton(id, label, count) {
      var selected = state.tab === id;
      return '<button type="button" class="studio-tab" role="tab" data-action="tab" data-tab="' + id + '" aria-selected="' + (selected ? "true" : "false") + '">' + label + "<b>" + count + "</b></button>";
    }

    function panel() {
      if (state.tab === "comments") return commentsPanel();
      if (state.tab === "stories") return storiesPanel();
      return submissionsPanel();
    }

    function submissionsPanel() {
      if (!state.submissions.length) {
        return '<div class="studio-empty"><p>No stories waiting. Submissions from Share a story land here.</p></div>';
      }
      return '<div class="studio-list">' + state.submissions.map(function (row) {
        var anon = !!row.is_anonymous;
        return (
          '<article class="studio-item">' +
            '<div class="studio-kicker"><span>' + fmt.formatWhen(row.created_at) + "</span>" +
              (anon ? '<span class="studio-badge studio-badge-anon">Anonymous</span>' : "<span>" + fmt.escapeHtml(row.author_name || "Reader") + "</span>") +
            "</div>" +
            "<h2>" + fmt.escapeHtml(row.title) + "</h2>" +
            '<p class="studio-excerpt">' + fmt.escapeHtml(fmt.plainExcerpt(row.body)) + "</p>" +
            '<div class="studio-item-foot"><a class="studio-btn studio-btn-primary" href="' + withPreview("/admin/editor/?submission=" + encodeURIComponent(row.id)) + '">Review &amp; Edit</a></div>' +
          "</article>"
        );
      }).join("") + "</div>";
    }

    function storiesPanel() {
      if (state.errors.posts && !state.posts.length) return "";
      if (!state.posts.length) return '<div class="studio-empty"><p>No stories yet. Start one with New Story.</p></div>';
      var rows = state.posts.slice().sort(function (a, b) {
        var featured = (fmt.isFeatured(b) ? 1 : 0) - (fmt.isFeatured(a) ? 1 : 0);
        if (featured) return featured;
        return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
      });
      return '<div class="studio-list">' + rows.map(function (post) {
        var published = post.status === "published";
        var minutes = post.read_time_minutes || fmt.readingMinutes((post.content || "") + " " + (post.excerpt || ""));
        var featured = fmt.isFeatured(post);
        return (
          '<article class="studio-item studio-story-row">' +
            '<div class="studio-story-main">' +
              '<div class="studio-badges">' +
                '<span class="studio-badge ' + (published ? "studio-badge-published" : "") + '">' + (published ? "Published" : "Draft") + "</span>" +
                "<span>" + fmt.escapeHtml(fmt.categoryFor(post).label) + "</span>" +
                "<span>" + minutes + " min read</span>" +
              "</div>" +
              "<h2><a href=\"" + fmt.escapeHtml(fmt.storyHref(post)) + "\">" + fmt.escapeHtml(post.title || "Untitled") + "</a></h2>" +
              "<p>" + fmt.escapeHtml(fmt.authorFor(post)) + "</p>" +
            "</div>" +
            '<div class="studio-row-actions">' +
              '<button type="button" class="studio-star' + (featured ? " is-on" : "") + '" data-action="feature" data-id="' + post.id + '" aria-pressed="' + (featured ? "true" : "false") + '" aria-label="' + (featured ? "Featured in the homepage hero" : "Feature this story in the homepage hero") + '">' + star() + "</button>" +
              '<a class="studio-btn studio-btn-stone" href="' + withPreview("/admin/editor/?id=" + encodeURIComponent(post.id)) + '">Edit</a>' +
              '<button type="button" class="studio-btn studio-btn-quiet studio-btn-danger" data-action="ask-delete" data-id="' + post.id + '">Delete</button>' +
            "</div>" +
          "</article>"
        );
      }).join("") + "</div>";
    }

    function commentsPanel() {
      if (!state.comments.length) return '<div class="studio-empty"><p>No comments waiting for review.</p></div>';
      return '<div class="studio-list">' + state.comments.map(function (comment) {
        return (
          '<article class="studio-item studio-comment">' +
            '<div class="studio-kicker"><span>' + fmt.escapeHtml(storyTitle(comment.post_id)) + "</span><span class=\"studio-badge studio-badge-pending\">" + fmt.escapeHtml(comment.status || "pending") + "</span></div>" +
            "<h3>" + fmt.escapeHtml(comment.nick || "Reader") + "</h3>" +
            "<p>" + fmt.escapeHtml(comment.text || "") + "</p>" +
            '<div class="studio-item-foot">' +
              '<span class="studio-text-link">' + fmt.formatWhen(comment.timestamp) + "</span>" +
              '<div class="studio-row-actions">' +
                '<button type="button" class="studio-btn studio-btn-primary" data-action="approve-comment" data-id="' + comment.id + '">Approve</button>' +
                '<button type="button" class="studio-btn studio-btn-quiet studio-btn-danger" data-action="delete-comment" data-id="' + comment.id + '">Delete</button>' +
              "</div>" +
            "</div>" +
          "</article>"
        );
      }).join("") + "</div>";
    }
  }

  function dialogHtml() {
    if (!state.dialog) return "";
    var title = state.dialog.kind === "reject" ? "Archive this submission?" : "Delete this story?";
    var body = state.dialog.kind === "reject"
      ? "It leaves the queue and is not published."
      : (state.dialog.staticPage
        ? "This removes the studio record. The story page already on the site stays up."
        : "This removes the story from the studio and from the public reader.");
    return (
      '<div class="studio-modal" role="dialog" aria-modal="true" aria-labelledby="studio-dialog-title">' +
        '<div class="studio-modal-card">' +
          '<h2 id="studio-dialog-title">' + title + "</h2>" +
          "<p><strong>" + F().escapeHtml(state.dialog.title || "Untitled") + ".</strong> " + body + "</p>" +
          '<div class="studio-modal-actions">' +
            '<button type="button" class="studio-btn studio-btn-stone" data-action="close-dialog">Keep</button>' +
            '<button type="button" class="studio-btn ' + (state.dialog.kind === "reject" ? "studio-btn-primary" : "studio-btn-danger-solid") + '" data-action="confirm-dialog">' + (state.dialog.kind === "reject" ? "Archive" : "Delete") + "</button>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function readCanvas() {
    if (mode !== "editor") return;
    ["title", "excerpt", "content", "author", "caption", "credit"].forEach(function (field) {
      var el = root.querySelector('[data-field="' + field + '"]');
      if (!el || el.disabled && field === "author") return;
      story[field] = el.value;
    });
  }

  function paintEditor() {
    readCanvas();
    var fmt = F();
    var words = fmt.wordCount(story.content);
    var minutes = fmt.readingMinutes(story.content + " " + story.excerpt);
    var categories = fmt.CATEGORIES.map(function (category) {
      return '<option value="' + category.slug + '"' + (story.category === category.slug ? " selected" : "") + ">" + category.label + "</option>";
    }).join("");
    var shown = story.coverUrl || fmt.coverChoice({ slug: fmt.slugify(story.title) || "story", category_slug: story.category }, 960).url;
    var covers = fmt.PHOTOS.map(function (photo) {
      var url = fmt.photoSrc(photo.unsplash, 960);
      var pressed = story.coverUrl && story.coverUrl.indexOf(photo.unsplash) !== -1;
      return '<button type="button" class="studio-cover" data-action="preset" data-photo="' + photo.id + '" aria-pressed="' + (pressed ? "true" : "false") + '" aria-label="' + fmt.escapeHtml(photo.label) + '"><img src="' + fmt.photoSrc(photo.unsplash, 240) + '" alt=""></button>';
    }).join("");
    var publishLabel = story.submissionId ? "Approve &amp; Publish" : "Publish Story";
    var reject = story.submissionId
      ? '<button type="button" class="studio-btn studio-btn-quiet studio-btn-danger" data-action="ask-reject">Archive / Reject</button>'
      : "";
    root.innerHTML =
      '<div class="studio studio-editor">' +
        topBar('<a class="studio-text-link" href="' + withPreview("/admin/#" + (story.submissionId ? "submissions" : "stories")) + '">Back to queue</a>') +
        banner() +
        '<div class="studio-split">' +
          '<div class="studio-canvas">' +
            '<label class="studio-sr" for="story-title">Story title</label>' +
            '<input id="story-title" class="studio-title" data-field="title" placeholder="Story title" value="">' +
            '<label class="studio-sr" for="story-excerpt">Short excerpt</label>' +
            '<textarea id="story-excerpt" class="studio-excerpt-input" data-field="excerpt" rows="2" placeholder="Short excerpt"></textarea>' +
            '<div class="studio-toolbar" role="toolbar" aria-label="Formatting">' +
              '<button type="button" class="studio-tool" data-action="format" data-format="bold"><strong>B</strong></button>' +
              '<button type="button" class="studio-tool" data-action="format" data-format="italic"><em>I</em></button>' +
              '<button type="button" class="studio-tool" data-action="format" data-format="subheading">Subheading</button>' +
              '<button type="button" class="studio-tool" data-action="format" data-format="quote">Pull quote</button>' +
              '<button type="button" class="studio-tool" data-action="format" data-format="list">Bullet list</button>' +
              '<button type="button" class="studio-tool" data-action="insert-photo">Insert photo</button>' +
            "</div>" +
            '<input class="studio-sr" data-field="inline-file" type="file" accept="image/jpeg,image/png,image/webp">' +
            '<label class="studio-sr" for="story-body">Story</label>' +
            '<textarea id="story-body" class="studio-body" data-field="content" placeholder="Write the story…"></textarea>' +
            '<p class="studio-count" aria-live="polite"><span data-words>' + words + "</span> words · <span data-minutes>" + minutes + "</span> min read</p>" +
          "</div>" +
          '<aside class="studio-side">' +
            '<div class="studio-field"><span>Status</span><div class="studio-switch" role="group" aria-label="Status">' +
              '<button type="button" data-action="status" data-status="draft" aria-pressed="' + (story.status !== "published" ? "true" : "false") + '">Draft</button>' +
              '<button type="button" data-action="status" data-status="published" aria-pressed="' + (story.status === "published" ? "true" : "false") + '">Published</button>' +
            "</div></div>" +
            '<button type="button" class="studio-check" data-action="feature-edit" aria-pressed="' + (story.featured ? "true" : "false") + '"><span>Feature on Homepage</span><i></i></button>' +
            '<button type="button" class="studio-check" data-action="notify-readers" aria-pressed="' + (story.notifyReaders ? "true" : "false") + '"><span>Notify registered readers by email</span><i></i></button>' +
            (story.notified_at ? '<p class="studio-email">Readers were emailed for this story.</p>' : "") +
            '<label class="studio-field"><span>Category</span><select class="studio-select" data-field="category">' + categories + "</select></label>" +
            '<label class="studio-field"><span>Author display</span><input class="studio-input" data-field="author" ' + (story.anonymous ? "disabled" : "") + "></label>" +
            '<button type="button" class="studio-check" data-action="anonymous" aria-pressed="' + (story.anonymous ? "true" : "false") + '"><span>Publish as Anonymous</span><i></i></button>' +
            '<div class="studio-field"><span>Cover photo</span>' +
              '<button type="button" class="studio-upload" data-action="pick-cover">' +
                '<img class="studio-cover-preview" alt="" src="' + fmt.escapeHtml(shown) + '">' +
                '<span class="studio-upload-label">Upload cover photo</span>' +
              "</button>" +
              '<input class="studio-sr" data-field="cover-file" type="file" accept="image/jpeg,image/png,image/webp">' +
            "</div>" +
            '<div class="studio-field"><span>Choose from calm presets</span><div class="studio-covers">' + covers + "</div></div>" +
            '<label class="studio-field"><span>Photo description</span><input class="studio-input" data-field="caption" placeholder="Optional"></label>' +
            '<label class="studio-field"><span>Photo owner</span><input class="studio-input" data-field="credit" placeholder="Name of the photographer or illustrator"></label>' +
            (story.email ? '<p class="studio-email">Submitted from ' + fmt.escapeHtml(story.email) + "</p>" : "") +
            '<div class="studio-actions">' +
              '<button type="button" class="studio-btn studio-btn-stone" data-action="save" data-intent="draft">Save Draft</button>' +
              '<button type="button" class="studio-btn studio-btn-primary" data-action="save" data-intent="publish">' + publishLabel + "</button>" +
              reject +
            "</div>" +
          "</aside>" +
        "</div>" +
        dialogHtml() +
      "</div>";
    root.querySelector('[data-field="title"]').value = story.title;
    root.querySelector('[data-field="excerpt"]').value = story.excerpt;
    root.querySelector('[data-field="content"]').value = story.content;
    var author = root.querySelector('[data-field="author"]');
    author.value = story.anonymous ? "Anonymous" : story.author;
    var caption = root.querySelector('[data-field="caption"]');
    if (caption) caption.value = story.caption || "";
    var credit = root.querySelector('[data-field="credit"]');
    if (credit) credit.value = story.credit || "";
  }

  function updateCount() {
    var words = root.querySelector("[data-words]");
    var minutes = root.querySelector("[data-minutes]");
    if (!words || !minutes) return;
    words.textContent = String(F().wordCount(story.content));
    minutes.textContent = String(F().readingMinutes(story.content + " " + story.excerpt));
  }

  function formatSelection(kind) {
    var area = root.querySelector('[data-field="content"]');
    if (!area) return;
    var start = area.selectionStart;
    var end = area.selectionEnd;
    var value = area.value;
    var selected = value.slice(start, end);
    var next = value;
    var cursorStart = start;
    var cursorEnd = end;
    if (kind === "bold" || kind === "italic") {
      var token = kind === "bold" ? "**" : "*";
      var inner = selected || (kind === "bold" ? "bold" : "italic");
      next = value.slice(0, start) + token + inner + token + value.slice(end);
      cursorStart = start + token.length;
      cursorEnd = cursorStart + inner.length;
    } else {
      var prefix = kind === "subheading" ? "## " : kind === "quote" ? "> " : "- ";
      var block = (selected || (kind === "subheading" ? "Subheading" : kind === "quote" ? "A line worth keeping." : "List item"))
        .split("\n")
        .map(function (line) { return prefix + line.replace(/^(## |> |- )/, ""); })
        .join("\n");
      var lead = start > 0 && value.charAt(start - 1) !== "\n" ? "\n\n" : "";
      next = value.slice(0, start) + lead + block + value.slice(end);
      cursorStart = start + lead.length + prefix.length;
      cursorEnd = start + lead.length + block.length;
    }
    area.value = next;
    story.content = next;
    area.focus();
    area.setSelectionRange(cursorStart, cursorEnd);
    updateCount();
  }

  function categoryLabel(slug) {
    var found = F().CATEGORIES.filter(function (category) { return category.slug === slug; })[0];
    return found ? found.label : "Reflections";
  }

  function buildRecord(intent) {
    readCanvas();
    var fmt = F();
    if (!story.title.trim()) throw new Error("A title is required.");
    var status = intent === "publish" ? "published" : "draft";
    story.status = status;
    var excerpt = story.excerpt.trim() || fmt.plainExcerpt(story.content);
    var anonymous = story.anonymous;
    var author = anonymous ? "Anonymous" : (story.author.trim() || state.profileName || "Bloomly");
    var minutes = fmt.readingMinutes(story.content + " " + excerpt);
    var tags = fmt.withTags(story.tags, {
      featured: story.featured,
      anonymous: anonymous,
      submissionId: story.submissionId,
    });
    return {
      title: story.title.trim(),
      excerpt: excerpt,
      summary: excerpt,
      content: story.content,
      content_html: fmt.renderMarkdown(story.content),
      status: status,
      published: status === "published",
      category: categoryLabel(story.category),
      category_slug: story.category,
      author: author,
      tags: tags,
      read_time_minutes: minutes,
      content_type: "blog",
      featured: !!story.featured,
      author_anonymous: anonymous,
      cover_image_url: story.coverUrl || null,
      cover_image_caption: (story.caption || "").trim() || null,
      cover_image_credit: (story.credit || "").trim() || null,
      published_at: status === "published" ? (story.published_at || new Date().toISOString()) : story.published_at,
      updated_at: new Date().toISOString(),
    };
  }

  function writeRow(payload, id) {
    var body = Object.assign({}, payload);
    if (!state.columns) {
      delete body.featured;
      delete body.cover_theme;
      delete body.author_anonymous;
    }
    if (!state.creditColumn) delete body.cover_image_credit;
    if (!state.captionColumn) delete body.cover_image_caption;
    function attempt() {
      var query = id
        ? state.client.from("posts").update(body).eq("id", id).select("id").single()
        : state.client.from("posts").insert(body).select("id").single();
      return query.then(function (result) {
        if (!result.error) return result.data;
        var missing = /Could not find the '(\w+)' column/.exec(result.error.message) || /column "(\w+)" of relation/.exec(result.error.message);
        if (!missing || !Object.prototype.hasOwnProperty.call(body, missing[1])) throw result.error;
        delete body[missing[1]];
        return attempt();
      });
    }
    return attempt();
  }

  function clearOtherFeatured(keepId) {
    if (state.preview) {
      state.posts.forEach(function (post) {
        if (keepId && post.id === keepId) return;
        post.tags = (post.tags || []).filter(function (tag) { return tag !== "featured"; });
        post.featured = false;
      });
      return Promise.resolve();
    }
    return state.client
      .from("posts")
      .select("id, tags")
      .contains("tags", ["featured"])
      .then(function (result) {
        var rows = result.data || [];
        return rows.reduce(function (chain, row) {
          return chain.then(function () {
            if (keepId && row.id === keepId) return null;
            var tags = (row.tags || []).filter(function (tag) { return tag !== "featured"; });
            return writeRow({ tags: tags, featured: false, updated_at: new Date().toISOString() }, row.id);
          });
        }, Promise.resolve());
      });
  }

  function uniqueSlug(base, keepId) {
    var slug = base || "story";
    function candidate(n) { return n === 1 ? slug : slug + "-" + n; }
    function check(n) {
      if (n > 40) return Promise.resolve(slug + "-" + Date.now());
      var value = candidate(n);
      if (state.preview) {
        var clash = state.posts.some(function (post) { return post.slug === value && post.id !== keepId; });
        return clash ? check(n + 1) : Promise.resolve(value);
      }
      var query = state.client.from("posts").select("id").eq("slug", value);
      if (keepId) query = query.neq("id", keepId);
      return query.maybeSingle().then(function (result) {
        if (result.error && result.error.code !== "PGRST116") throw result.error;
        if (result.data) return check(n + 1);
        return value;
      });
    }
    return check(1);
  }

  function save(intent) {
    if (state.busy) return;
    var record;
    try {
      record = buildRecord(intent);
    } catch (err) {
      state.errors.posts = err.message;
      paint();
      return;
    }
    state.busy = true;
    state.errors = {};
    var keepId = story.id;
    var slugJob = story.slug && keepId
      ? Promise.resolve(story.slug)
      : uniqueSlug(F().slugify(record.title), keepId);
    slugJob.then(function (slug) {
      record.slug = slug;
      record.url = story.url && story.url.indexOf("/blog/") === 0 ? story.url : "/story/?slug=" + encodeURIComponent(slug);
      var featuredJob = record.featured || story.featured ? clearOtherFeatured(keepId) : Promise.resolve();
      if (intent !== "publish") record.featured = story.featured;
      var shouldMail = intent === "publish" && story.notifyReaders && !story.notified_at;
      if (shouldMail && state.preview) {
        record.notified_at = new Date().toISOString();
        story.notified_at = record.notified_at;
        story.notifyReaders = false;
      }
      return featuredJob.then(function () {
        if (state.preview) return savePreviewRecord(record, slug);
        return writeRow(record, keepId).then(function (saved) {
          return finishSubmission(intent).then(function () { return saved; });
        });
      }).then(function (saved) {
        if (!shouldMail) return saved;
        if (state.preview) {
          stashMailNotice("Story email skipped in local preview.");
          return saved;
        }
        return requestStoryEmail(saved.id).then(function (message) {
          stashMailNotice(message);
          return saved;
        });
      });
    }).then(function (saved) {
      state.busy = false;
      if (!state.preview) touchStories();
      if (intent === "publish") {
        location.href = withPreview("/admin/#stories");
        return;
      }
      story.id = saved.id;
      story.slug = record.slug;
      story.url = record.url;
      story.excerpt = record.excerpt;
      story.status = "draft";
      story.published_at = record.published_at;
      state.notice = "Draft saved.";
      if (saved.id && !new URLSearchParams(location.search).get("id")) {
        var nextUrl = "/admin/editor/?id=" + saved.id + (story.submissionId ? "&submission=" + encodeURIComponent(story.submissionId) : "");
        history.replaceState(null, "", withPreview(nextUrl));
      }
      paint();
    }).catch(function (err) {
      state.busy = false;
      state.errors.posts = err.message || "Could not save the story.";
      paint();
    });
  }

  function savePreviewRecord(record, slug) {
    var now = new Date().toISOString();
    if (story.id) {
      var existing = findPost(story.id);
      if (existing) Object.assign(existing, record, { slug: slug, id: story.id, updated_at: now });
    } else {
      story.id = Date.now();
      state.posts.unshift(Object.assign({ id: story.id, created_at: now }, record, { slug: slug }));
    }
    return finishSubmission(record.status === "published" ? "publish" : "draft").then(function () {
      writePreview();
      return { id: story.id };
    });
  }

  function finishSubmission(intent) {
    if (!story.submissionId) return Promise.resolve();
    if (intent !== "publish" && intent !== "reject") return Promise.resolve();
    var status = intent === "publish" ? "approved" : "declined";
    if (state.preview) {
      state.submissions = state.submissions.filter(function (row) { return row.id !== story.submissionId; });
      return Promise.resolve();
    }
    return state.client
      .from("story_submissions")
      .update({ status: status, reviewed_at: new Date().toISOString() })
      .eq("id", story.submissionId)
      .then(function (result) {
        if (result.error) throw result.error;
      });
  }

  function setFeatured(id, on) {
    var post = findPost(id);
    if (!post) return;
    state.busy = true;
    var tags = F().withTags(post.tags, {
      featured: on,
      cover: F().coverId(post),
      anonymous: F().isAnonymous(post),
      submissionId: (F().tagsOf(post).filter(function (tag) { return String(tag).indexOf("submission:") === 0; })[0] || "").replace("submission:", "") || null,
    });
    var job = (on ? clearOtherFeatured(post.id) : Promise.resolve()).then(function () {
      if (state.preview) {
        post.tags = tags;
        post.featured = on;
        writePreview();
        return null;
      }
      return writeRow({ tags: tags, featured: on, updated_at: new Date().toISOString() }, post.id).then(function () {
        return loadDesk();
      });
    });
    job.then(function () {
      state.busy = false;
      if (!state.preview) touchStories();
      state.notice = on
        ? (post.status === "published" ? "Homepage hero updated." : "Marked for the homepage. It appears there once the story is published.")
        : "Removed from the homepage hero.";
      paint();
    }).catch(function (err) {
      state.busy = false;
      state.errors.stories = err.message || "Could not update the homepage story.";
      paint();
    });
  }

  function touchStories() {
    try {
      localStorage.setItem("bloomly:stories-revision", String(Date.now()));
    } catch (err) { /* A private window can block storage. The next load still fetches with no-store. */ }
  }

  function removePost(id) {
    var job = state.preview
      ? Promise.resolve().then(function () {
          state.posts = state.posts.filter(function (post) { return post.id !== id; });
          writePreview();
        })
      : state.client.from("posts").delete().eq("id", id).then(function (result) {
          if (result.error) throw result.error;
          return loadDesk();
        });
    return job.then(function () {
      if (!state.preview) touchStories();
      state.notice = "Story deleted.";
      state.dialog = null;
      paint();
    });
  }

  function moderateComment(id, action) {
    var job;
    if (state.preview) {
      state.comments = state.comments.filter(function (comment) { return comment.id !== id; });
      writePreview();
      job = Promise.resolve();
    } else if (action === "approve") {
      job = state.client.from("comments").update({ status: "visible" }).eq("id", id).then(function (result) {
        if (result.error) throw result.error;
        return loadDesk();
      });
    } else {
      job = state.client.from("comments").delete().eq("id", id).then(function (result) {
        if (result.error) throw result.error;
        return loadDesk();
      });
    }
    job.then(function () {
      state.notice = action === "approve" ? "Comment approved." : "Comment deleted.";
      paint();
    }).catch(function (err) {
      state.errors.comments = err.message || "Could not update the comment.";
      paint();
    });
  }

  function onClick(event) {
    var el = event.target.closest("[data-action]");
    if (!el || !root.contains(el)) return;
    var action = el.getAttribute("data-action");
    if (action === "tab") {
      state.tab = el.getAttribute("data-tab");
      history.replaceState(null, "", withPreview("/admin/#" + state.tab));
      paint();
      return;
    }
    if (action === "format") {
      event.preventDefault();
      formatSelection(el.getAttribute("data-format"));
      return;
    }
    if (action === "status") {
      story.status = el.getAttribute("data-status");
      root.querySelectorAll("[data-action=status]").forEach(function (button) {
        button.setAttribute("aria-pressed", button === el ? "true" : "false");
      });
      return;
    }
    if (action === "feature-edit") {
      story.featured = !story.featured;
      el.setAttribute("aria-pressed", story.featured ? "true" : "false");
      return;
    }
    if (action === "notify-readers") {
      story.notifyReaders = !story.notifyReaders;
      el.setAttribute("aria-pressed", story.notifyReaders ? "true" : "false");
      return;
    }
    if (action === "anonymous") {
      readCanvas();
      story.anonymous = !story.anonymous;
      if (!story.anonymous && story.author === "Anonymous") story.author = state.profileName || "";
      paint();
      return;
    }
    if (action === "preset") {
      readCanvas();
      var photo = F().photoById(el.getAttribute("data-photo"));
      if (!photo) return;
      story.coverUrl = F().photoSrc(photo.unsplash, 1600);
      if (!story.caption) story.caption = photo.credit;
      var captionInput = root.querySelector('[data-field="caption"]');
      if (captionInput) captionInput.value = story.caption;
      paint();
      return;
    }
    if (action === "pick-cover") {
      var coverInput = root.querySelector('[data-field="cover-file"]');
      if (coverInput && event.target !== coverInput) coverInput.click();
      return;
    }
    if (action === "insert-photo") {
      readCanvas();
      var area = root.querySelector('[data-field="content"]');
      insertAt.start = area ? area.selectionStart : story.content.length;
      insertAt.end = area ? area.selectionEnd : insertAt.start;
      var inlineInput = root.querySelector('[data-field="inline-file"]');
      if (inlineInput) inlineInput.click();
      return;
    }
    if (action === "save") {
      save(el.getAttribute("data-intent"));
      return;
    }
    if (action === "feature") {
      var current = el.getAttribute("aria-pressed") === "true";
      setFeatured(Number(el.getAttribute("data-id")), !current);
      return;
    }
    if (action === "ask-delete") {
      var post = findPost(el.getAttribute("data-id"));
      state.dialog = {
        kind: "delete",
        id: post && post.id,
        title: post && post.title,
        staticPage: post && String(post.url || "").indexOf("/blog/") === 0,
      };
      paint();
      return;
    }
    if (action === "ask-reject") {
      readCanvas();
      state.dialog = { kind: "reject", id: story.submissionId, title: story.title };
      paint();
      return;
    }
    if (action === "close-dialog") {
      state.dialog = null;
      paint();
      return;
    }
    if (action === "confirm-dialog" && state.dialog) {
      var dialog = state.dialog;
      state.dialog = null;
      if (dialog.kind === "delete") {
        removePost(dialog.id).catch(function (err) {
          state.errors.stories = err.message || "Could not delete the story.";
          paint();
        });
      } else {
        story.submissionId = dialog.id;
        finishSubmission("reject").then(function () {
          if (state.preview) writePreview();
          location.href = withPreview("/admin/#submissions");
        }).catch(function (err) {
          state.errors.posts = err.message || "Could not archive the submission.";
          paint();
        });
      }
      return;
    }
    if (action === "approve-comment") {
      moderateComment(Number(el.getAttribute("data-id")), "approve");
      return;
    }
    if (action === "delete-comment") {
      moderateComment(Number(el.getAttribute("data-id")), "delete");
      return;
    }
    if (action === "sign-out") {
      if (state.preview) {
        location.href = "/";
        return;
      }
      var client = state.client;
      (client ? client.auth.signOut() : Promise.resolve()).finally(function () {
        location.href = "/login/";
      });
    }
  }

  function onInput(event) {
    var field = event.target.getAttribute && event.target.getAttribute("data-field");
    if (!field) return;
    if (field === "cover-file" || field === "inline-file") {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      if (field === "cover-file") uploadCover(file);
      else uploadInline(file);
      return;
    }
    story[field] = event.target.value;
    if (field === "content" || field === "excerpt") updateCount();
  }

  function uploadCover(file) {
    readCanvas();
    uploadImage(file, "covers").then(function (url) {
      story.coverUrl = url;
      state.notice = "Cover photo ready.";
      state.errors.posts = "";
      paint();
    }).catch(function (err) {
      state.errors.posts = err.message || "Could not upload that photo.";
      paint();
    });
  }

  function uploadInline(file) {
    var start = insertAt.start;
    var end = insertAt.end;
    uploadImage(file, "inline").then(function (url) {
      var markdown = '![](' + url + ')';
      var value = story.content;
      var lead = start > 0 && value.charAt(start - 1) !== "\n" ? "\n\n" : "";
      story.content = value.slice(0, start) + lead + markdown + "\n\n" + value.slice(end);
      state.notice = "Photo inserted.";
      state.errors.posts = "";
      paint();
    }).catch(function (err) {
      state.errors.posts = err.message || "Could not upload that photo.";
      paint();
    });
  }

  function uploadImage(file, folder) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return Promise.reject(new Error("Use a JPG, PNG, or WebP image."));
    }
    if (file.size > 8 * 1024 * 1024) {
      return Promise.reject(new Error("Choose a photo under 8 MB."));
    }
    if (state.preview || !state.client) {
      return Promise.resolve(URL.createObjectURL(file));
    }
    var ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    var path = folder + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    return state.client.storage.from("blog-images").upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    }).then(function (result) {
      if (result.error) throw result.error;
      return state.client.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
    });
  }

  if (root) {
    root.addEventListener("dragover", function (event) {
      if (!event.target.closest(".studio-upload")) return;
      event.preventDefault();
      event.target.closest(".studio-upload").classList.add("is-drag");
    });
    root.addEventListener("dragleave", function (event) {
      var zone = event.target.closest && event.target.closest(".studio-upload");
      if (zone) zone.classList.remove("is-drag");
    });
    root.addEventListener("drop", function (event) {
      var zone = event.target.closest && event.target.closest(".studio-upload");
      if (!zone) return;
      event.preventDefault();
      zone.classList.remove("is-drag");
      var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) uploadCover(file);
    });
    root.addEventListener("mousedown", function (event) {
      if (event.target.closest("[data-action=format], [data-action=insert-photo]")) event.preventDefault();
    });
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onInput);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.dialog) {
        state.dialog = null;
        paint();
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
