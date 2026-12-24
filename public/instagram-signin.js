/**
 * Instagram in-app browser: keep public pages open, and only interrupt Log in.
 * Loaded from auth-nav.js on the static site, and from the Next login export.
 */
(function () {
  "use strict";

  if (window.BloomlyInstagramSignIn) return;

  var STYLE_HREF = "/public/instagram-signin.css?v=20261224ig";
  var overlay = null;
  var lastFocus = null;

  function isInstagram() {
    return /Instagram/i.test(navigator.userAgent || "");
  }

  function isLoginPath(pathname) {
    var path = String(pathname || "/").replace(/\/+$/, "") || "/";
    return path === "/login";
  }

  function isLoginHref(href) {
    if (!href) return false;
    try {
      var url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return false;
      return isLoginPath(url.pathname);
    } catch (err) {
      return false;
    }
  }

  function currentUrl() {
    return window.location.href;
  }

  function androidIntentUrl(href) {
    var url = new URL(href);
    var scheme = url.protocol.replace(":", "") || "https";
    return (
      "intent://" +
      url.host +
      url.pathname +
      url.search +
      url.hash +
      "#Intent;scheme=" +
      scheme +
      ";action=android.intent.action.VIEW;end"
    );
  }

  function ensureStyles() {
    if (document.querySelector("link[data-bloomly-ig-signin]")) return;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = STYLE_HREF;
    link.setAttribute("data-bloomly-ig-signin", "true");
    document.head.appendChild(link);
  }

  function copyCurrentUrl(statusEl) {
    var value = currentUrl();
    function done(ok) {
      if (!statusEl) return;
      statusEl.textContent = ok ? "Link copied." : "Copy this page’s address from the bar.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(
        function () {
          done(true);
        },
        function () {
          fallbackCopy(value, done);
        }
      );
      return;
    }
    fallbackCopy(value, done);
  }

  function fallbackCopy(value, done) {
    try {
      var input = document.createElement("textarea");
      input.value = value;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.left = "-9999px";
      document.body.appendChild(input);
      input.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(input);
      done(Boolean(ok));
    } catch (err) {
      done(false);
    }
  }

  function closeMobileMenu() {
    var menu = document.getElementById("navMenu");
    var links = document.getElementById("navLinks");
    var toggle = document.getElementById("mobileMenuToggle");
    if (menu) menu.classList.remove("active");
    if (links && links !== menu) links.classList.remove("active");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }

  function closePrompt() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.classList.remove("bloomly-ig-open");
    document.removeEventListener("keydown", onKeydown);
    if (lastFocus && typeof lastFocus.focus === "function") {
      try {
        lastFocus.focus();
      } catch (err) {
        /* ignore */
      }
    }
    lastFocus = null;
  }

  function onKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePrompt();
    }
  }

  function showPrompt() {
    if (!isInstagram()) return false;
    ensureStyles();
    if (overlay) return true;

    closeMobileMenu();
    lastFocus = document.activeElement;
    overlay = document.createElement("div");
    overlay.className = "bloomly-ig-overlay";
    overlay.setAttribute("data-bloomly-ig-prompt", "true");
    overlay.innerHTML =
      '<div class="bloomly-ig-dialog" role="dialog" aria-modal="true" aria-labelledby="bloomly-ig-title">' +
      '<p class="bloomly-ig-kicker">Bloomly</p>' +
      '<h2 id="bloomly-ig-title">To sign in, open Bloomly in your browser</h2>' +
      "<p>Instagram’s browser cannot finish sign-in. Open this page in Chrome or Safari, then tap Log in again.</p>" +
      '<div class="bloomly-ig-actions">' +
      '<button type="button" class="bloomly-ig-btn bloomly-ig-btn-primary" data-bloomly-ig-android>Open in browser</button>' +
      '<p>On iPhone, tap ••• and choose Open in browser.</p>' +
      '<button type="button" class="bloomly-ig-btn bloomly-ig-btn-secondary" data-bloomly-ig-copy>Copy link</button>' +
      '<button type="button" class="bloomly-ig-btn bloomly-ig-btn-text" data-bloomly-ig-close>Keep browsing</button>' +
      "</div>" +
      '<p class="bloomly-ig-status" data-bloomly-ig-status aria-live="polite"></p>' +
      "</div>";

    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) closePrompt();
    });

    var androidBtn = overlay.querySelector("[data-bloomly-ig-android]");
    var copyBtn = overlay.querySelector("[data-bloomly-ig-copy]");
    var closeBtn = overlay.querySelector("[data-bloomly-ig-close]");
    var statusEl = overlay.querySelector("[data-bloomly-ig-status]");
    if (androidBtn) {
      androidBtn.addEventListener("click", function () {
        window.location.href = androidIntentUrl(currentUrl());
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyCurrentUrl(statusEl);
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closePrompt);
    }

    document.body.appendChild(overlay);
    document.body.classList.add("bloomly-ig-open");
    document.addEventListener("keydown", onKeydown);
    var dialog = overlay.querySelector(".bloomly-ig-dialog");
    if (dialog) {
      dialog.setAttribute("tabindex", "-1");
      dialog.focus();
    }
    return true;
  }

  function onClick(event) {
    if (!isInstagram()) return;
    if (event.defaultPrevented) return;
    if (event.button && event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var node = event.target;
    if (!node || !node.closest) return;
    var link = node.closest("a[href]");
    if (!link) return;
    if (!isLoginHref(link.getAttribute("href"))) return;
    event.preventDefault();
    event.stopPropagation();
    showPrompt();
  }

  function maybePromptLoginPage() {
    if (!isInstagram()) return;
    if (!isLoginPath(window.location.pathname)) return;
    showPrompt();
  }

  document.addEventListener("click", onClick, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", maybePromptLoginPage);
  } else {
    maybePromptLoginPage();
  }

  window.BloomlyInstagramSignIn = {
    isInstagram: isInstagram,
    show: showPrompt,
    close: closePrompt,
    isLoginHref: isLoginHref,
  };
})();
