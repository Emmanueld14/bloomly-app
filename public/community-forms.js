/**
 * Share-a-story and get-involved forms.
 * Writes only through the anon key. Rows stay private until an admin reviews them.
 */
(function () {
  "use strict";

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function messageEl(form) {
    return form.querySelector("[data-form-message]");
  }

  function setMessage(form, text, kind) {
    const el = messageEl(form);
    if (!el) return;
    el.textContent = text;
    el.className = "form-message" + (kind ? " is-" + kind : "");
  }

  function field(form, name) {
    const el = form.elements.namedItem(name);
    if (!el || !("value" in el)) return "";
    return String(el.value || "").trim();
  }

  function checked(form, name) {
    const el = form.elements.namedItem(name);
    return Boolean(el && "checked" in el && el.checked);
  }

  async function client() {
    const started = Date.now();
    while (!window.BloomlyAuth && Date.now() - started < 4000) {
      await new Promise((resolve) => window.setTimeout(resolve, 50));
    }
    if (!window.BloomlyAuth) {
      throw new Error("Bloomly could not connect just now. Refresh the page and try again.");
    }
    return window.BloomlyAuth.getClient();
  }

  function setBusy(form, busy) {
    const button = form.querySelector("[type='submit']");
    if (!button) return;
    button.disabled = busy;
    button.setAttribute("aria-busy", busy ? "true" : "false");
    if (!button.dataset.label) button.dataset.label = button.textContent || "";
    button.textContent = busy ? "Sending…" : button.dataset.label;
  }

  async function submitStory(form) {
    const anonymous = checked(form, "anonymous");
    const authorName = field(form, "author_name");
    const email = field(form, "email");
    const title = field(form, "title");
    const body = field(form, "body");
    const consent = checked(form, "consent");

    if (title.length < 3 || title.length > 140) {
      setMessage(form, "Add a title between 3 and 140 characters.", "error");
      return;
    }
    if (body.length < 40 || body.length > 8000) {
      setMessage(form, "Tell a little more — the story needs at least 40 characters, and at most 8,000.", "error");
      return;
    }
    if (!anonymous && (authorName.length < 2 || authorName.length > 80)) {
      setMessage(form, "Add the name you want published, or choose to stay anonymous.", "error");
      return;
    }
    if (email && !EMAIL_RE.test(email)) {
      setMessage(form, "That email address does not look complete.", "error");
      return;
    }
    if (!consent) {
      setMessage(form, "Please confirm that Bloomly may review this story before anything is published.", "error");
      return;
    }

    setBusy(form, true);
    setMessage(form, "");
    try {
      const supabase = await client();
      const { error } = await supabase.from("story_submissions").insert({
        title,
        body,
        is_anonymous: anonymous,
        author_name: anonymous ? null : authorName,
        email: email || null,
        consent: true,
        status: "pending",
      });
      if (error) throw error;
      form.reset();
      const anonymousBox = form.elements.namedItem("anonymous");
      if (anonymousBox && "checked" in anonymousBox) anonymousBox.checked = false;
      syncAuthorField(form);
      setMessage(
        form,
        "Thank you. Your story is with the Bloomly team and is not public yet. We only publish a story after it has been read.",
        "success"
      );
    } catch (err) {
      const detail = err && err.message ? err.message : "Something went wrong.";
      setMessage(form, "We could not save your story. " + detail, "error");
    } finally {
      setBusy(form, false);
    }
  }

  async function submitMessage(form) {
    const kind = form.getAttribute("data-message-kind") || "";
    const name = field(form, "name");
    const email = field(form, "email");
    const subject = field(form, "subject");
    const message = field(form, "message");

    if (!["feedback", "writer", "volunteer", "programme"].includes(kind)) {
      setMessage(form, "This form is not configured correctly.", "error");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setMessage(form, "Add an email address so we can reply.", "error");
      return;
    }
    const nameRequired = kind !== "feedback";
    if (nameRequired && (name.length < 2 || name.length > 80)) {
      setMessage(form, "Add your name (2–80 characters).", "error");
      return;
    }
    if (!nameRequired && name && (name.length < 2 || name.length > 80)) {
      setMessage(form, "Use a name between 2 and 80 characters, or leave it blank.", "error");
      return;
    }
    if (kind === "programme" && (subject.length < 2 || subject.length > 120)) {
      setMessage(form, "Choose the programme you want to hear about.", "error");
      return;
    }
    if (subject && (subject.length < 2 || subject.length > 120)) {
      setMessage(form, "Shorten that subject to 120 characters or fewer.", "error");
      return;
    }
    if (message.length < 10 || message.length > 4000) {
      setMessage(form, "Write at least a sentence (10 characters), and keep it under 4,000.", "error");
      return;
    }

    setBusy(form, true);
    setMessage(form, "");
    try {
      const supabase = await supabaseClient();
      const { error } = await supabase.from("community_messages").insert({
        kind,
        name: name || null,
        email,
        subject: subject || null,
        message,
        status: "new",
      });
      if (error) throw error;
      form.reset();
      const success = form.getAttribute("data-success") || "Thank you. We have your note and will read it.";
      setMessage(form, success, "success");
    } catch (err) {
      const detail = err && err.message ? err.message : "Something went wrong.";
      setMessage(form, "We could not send that. " + detail, "error");
    } finally {
      setBusy(form, false);
    }
  }

  function supabaseClient() {
    return client();
  }

  function syncAuthorField(form) {
    const anonymous = checked(form, "anonymous");
    const nameInput = form.querySelector("[name='author_name']");
    const nameWrap = form.querySelector("[data-author-name]");
    if (nameInput) {
      nameInput.required = !anonymous;
      nameInput.disabled = anonymous;
      if (anonymous) nameInput.value = "";
    }
    if (nameWrap) nameWrap.hidden = anonymous;
  }

  function initStory(form) {
    syncAuthorField(form);
    form.addEventListener("change", (event) => {
      if (event.target && event.target.name === "anonymous") syncAuthorField(form);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (form.querySelector("[type='submit']")?.disabled) return;
      void submitStory(form);
    });
  }

  function initMessage(form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (form.querySelector("[type='submit']")?.disabled) return;
      void submitMessage(form);
    });
  }

  function init() {
    document.querySelectorAll("[data-story-form]").forEach(initStory);
    document.querySelectorAll("[data-community-form]").forEach(initMessage);

    const params = new URLSearchParams(window.location.search);
    const intent = params.get("intent");
    if (intent) {
      const target = document.getElementById(intent);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
