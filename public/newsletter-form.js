/**
 * Single-field signup. Posts to the existing subscribe-newsletter function.
 */
(function () {
  "use strict";

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function whenAuth() {
    return new Promise(function (resolve) {
      if (window.BloomlyAuth && typeof window.BloomlyAuth.getClient === "function") {
        resolve(window.BloomlyAuth);
        return;
      }
      var done = false;
      function finish(auth) {
        if (done) return;
        done = true;
        resolve(auth || null);
      }
      document.addEventListener("bloomly:auth", function () {
        finish(window.BloomlyAuth || null);
      }, { once: true });
      window.setTimeout(function () {
        finish(window.BloomlyAuth || null);
      }, 8000);
    });
  }

  function setMessage(form, text) {
    var el = form.querySelector("[data-newsletter-message]");
    if (el) el.textContent = text || "";
  }

  function thanks(status) {
    var target = status === "already_subscribed" ? "/subscribe/thanks/?already=1" : "/subscribe/thanks/";
    window.location.assign(target);
  }

  function duplicate(error) {
    if (!error) return false;
    var message = String(error.message || "").toLowerCase();
    return error.code === "23505" || message.indexOf("duplicate") !== -1 || message.indexOf("unique") !== -1;
  }

  function bind(form) {
    if (form.dataset.newsletterBound === "true") return;
    form.dataset.newsletterBound = "true";
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (form.dataset.submitting === "true") return;
      var input = form.querySelector('input[name="email"]');
      var email = String((input && input.value) || "").trim().toLowerCase();
      if (!isValidEmail(email)) {
        setMessage(form, "Please enter a valid email address.");
        if (input) input.focus();
        return;
      }
      var button = form.querySelector('button[type="submit"]');
      form.dataset.submitting = "true";
      if (button) button.disabled = true;
      setMessage(form, "");
      whenAuth().then(function (auth) {
        if (!auth || typeof auth.getClient !== "function") throw new Error("Signup is not ready.");
        return auth.getClient();
      }).then(function (client) {
        return client.functions.invoke("subscribe-newsletter", { body: { email: email } }).then(function (result) {
          if (!result.error && result.data && result.data.status) return result.data;
          return client.from("subscribers").insert({ email: email }).then(function (insertResult) {
            if (!insertResult.error) return { status: "subscribed" };
            if (duplicate(insertResult.error)) return { status: "already_subscribed" };
            throw insertResult.error;
          });
        });
      }).then(function (data) {
        if (data && (data.status === "subscribed" || data.status === "already_subscribed")) {
          thanks(data.status);
          return;
        }
        setMessage(form, "Subscription failed. Please try again.");
      }).catch(function () {
        setMessage(form, "Subscription failed. Please try again.");
      }).then(function () {
        form.dataset.submitting = "false";
        if (button) button.disabled = false;
      });
    });
  }

  function boot() {
    var forms = document.querySelectorAll("[data-newsletter-form]");
    for (var i = 0; i < forms.length; i += 1) bind(forms[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
