/**
 * Bloomly auth nav: adds Login / Account / Admin / profile chip to every page navbar
 * and exposes window.BloomlyAuth for likes/comments gating.
 */
(function () {
  "use strict";

  const AUTH_STORAGE_KEY = "sb-xmhyjttyarskimsxcfhl-auth-token";
  const NAV_HINT_KEY = "bloomly:nav-hint";
  const SUPABASE_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";

  const state = {
    ready: false,
    user: null,
    profile: null,
    client: null,
  };

  function helpers() {
    return window.BloomlyProfile || null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const base = src.split("?")[0];
      if (base.indexOf("supabase") !== -1 && window.supabase && window.supabase.createClient) {
        resolve();
        return;
      }
      if (base.indexOf("profile-helpers") !== -1 && window.BloomlyProfile) {
        resolve();
        return;
      }
      const existing = document.querySelector(`script[src^="${base}"]`);
      if (existing) {
        if (existing.getAttribute("data-loaded") === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load " + src)), { once: true });
        return;
      }
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = () => {
        el.setAttribute("data-loaded", "true");
        resolve();
      };
      el.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(el);
    });
  }

  async function ensureHelpers() {
    if (helpers()) return helpers();
    await loadScript("/public/profile-helpers.js?v=20260804c");
    return helpers();
  }

  async function ensureClient() {
    if (state.client) return state.client;
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js");
    }
    state.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        fetch: (input, init) => fetch(input, Object.assign({}, init, { cache: "no-store" })),
      },
    });
    return state.client;
  }

  async function refreshSession() {
    await ensureHelpers();
    const client = await ensureClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    state.user = user || null;
    state.profile = null;

    if (user) {
      const { data } = await client
        .from("profiles")
        .select("id, email, display_name, role, username, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      const h = helpers();
      const fallbackUsername =
        "user_" + String(user.id).replace(/-/g, "").slice(0, 8);
      state.profile = data || {
        id: user.id,
        email: user.email,
        display_name: (user.email || "").split("@")[0],
        username: fallbackUsername,
        avatar_url: null,
        role: "user",
      };
      if (h && !state.profile.username) {
        state.profile.username = fallbackUsername;
      }
    }

    state.ready = true;
    if (!state.user) {
      try { localStorage.removeItem(NAV_HINT_KEY); } catch (err) { /* private mode */ }
    }
    renderNav();
    maybeSoftPromptSetup();
    document.dispatchEvent(new CustomEvent("bloomly:auth", { detail: { ...state } }));
    return state;
  }

  function loginUrl() {
    const next = window.location.pathname + window.location.search + window.location.hash;
    return "/login/?next=" + encodeURIComponent(next || "/");
  }

  function ensureInstagramSignIn() {
    if (window.BloomlyInstagramSignIn) return;
    if (document.querySelector("script[data-bloomly-ig-signin]")) return;
    const script = document.createElement("script");
    script.src = "/public/instagram-signin.js?v=20261224ig";
    script.defer = true;
    script.setAttribute("data-bloomly-ig-signin", "true");
    document.head.appendChild(script);
  }

  function isInstagramBrowser() {
    return /Instagram/i.test(navigator.userAgent || "");
  }

  function isLoginHref(href) {
    if (!href) return false;
    try {
      const url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return false;
      const path = url.pathname.replace(/\/+$/, "") || "/";
      return path === "/login";
    } catch (err) {
      return false;
    }
  }

  function showInstagramPrompt() {
    if (window.BloomlyInstagramSignIn && typeof window.BloomlyInstagramSignIn.show === "function") {
      window.BloomlyInstagramSignIn.show();
      return;
    }
    ensureInstagramSignIn();
    const script = document.querySelector("script[data-bloomly-ig-signin]");
    if (!script) return;
    script.addEventListener(
      "load",
      () => window.BloomlyInstagramSignIn?.show(),
      { once: true }
    );
  }

  function promptInstagramSignIn() {
    if (!isInstagramBrowser()) return false;
    showInstagramPrompt();
    return true;
  }

  function onInstagramLoginClick(event) {
    if (!isInstagramBrowser()) return;
    if (event.defaultPrevented) return;
    if (event.button && event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const node = event.target;
    if (!node || typeof node.closest !== "function") return;
    const link = node.closest("a[href]");
    if (!link || !isLoginHref(link.getAttribute("href"))) return;
    event.preventDefault();
    event.stopPropagation();
    showInstagramPrompt();
  }

  function onProfileSetupPage() {
    return window.location.pathname.indexOf("/profile-setup") === 0;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readStoredSessionUser() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.user) return parsed.user;
      if (parsed && parsed.currentSession && parsed.currentSession.user) return parsed.currentSession.user;
      return { id: "" };
    } catch (err) {
      return null;
    }
  }

  function readHint() {
    try {
      const hint = JSON.parse(localStorage.getItem(NAV_HINT_KEY) || "null");
      return hint && typeof hint === "object" ? hint : null;
    } catch (err) {
      return null;
    }
  }

  function writeHint(profile, user) {
    const h = helpers();
    const hint = {
      id: user && user.id ? user.id : "",
      admin: profile?.role === "admin",
      name: h ? h.displayName(profile, user) : "Account",
      avatar: profile?.avatar_url || "",
      setup: h ? h.needsProfileSetup(profile) : false,
    };
    const navAuth = document.getElementById("navAuth");
    if (navAuth) {
      const width = Math.ceil(navAuth.getBoundingClientRect().width);
      if (width > 0) hint.width = width;
    }
    try {
      localStorage.setItem(NAV_HINT_KEY, JSON.stringify(hint));
    } catch (err) { /* private mode */ }
    if (hint.width) {
      document.documentElement.style.setProperty("--bloomly-auth-slot", hint.width + "px");
    }
  }

  function holdAuthSlot(hint) {
    document.documentElement.classList.add("bloomly-auth-pending");
    if (hint && hint.admin) document.documentElement.classList.add("bloomly-auth-admin");
    if (hint && hint.width) {
      document.documentElement.style.setProperty("--bloomly-auth-slot", hint.width + "px");
    }
  }

  function renderNav() {
    const navAuth = document.getElementById("navAuth");
    const navLinks = document.getElementById("navLinks");
    const mount = navAuth || navLinks;
    if (!mount) return;
    const h = helpers();

    mount.querySelectorAll("[data-bloomly-auth-item]").forEach((el) => el.remove());

    const makeItem = (html) => {
      const el = navAuth ? document.createElement("span") : document.createElement("li");
      el.setAttribute("data-bloomly-auth-item", "true");
      el.innerHTML = html;
      return el;
    };

    const paintAccount = (profile, user) => {
      const isAdmin = profile?.role === "admin";
      const needsSetup = h ? h.needsProfileSetup(profile) : false;
      const name = h ? h.displayName(profile, user) : (profile?.display_name || "Account");
      const avatarUrl = profile?.avatar_url || "";
      const initial = h ? h.initials(name) : "A";
      if (isAdmin) {
        mount.appendChild(makeItem('<a class="nav-auth-link" href="/admin/">Admin</a>'));
      }
      if (needsSetup && h) {
        mount.appendChild(
          makeItem(
            `<a class="nav-auth-link nav-auth-setup" href="${h.setupUrl("/account/")}">Finish profile</a>`
          )
        );
      }
      const accountHref = needsSetup && h ? h.setupUrl("/account/") : "/account/";
      const settingsHref = h ? h.setupUrl("/account/") : "/profile-setup/?next=/account/";
      const chipHtml = `
      <div class="nav-auth-menu-wrap">
        <button type="button" class="nav-auth-chip nav-auth-menu-toggle" aria-expanded="false" aria-haspopup="true" aria-label="Account menu for ${escapeHtml(name)}">
          <span class="bloomly-avatar bloomly-avatar--nav ${avatarUrl ? "" : "bloomly-avatar--initials"}" data-nav-avatar>
            ${
              avatarUrl
                ? `<img class="bloomly-avatar-img" src="${escapeHtml(avatarUrl)}" alt="" />`
                : escapeHtml(initial)
            }
          </span>
          <span class="nav-auth-chip-name">${escapeHtml(name)}</span>
        </button>
        <div class="nav-auth-menu" role="menu">
          <a role="menuitem" href="${accountHref}">Profile</a>
          <a role="menuitem" href="${settingsHref}">Settings</a>
          <button type="button" role="menuitem" data-bloomly-logout>Log out</button>
        </div>
      </div>`;
      mount.appendChild(makeItem(chipHtml));
    };

    if (!state.ready) {
      const stored = readStoredSessionUser();
      if (stored) {
        const hint = readHint();
        holdAuthSlot(hint);
        if (hint && (!stored.id || !hint.id || hint.id === stored.id)) {
          paintAccount(
            {
              role: hint.admin ? "admin" : "user",
              avatar_url: hint.avatar || "",
              display_name: hint.name || "Account",
              username: hint.name || "",
            },
            stored.id ? stored : null
          );
        } else {
          mount.appendChild(makeItem('<span class="nav-auth-pending" aria-hidden="true"></span>'));
        }
        return;
      }
    }

    if (!state.user) {
      document.documentElement.classList.remove("bloomly-auth-pending", "bloomly-auth-in", "bloomly-auth-admin");
      document.documentElement.style.removeProperty("--bloomly-auth-slot");
      mount.appendChild(
        makeItem(`<a class="nav-auth-link nav-auth-login" href="${loginUrl()}">Log in</a>`)
      );
      return;
    }

    document.documentElement.classList.remove("bloomly-auth-pending");
    document.documentElement.classList.add("bloomly-auth-in");
    if (state.profile?.role === "admin") document.documentElement.classList.add("bloomly-auth-admin");
    else document.documentElement.classList.remove("bloomly-auth-admin");
    paintAccount(state.profile, state.user);
    writeHint(state.profile, state.user);
  }

  /**
   * Soft prompt only: never hard-redirect every page (avoids loops).
   * Incomplete profiles get a nav CTA; member actions call requireCompleteProfile().
   */
  function maybeSoftPromptSetup() {
    /* intentionally no hard redirect here */
  }

  async function requireUser(options) {
    const opts = options || {};
    await refreshSession();
    if (state.user) {
      if (opts.requireCompleteProfile !== false) {
        const complete = await requireCompleteProfile({ silent: opts.silent });
        if (!complete) return null;
      }
      return state;
    }

    const message = opts.message || "Log in to like posts and leave comments.";
    if (opts.silent) return null;

    if (promptInstagramSignIn()) {
      return null;
    }

    const go = window.confirm(message + "\n\nContinue to log in?");
    if (go) {
      window.location.href = loginUrl();
    }
    return null;
  }

  /**
   * Gate likes/comments/account actions until a real username is set.
   * Leaving /profile-setup via "Not now" sets a defer flag so we don't loop,
   * but member actions still send the user back to setup.
   */
  async function requireCompleteProfile(options) {
    const opts = options || {};
    await ensureHelpers();
    const h = helpers();
    if (!state.user || !h) return state;
    if (onProfileSetupPage()) return state;
    if (!h.needsProfileSetup(state.profile)) return state;

    if (opts.silent) return null;

    window.location.href = h.setupUrl(
      window.location.pathname + window.location.search + window.location.hash
    );
    return null;
  }

  window.BloomlyAuth = {
    getState: () => state,
    refresh: refreshSession,
    requireUser,
    requireCompleteProfile,
    loginUrl,
    isAdmin: () => state.profile?.role === "admin",
    getClient: ensureClient,
    needsProfileSetup: () => {
      const h = helpers();
      return Boolean(h && state.profile && h.needsProfileSetup(state.profile));
    },
  };

  function ensureProfileStyles() {
    if (document.querySelector('link[data-bloomly-profile-ui]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/public/profile-ui.css?v=20260804c";
    link.setAttribute("data-bloomly-profile-ui", "true");
    document.head.appendChild(link);
  }

  function init() {
    ensureProfileStyles();
    ensureInstagramSignIn();
    document.addEventListener("click", onInstagramLoginClick, true);
    renderNav();
    document.addEventListener("click", (event) => {
      const toggle = event.target.closest(".nav-auth-menu-toggle");
      const wrap = event.target.closest(".nav-auth-menu-wrap");
      document.querySelectorAll(".nav-auth-menu-wrap.is-open").forEach((node) => {
        if (node !== wrap) {
          node.classList.remove("is-open");
          const btn = node.querySelector(".nav-auth-menu-toggle");
          if (btn) btn.setAttribute("aria-expanded", "false");
        }
      });
      if (toggle && wrap) {
        const open = !wrap.classList.contains("is-open");
        wrap.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        return;
      }
      const logout = event.target.closest("[data-bloomly-logout]");
      if (logout) {
        event.preventDefault();
        ensureClient().then((client) => client.auth.signOut()).finally(() => {
          try { localStorage.removeItem(NAV_HINT_KEY); } catch (err) {}
          window.location.href = "/";
        });
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      document.querySelectorAll(".nav-auth-menu-wrap.is-open").forEach((node) => {
        node.classList.remove("is-open");
        const btn = node.querySelector(".nav-auth-menu-toggle");
        if (btn) btn.setAttribute("aria-expanded", "false");
      });
    });
    ensureHelpers()
      .then(() => refreshSession())
      .catch((err) => {
        console.warn("Bloomly auth init failed", err);
        renderNav();
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
