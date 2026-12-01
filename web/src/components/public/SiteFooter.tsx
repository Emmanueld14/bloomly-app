const links = [
  ["/", "Home"],
  ["/blog/", "Explore"],
  ["/programs/", "Programs"],
  ["/about/", "About"],
  ["/share/", "Share a story"],
  ["/get-involved/", "Get involved"],
];

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-auto border-t border-[var(--border)] bg-white/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-[var(--fg-muted)] md:px-8">
        <p>
          <span className="font-[family-name:var(--font-manrope)] font-bold text-[var(--fg)]">Bloomly</span>
          {" — "}bloom beyond limits.
        </p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-[var(--accent-2)]">
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
