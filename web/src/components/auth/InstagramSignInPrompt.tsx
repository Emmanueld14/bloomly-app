"use client";

import { useEffect, useId, useState } from "react";
import { androidBrowserIntentUrl } from "@/lib/instagram";

type InstagramSignInPromptProps = {
  open: boolean;
  onClose?: () => void;
  embedded?: boolean;
};

export function InstagramSignInPrompt({
  open,
  onClose,
  embedded = false,
}: InstagramSignInPromptProps) {
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const [pageUrl, setPageUrl] = useState("");

  useEffect(() => {
    setPageUrl(window.location.href);
  }, [open]);

  useEffect(() => {
    if (!open || embedded) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, embedded, onClose]);

  if (!open) return null;

  async function copyLink() {
    const value = window.location.href;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const card = (
    <div
      className="w-full max-w-md rounded-[1.25rem] border border-[#E6E2D8] bg-[#FAF9F6] p-5 text-[#1C1917] shadow-[0_16px_40px_rgba(28,25,23,0.16)] sm:p-6"
      role="dialog"
      aria-modal={embedded ? undefined : true}
      aria-labelledby={titleId}
    >
      <p className="inline-block rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-[#B45309]">
        Bloomly
      </p>
      <h2
        id={titleId}
        className="mt-3 font-[family-name:var(--font-manrope)] text-[1.55rem] font-medium leading-tight tracking-tight sm:text-[1.75rem]"
      >
        To sign in, open Bloomly in your browser
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-[0.95rem]">
        Instagram’s browser cannot finish sign-in. Open this page in Chrome or Safari, then tap Log in again.
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => {
            window.location.href = androidBrowserIntentUrl(window.location.href);
          }}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
        >
          Open in browser
        </button>
        <p className="text-sm leading-relaxed text-[#57534E]">
          On iPhone, tap ••• and choose Open in browser.
        </p>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E6E2D8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EC]"
        >
          Copy link
        </button>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-medium text-[#57534E]"
          >
            Keep browsing
          </button>
        ) : (
          <a
            href="/"
            className="inline-flex min-h-10 items-center justify-center px-4 py-2 text-sm font-medium text-[#57534E]"
          >
            Keep browsing
          </a>
        )}
      </div>
      <p className="mt-2 min-h-5 text-center text-sm text-[#0F766E]" aria-live="polite">
        {copied ? "Link copied." : ""}
      </p>
    </div>
  );

  if (embedded) {
    return <div className="w-full max-w-md">{card}</div>;
  }

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-[rgba(28,25,23,0.42)] p-4 backdrop-blur-sm sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      {card}
    </div>
  );
}
