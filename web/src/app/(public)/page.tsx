import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bloomly | Bloom beyond limits",
  description:
    "Bloomly is a calm space for Kenyan teens and youth to read honest stories, join programmes, and feel less alone.",
  alternates: { canonical: "https://bloomly.co.ke/" },
};

const links = [
  { href: "/blog/", title: "Explore stories", text: "Honest essays on pressure, friendship, and starting again." },
  { href: "/programs/", title: "Programmes", text: "Peer support, study rhythm, leadership, wellness, and university prep." },
  { href: "/share/", title: "Share a story", text: "Send a named or anonymous story. It stays private until it is reviewed." },
  { href: "/get-involved/", title: "Get involved", text: "Feedback, the writer list, volunteering, and programme interest." },
  { href: "/about/", title: "About", text: "Why Bloomly exists, and the people building it." },
  { href: "/resources/", title: "Resources", text: "Short guides for weeks that feel too loud." },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-20 pt-12 md:px-8 md:pt-16">
      <section className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent-2)]">Bloomly · Kenya</p>
        <h1 className="mt-4 font-[family-name:var(--font-manrope)] text-5xl font-extrabold leading-[0.95] tracking-tight text-[var(--fg)] md:text-7xl">
          Bloom beyond limits.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--fg-muted)]">
          A calm place for teens and youth to read honest reflections, find a programme that fits, and feel a little less alone.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="/blog/"
            className="rounded-full bg-[#4F7DF3] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Read stories
          </a>
          <a
            href="/share/"
            className="rounded-full border border-[var(--border)] px-5 py-2.5 text-sm font-semibold text-[var(--fg)]"
          >
            Share a story
          </a>
        </div>
      </section>
      <ul className="mt-14 grid gap-4 md:grid-cols-2">
        {links.map((item) => (
          <li key={item.href}>
            <a href={item.href} className="block rounded-2xl border border-[var(--border)] bg-white p-5 hover:border-[#4F7DF3]">
              <span className="font-[family-name:var(--font-manrope)] text-lg font-bold text-[var(--fg)]">{item.title}</span>
              <span className="mt-2 block text-sm leading-relaxed text-[var(--fg-muted)]">{item.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
