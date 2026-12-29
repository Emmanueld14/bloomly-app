const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const blogDir = path.join(root, 'content', 'blog');

function normalizeSlug(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/\.md$/, '')
        .replace(/[^a-z0-9-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function normalizeCategory(value) {
    if (!value) return '';
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', {
        timeZone: 'Africa/Nairobi',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function parseMarkdownFile(filePath) {
    const markdown = fs.readFileSync(filePath, 'utf8');
    const match = markdown.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
    if (!match) {
        throw new Error(`Invalid markdown frontmatter in ${filePath}`);
    }

    const metadata = {};
    match[1].split('\n').forEach((line) => {
        const colonIndex = line.indexOf(':');
        if (colonIndex <= 0) return;
        const key = line.substring(0, colonIndex).trim();
        let value = line.substring(colonIndex + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        metadata[key] = value;
    });

    return {
        metadata,
        body: match[2].trim(),
    };
}

function markdownToHTML(markdown) {
    if (!markdown) return '';

    let html = markdown
        .replace(/^#### (.*$)/gim, '<h4>$1</h4>')
        .replace(/^### (.*$)/gim, '<h3>$1</h3>')
        .replace(/^## (.*$)/gim, '<h2>$1</h2>')
        .replace(/^# (.*$)/gim, '<h2>$1</h2>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/^- (.*$)/gim, '<li>$1</li>')
        .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
        .replace(/\n\n/g, '</p><p>')
        .replace(/^(.*)$/gm, '<p>$1</p>');

    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p>(<h[2-4]>[\s\S]*?<\/h[2-4]>)<\/p>/g, '$1');
    html = html.replace(/<p>(<ul>[\s\S]*?<\/ul>)<\/p>/g, '$1');
    return html;
}

function loadSupabasePosts() {
    const exportPath = path.join(blogDir, 'supabase-posts.json');
    if (!fs.existsSync(exportPath)) return [];

    let rows = [];
    try {
        rows = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    } catch {
        return [];
    }
    if (!Array.isArray(rows)) return [];

    return rows
        .filter((post) => post?.slug && post?.metadata?.title)
        .map((post) => ({
            slug: normalizeSlug(post.slug),
            metadata: {
                title: post.metadata.title,
                date: post.metadata.date || '',
                category: post.metadata.category || 'Mental Health',
                summary: post.metadata.summary || '',
                emoji: post.metadata.emoji || '💜',
                author: post.metadata.author || 'Manuel Muhunami',
                coverImage: post.metadata.coverImage || post.metadata.featuredImage || '',
                published: true,
                source: post.metadata.source || 'supabase',
            },
            body: post.body || '',
            html: post.html || markdownToHTML(post.body || ''),
        }));
}

function loadPublishedPosts() {
    const indexPath = path.join(blogDir, 'index.json');
    const posts = [];
    const bySlug = new Map();

    if (fs.existsSync(indexPath)) {
        const files = JSON.parse(fs.readFileSync(indexPath, 'utf8'));

        files
            .filter((name) => typeof name === 'string' && name.endsWith('.md'))
            .forEach((name) => {
                const slug = normalizeSlug(name);
                const filePath = path.join(blogDir, name);
                if (!slug || !fs.existsSync(filePath)) return;

                const { metadata, body } = parseMarkdownFile(filePath);
                if (!metadata.title) return;
                if (String(metadata.published || 'true').toLowerCase() === 'false') return;

                const post = {
                    slug,
                    metadata: {
                        title: metadata.title,
                        date: metadata.date || '',
                        category: metadata.category || 'Mental Health',
                        summary: metadata.summary || '',
                        emoji: metadata.emoji || '💜',
                        author: metadata.author || 'Manuel Muhunami',
                        coverImage: metadata.coverImage || metadata.featuredImage || '',
                        published: true,
                        source: 'markdown',
                    },
                    body,
                    html: markdownToHTML(body),
                };
                bySlug.set(slug, post);
            });
    }

    loadSupabasePosts().forEach((post) => {
        bySlug.set(post.slug, post);
    });

    posts.push(...bySlug.values());
    posts.sort((a, b) => new Date(b.metadata.date || 0) - new Date(a.metadata.date || 0));
    return posts;
}

const EDITORIAL_GROUPS = [
    { slug: 'all', label: 'All Stories' },
    { slug: 'reflections', label: 'Reflections' },
    { slug: 'school-study', label: 'School & Study' },
    { slug: 'poetry', label: 'Poetry' },
    { slug: 'guides', label: 'Guides' },
];

const EDITORIAL_BY_SLUG = {
    'built-different-and-proud-of-it': 'school-study',
    'when-effort-turned-into-exhaustion': 'school-study',
    'i-dont-know-anymore': 'poetry',
    'feel-like-giving-up-you-arent-alone': 'guides',
};

const STORY_COVERS = [
    'linear-gradient(145deg, #F6E4DC 0%, #E7F3F1 100%)',
    'linear-gradient(145deg, #E7F3F1 0%, #F6EFE6 100%)',
    'linear-gradient(160deg, #EFE7D6 0%, #DCEAE6 100%)',
    'linear-gradient(145deg, #F8EDE3 0%, #E4EFEA 100%)',
    'linear-gradient(145deg, #E8F0E6 0%, #F7E6C8 100%)',
    'linear-gradient(145deg, #F3E8FF 0%, #FDE7D6 55%, #E7F3F1 100%)',
];

function editorialCategory(post) {
    if (EDITORIAL_BY_SLUG[post.slug]) return EDITORIAL_BY_SLUG[post.slug];
    const slug = normalizeCategory(post.metadata.category);
    if (slug === 'poetry') return 'poetry';
    if (slug === 'tips' || slug === 'guides') return 'guides';
    const blob = `${post.metadata.title || ''} ${post.metadata.summary || ''}`.toLowerCase();
    if (/\b(school|study|exam|homework|classroom)\b/.test(blob)) return 'school-study';
    return 'reflections';
}

function editorialLabel(slug) {
    const match = EDITORIAL_GROUPS.find((group) => group.slug === slug);
    return match ? match.label : 'Reflections';
}

function coverForSlug(slug) {
    let index = 0;
    String(slug || '').split('').forEach((char, position) => {
        index = (index + char.charCodeAt(0) * (position + 3)) % STORY_COVERS.length;
    });
    return STORY_COVERS[index];
}

function readingMinutes(post) {
    const text = `${post.body || ''} ${post.metadata.summary || ''}`;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
}

function authorLabel(metadata) {
    const raw = String(metadata.author || '').trim();
    if (/^anonymous$/i.test(raw)) return 'Anonymous';
    return normalizeAuthorName(raw);
}

function buildBlogCardHtml(post, options) {
    const eager = Boolean(options && options.eager);
    const group = editorialCategory(post);
    const label = editorialLabel(group);
    const slug = post.slug;
    const title = escapeHtml(post.metadata.title || 'Untitled Post');
    const summary = escapeHtml(post.metadata.summary || '');
    const minutes = readingMinutes(post);
    const author = escapeHtml(authorLabel(post.metadata));
    const photo = require('../public/studio-format').coverImgHtml(
        { slug, category_slug: group, category: label },
        { width: 960, sizes: '(max-width: 800px) 100vw, 33vw', eager }
    );

    const when = formatDate(post.metadata.date);
    const dateHtml = when ? `<span class="story-date">${escapeHtml(when)}</span><span class="story-kicker-sep" aria-hidden="true"> · </span>` : '';
    return `
                    <article class="blog-card" data-post-id="${slug}" data-category="${group}">
                        <a class="story-cover" href="/blog/${slug}/" tabindex="-1">${photo}</a>
                        <div class="blog-card-content">
                            <p class="story-kicker">
                                <span class="tag-clay">${escapeHtml(label)}</span>
                                <span class="story-kicker-sep" aria-hidden="true"> · </span>
                                ${dateHtml}
                                <span class="story-time">${minutes} min read</span>
                            </p>
                            <h3><a href="/blog/${slug}/">${title}</a></h3>
                            <p class="excerpt blog-card-excerpt">${summary}</p>
                            <p class="story-photo-meta"></p>
                            <div class="story-card-foot">
                                <span class="story-author">By ${author}</span>
                                <div class="story-card-actions"><button type="button" class="story-heart" data-heart-for="${slug}" data-story-like aria-pressed="false" aria-label="Like this story, 0 likes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"/></svg><span data-heart-count>0</span></button><button type="button" class="story-share" data-story-share="${slug}" aria-haspopup="dialog" aria-expanded="false" aria-label="Share this story"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg></button></div>
                            </div>
                        </div>
                    </article>`;
}

function buildCategoryNavHtml() {
    return EDITORIAL_GROUPS.map((category) => {
        const href = category.slug === 'all'
            ? '/blog/'
            : `/blog/?category=${encodeURIComponent(category.slug)}`;
        const activeClass = category.slug === 'all' ? ' is-active' : '';
        return `<a class="blog-category-pill${activeClass}" href="${href}" data-category-slug="${category.slug}">${escapeHtml(category.label)}</a>`;
    }).join('\n                    ');
}

function normalizeAuthorName(value) {
    const author = String(value || '').trim();
    if (!author || author.toLowerCase() === 'bloomly team') return 'Manuel Muhunami';
    if (/^manuel/i.test(author)) return 'Manuel Muhunami';
    return author;
}

const BLOG_CSS_VERSION = '20260804b';

function getInlinedBlogCss() {
    const cssPath = path.join(root, 'public', 'blog-fast.css');
    if (!fs.existsSync(cssPath)) return '';
    return fs.readFileSync(cssPath, 'utf8');
}

function applyFastBlogHead(html) {
    let output = html;
    const inlinedCss = `<style>${getInlinedBlogCss()}</style>`;

    output = output.replace(
        /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*/g,
        ''
    );
    output = output.replace(
        /<link rel="preload" href="\/content\/blog\/manifest\.json"[^>]*>\s*/g,
        ''
    );
    output = output.replace(
        /<link rel="preload" href="\/styles\.css[^"]*" as="style">\s*/g,
        ''
    );
    output = output.replace(
        /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">\s*/g,
        ''
    );
    output = output.replace(
        /<link rel="stylesheet" href="\/public\/blog-fast\.css[^"]*">\s*/g,
        `${inlinedCss}\n`
    );
    output = output.replace(
        /<link rel="stylesheet" href="\/styles\.css[^"]*">\s*/g,
        `${inlinedCss}\n`
    );
    output = output.replace(
        /<!-- bloomly:blog-styles:placeholder -->\s*/,
        `${inlinedCss}\n`
    );
    output = output.replace(
        /<style>[\s\S]*?<\/style>\s*/,
        `${inlinedCss}\n`
    );
    output = output.replace(
        /<img src="\/logo\.(?:png|svg)"[^>]*>/g,
        '<img src="/public/images/bloomly-logo-wordmark.png" alt="Bloomly logo" class="logo-image" width="1600" height="538" decoding="async">'
    );
    output = output.replace(
        /<!-- bloomly:blog-manifest:start -->[\s\S]*?<!-- bloomly:blog-manifest:end -->\s*/g,
        ''
    );

    return output;
}

function applyFastBlogScripts(html) {
    const scripts = `    <script src="/public/blog-shell.js" defer></script>`;

    return html
        .replace(
            /<script src="\/public\/blog-shared\.js" defer><\/script>\s*<script src="\/src\/data\/blog-config\.js" defer><\/script>\s*<script src="\/src\/data\/blog-api\.js" defer><\/script>\s*<script src="\/src\/data\/blog-(?:loader|post-loader)\.js" defer><\/script>\s*<script src="\/public\/page-shell\.js" defer><\/script>/,
            scripts
        )
        .replace(
            /<script src="\/public\/blog-filter\.js" defer><\/script>\s*<script src="\/public\/page-shell\.js" defer><\/script>/,
            scripts
        )
        .replace(
            /<script src="\/public\/blog-post-lite\.js" defer><\/script>\s*<script src="\/public\/page-shell\.js" defer><\/script>/,
            scripts
        );
}

function shareBlurb(value) {
    const clean = String(value || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'A story on Bloomly for young people in Kenya.';
    if (clean.length <= 160) return clean;
    const cut = clean.slice(0, 157);
    const space = cut.lastIndexOf(' ');
    return (space > 80 ? cut.slice(0, space) : cut).replace(/[.,;:]+$/, '') + '…';
}

function buildShareMetaHtml({ title, description, image, url, type, alt }) {
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(shareBlurb(description));
    const picture = String(image || '').trim();
    const safeImage = escapeHtml(/^https?:\/\//i.test(picture) ? picture : 'https://bloomly.co.ke/og-image.png');
    const safeUrl = escapeHtml(url);
    const safeType = escapeHtml(type || 'website');
    const safeAlt = escapeHtml(alt || title);
    return `<!-- bloomly:share-meta:start -->
    <meta name="description" content="${safeDescription}">
    <meta property="og:title" content="${safeTitle}">
    <meta property="og:description" content="${safeDescription}">
    <meta property="og:type" content="${safeType}">
    <meta property="og:url" content="${safeUrl}">
    <meta property="og:image" content="${safeImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${safeAlt}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${safeTitle}">
    <meta name="twitter:description" content="${safeDescription}">
    <meta name="twitter:image" content="${safeImage}">
    <!-- bloomly:share-meta:end -->`;
}

function existingStoryCover(slug) {
    const file = path.join(root, 'blog', slug, 'index.html');
    if (!fs.existsSync(file)) return '';
    const html = fs.readFileSync(file, 'utf8');
    const match = html.match(/property="og:image" content="([^"]+)"/);
    if (!match || match[1].endsWith('/og-image.png') || /\/og\/(blog|story)\//.test(match[1])) {
        const hero = html.match(/story-hero-photo[\s\S]*?<img[^>]+src="([^"]+)"/);
        return hero ? hero[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"') : '';
    }
    return match[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

function buildShareSectionHtml(title, canonicalUrl) {
    const encodedTitle = encodeURIComponent(title);
    const encodedUrl = encodeURIComponent(canonicalUrl);
    return `<div class="post-share-row" data-post-share>
                        <span>Share this:</span>
                        <a class="share-pill" href="https://wa.me/?text=${encodedTitle}%20${encodedUrl}" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                        <a class="share-pill" href="https://twitter.com/intent/tweet?text=${encodedTitle}&amp;url=${encodedUrl}" target="_blank" rel="noopener noreferrer">Share on X</a>
                        <button type="button" class="share-pill" data-copy-link>Copy link</button>
                    </div>`;
}

function buildRelatedPostsHtml(currentSlug, category, posts) {
    const sameCategory = posts.filter((post) =>
        post.slug !== currentSlug &&
        normalizeCategory(post.metadata.category) === normalizeCategory(category)
    );
    const fallback = posts.filter((post) => post.slug !== currentSlug);
    const related = (sameCategory.length ? sameCategory : fallback).slice(0, 3);
    if (!related.length) {
        return { sectionHtml: '', visible: false };
    }

    const cards = related.map((post) => buildBlogCardHtml(post)).join('');
    return {
        sectionHtml: cards,
        visible: true,
    };
}

module.exports = {
    blogDir,
    root,
    normalizeSlug,
    normalizeCategory,
    escapeHtml,
    formatDate,
    parseMarkdownFile,
    markdownToHTML,
    loadPublishedPosts,
    loadSupabasePosts,
    buildBlogCardHtml,
    buildCategoryNavHtml,
    normalizeAuthorName,
    BLOG_CSS_VERSION,
    applyFastBlogHead,
    applyFastBlogScripts,
    buildShareMetaHtml,
    existingStoryCover,
    shareBlurb,
    buildShareSectionHtml,
    buildRelatedPostsHtml,
};
