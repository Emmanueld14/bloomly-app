"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/auth";
import { displayName, initials, needsProfileSetup, profileSetupUrl } from "@/lib/profile";
import { InstagramSignInPrompt } from "@/components/auth/InstagramSignInPrompt";
import { isInstagramUserAgent } from "@/lib/instagram";

export function SiteHeader() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [instagramPrompt, setInstagramPrompt] = useState(false);

  const loadUserProfile = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) {
        setProfile(null);
        setEmail(null);
        setIsLoading(false);
        return;
      }
      
      setEmail(user.email || null);
      const { data } = await supabase
        .from("profiles")
        .select("id, email, display_name, role, username, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      setProfile(data as Profile | null);
    } catch {
      setProfile(null);
      setEmail(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    
    void loadUserProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED") {
        void loadUserProfile();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const name = displayName(profile, email);
  const incomplete = needsProfileSetup(profile);

  const siteLinks = (
    <>
      <a className="px-1 py-1.5 hover:text-[#1C1917]" href="/">Home</a>
      <a className="px-1 py-1.5 hover:text-[#1C1917]" href="/blog/">Stories</a>
      <a className="px-1 py-1.5 hover:text-[#1C1917]" href="/programs/">Programmes</a>
      <a className="px-1 py-1.5 hover:text-[#1C1917]" href="/about/">About</a>
    </>
  );

  const accountLinks = profile ? (
            <>
              {profile.role === "admin" ? (
                <Link
                  href="/admin/"
                  className="rounded-md px-2 py-1.5 transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-2)]"
                >
                  Admin
                </Link>
              ) : null}
              {incomplete ? (
                <Link
                  href={profileSetupUrl("/account/")}
                  className="rounded-md px-2 py-1.5 font-semibold text-[var(--accent-3)] transition-colors hover:bg-[var(--accent-soft)]"
                >
                  Finish profile
                </Link>
              ) : null}
              <Link
                href="/account/"
                className="group inline-flex items-center gap-2.5 rounded-full bg-[var(--accent-soft)]/50 py-1.5 pl-1.5 pr-3 font-medium text-[var(--fg)] transition-all hover:bg-[var(--accent-soft)]"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-[#0F766E] text-[0.65rem] font-bold text-white">
                  {profile.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials(name)
                  )}
                </span>
                <span className="hidden text-sm sm:inline">{name}</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login/"
                className="rounded-md px-3 py-1.5 font-medium transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-2)]"
                onClick={(event) => {
                  if (!isInstagramUserAgent(navigator.userAgent)) return;
                  event.preventDefault();
                  setInstagramPrompt(true);
                }}
              >
                Log in
              </Link>
            </>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6E2D8] bg-[#FAF9F6]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3 md:px-8">
        <a href="/" className="inline-flex items-center gap-2 text-[#1C1917]" aria-label="Bloomly home">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#0F766E]" aria-hidden="true">
            <path fill="currentColor" d="M5 19c7.2-.8 13-6.6 14-14C12.2 5.2 6.4 10.6 5 19z" />
          </svg>
          <span className="font-[family-name:var(--font-manrope)] text-[1.65rem] leading-none">Bloomly</span>
        </a>
        <nav className="mx-auto hidden items-center gap-5 text-sm text-[#57534E] lg:flex" aria-label="Primary">
          {siteLinks}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {isLoading ? null : accountLinks}
          <a href="/share/" className="rounded-full bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59]">
            Share a story
          </a>
        </div>
        <details className="relative lg:hidden">
          <summary className="cursor-pointer list-none rounded-full border border-[#E6E2D8] px-3 py-1.5 text-sm font-medium text-[#1C1917]">
            Menu
          </summary>
          <nav className="absolute right-0 z-30 mt-2 flex w-52 flex-col gap-1 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-3 text-sm text-[#57534E]" aria-label="Mobile">
            {siteLinks}
          </nav>
        </details>
      </div>
      <InstagramSignInPrompt
        open={instagramPrompt}
        onClose={() => setInstagramPrompt(false)}
      />
    </header>
  );
}
