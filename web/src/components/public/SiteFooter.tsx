const links = [
  ["/", "Home"],
  ["/blog/", "Stories"],
  ["/programs/", "Programmes"],
  ["/about/", "About"],
  ["/resources/", "Resources"],
  ["/get-involved/", "Get involved"],
  ["/subscribe/", "Subscribe"],
];

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-[#E6E2D8] bg-[#F3F1EC]">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 text-sm text-[#57534E] md:grid-cols-[1.4fr_0.7fr_1fr] md:px-8">
        <div>
          <p className="font-[family-name:var(--font-manrope)] text-xl text-[#1C1917]">Bloomly</p>
          <p className="mt-2 max-w-sm leading-relaxed">
            A calm editorial home for Kenyan teens and youth — honest stories, careful programmes, and a community that reads before it publishes.
          </p>
        </div>
        <nav className="flex flex-col gap-1.5" aria-label="Footer">
          <p className="font-[family-name:var(--font-manrope)] text-lg text-[#1C1917]">Explore</p>
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-[#115E59]">
              {label}
            </a>
          ))}
        </nav>
        <div className="rounded-2xl border border-[#E6E2D8] bg-[#FAF9F6] p-4">
          <p className="font-[family-name:var(--font-manrope)] text-lg text-[#1C1917]">Get Support in Kenya</p>
          <p className="mt-1 leading-relaxed">Bloomly is not an emergency service. If you need urgent help, call toll-free</p>
          <a href="tel:1190" className="mt-2 block font-[family-name:var(--font-manrope)] text-3xl text-[#1C1917]">
            1190
          </a>
          <a
            href="https://www.one2onekenya.org/help/call"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0F766E]"
          >
            One2One Kenya
          </a>
        </div>
      </div>
    </footer>
  );
}
