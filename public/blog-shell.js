/**
 * Single lightweight bundle for all blog pages: nav, filter, reading progress.
 * No API calls — works with pre-rendered static HTML.
 */
(function () {
    'use strict';

    const navbar = document.getElementById('navbar');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const navLinks = document.getElementById('navLinks');
    const navMenu = document.getElementById('navMenu') || navLinks;

    function normalizeRoute(pathname) {
        const withoutQuery = (pathname || '/').split('?')[0].split('#')[0];
        let route = withoutQuery.startsWith('/') ? withoutQuery : '/' + withoutQuery;
        if (route === '/index.html' || route === '/index') return '/';
        route = route.replace(/\/index\.html$/, '').replace(/\.html$/, '');
        if (route.length > 1) route = route.replace(/\/$/, '');
        return route || '/';
    }

    function initNav() {
        if (!navLinks) return;

        const path = window.location.pathname;
        const currentRoute = normalizeRoute(path);
        const isBlog = currentRoute === '/blog' || currentRoute.startsWith('/blog/') || path.includes('/blog-post');
        const isTeam = currentRoute === '/about' || /\/(team|profile|people|members)(\/|$)/.test(path);

        navLinks.querySelectorAll('a').forEach((link) => {
            if (link.classList.contains('nav-share')) return;
            const linkRoute = normalizeRoute(link.getAttribute('href') || '/');
            let isActive = false;
            if (linkRoute === '/' && currentRoute === '/') isActive = true;
            else if (linkRoute === '/programs' && currentRoute.startsWith('/programs')) isActive = true;
            else if (linkRoute === '/opportunities' && currentRoute.startsWith('/opportunities')) isActive = true;
            else if (linkRoute === '/resources' && currentRoute.startsWith('/resources')) isActive = true;
            else if (linkRoute === '/blog' && isBlog) isActive = true;
            else if (linkRoute === '/subscribe' && (currentRoute === '/subscribe' || currentRoute.startsWith('/subscribe/'))) isActive = true;
            else if (linkRoute === '/about' && isTeam) isActive = true;
            link.classList.toggle('active', isActive);
        });

        function handleNavbarScroll() {
            if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 20);
        }

        function closeMobileMenu() {
            if (!navMenu || !mobileMenuToggle) return;
            navMenu.classList.remove('active');
            if (navLinks && navLinks !== navMenu) navLinks.classList.remove('active');
            mobileMenuToggle.setAttribute('aria-expanded', 'false');
            document.body.classList.remove('menu-open');
        }

        if (mobileMenuToggle && mobileMenuToggle.dataset.bloomlyMenuBound !== 'true') {
            mobileMenuToggle.dataset.bloomlyMenuBound = 'true';
            mobileMenuToggle.addEventListener('click', () => {
                const shouldOpen = !navMenu.classList.contains('active');
                navMenu.classList.toggle('active', shouldOpen);
                if (navLinks && navLinks !== navMenu) navLinks.classList.toggle('active', shouldOpen);
                mobileMenuToggle.setAttribute('aria-expanded', String(shouldOpen));
                document.body.classList.toggle('menu-open', shouldOpen);
            });
        }

        navMenu.addEventListener('click', (event) => {
            if (event.target.closest('a')) closeMobileMenu();
        });

        document.addEventListener('click', (event) => {
            if (!navMenu || !mobileMenuToggle || !navMenu.classList.contains('active')) return;
            if (!navMenu.contains(event.target) && !mobileMenuToggle.contains(event.target)) closeMobileMenu();
        });

        handleNavbarScroll();
        window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    }

    function initBlogFilter() {
        const grid = document.getElementById('blogGrid');
        if (!grid || grid.dataset.staticBlogGrid !== 'true') return;

        function allCards() {
            return Array.from(grid.querySelectorAll('.blog-card'));
        }
        const nav = document.querySelector('[data-blog-category-panel]');
        const searchInput = document.querySelector('[data-blog-search]');
        const loadMoreWrap = document.querySelector('[data-blog-load-more-wrap]');
        const loadMoreButton = document.querySelector('[data-blog-load-more]');
        const perPage = 12;

        const legacyCategories = {
            awareness: 'reflections',
            'mental-health': 'reflections',
            'mental-health-and-awareness': 'reflections',
            'self-awareness': 'reflections',
            'self-care': 'reflections',
            'new-year-resolutions': 'reflections',
            tips: 'guides',
            poetry: 'poetry',
        };

        function canonicalCategory(slug) {
            if (!slug || slug === 'all') return 'all';
            const key = slug.toLowerCase();
            if (legacyCategories[key]) return legacyCategories[key];
            return key;
        }

        let activeCategory = 'all';
        let searchQuery = '';
        let activeAuthor = '';
        let visibleCount = perPage;

        function readCategoryFromUrl() {
            const slug = new URLSearchParams(window.location.search).get('category');
            return canonicalCategory(slug);
        }

        function readSearchFromUrl() {
            const params = new URLSearchParams(window.location.search);
            return (params.get('q') || params.get('search') || '').trim().toLowerCase();
        }

        function readAuthorFromUrl() {
            return (new URLSearchParams(window.location.search).get('author') || '').trim();
        }

        function linkAuthorNames() {
            grid.querySelectorAll('span.story-author').forEach((node) => {
                const name = node.textContent.trim();
                if (!name) return;
                const link = document.createElement('a');
                link.className = 'story-author';
                link.href = '/blog/?author=' + encodeURIComponent(name);
                link.textContent = name;
                node.replaceWith(link);
            });
        }

        function updateUrl() {
            const url = new URL('/blog/', window.location.origin);
            if (activeCategory !== 'all') url.searchParams.set('category', activeCategory);
            if (searchQuery) url.searchParams.set('q', searchQuery);
            if (activeAuthor) url.searchParams.set('author', activeAuthor);
            window.history.replaceState({ category: activeCategory, q: searchQuery, author: activeAuthor }, '', url.toString());
        }

        function cardSearchText(card) {
            const stored = (card.getAttribute('data-search') || '').trim();
            if (stored) return stored.toLowerCase();
            return (card.textContent || '').toLowerCase();
        }

        function cardMatches(card) {
            const category = (card.getAttribute('data-category') || '').toLowerCase();
            if (activeCategory !== 'all' && category !== activeCategory) return false;
            if (activeAuthor) {
                const authorEl = card.querySelector('.story-author');
                const name = (authorEl ? authorEl.textContent : '').replace(/^By\s+/i, '').trim().toLowerCase();
                if (name !== activeAuthor.toLowerCase()) return false;
            }
            if (searchQuery && !cardSearchText(card).includes(searchQuery)) return false;
            return true;
        }

        function featuredSlug() {
            const mount = document.getElementById('storiesFeatured');
            return mount ? String(mount.getAttribute('data-featured-slug') || '').trim().toLowerCase() : '';
        }

        function filteredCards() {
            const featured = featuredSlug();
            return allCards().filter((card) => {
                const id = String(card.getAttribute('data-post-id') || '').trim().toLowerCase();
                if (featured && (id === featured || id.replace(/-+$/, '') === featured.replace(/-+$/, ''))) return false;
                return cardMatches(card);
            });
        }

        function syncFeaturedVisibility() {
            const mount = document.getElementById('storiesFeatured');
            if (!mount) return;
            const card = mount.querySelector('.blog-card');
            if (!card) {
                mount.hidden = true;
                return;
            }
            const show = cardMatches(card);
            mount.hidden = !show;
            card.style.display = show ? '' : 'none';
        }

        function setActiveNav() {
            if (!nav) return;
            nav.querySelectorAll('[data-category-slug]').forEach((link) => {
                const slug = (link.getAttribute('data-category-slug') || 'all').toLowerCase();
                link.classList.toggle('is-active', slug === activeCategory);
            });
        }

        function render() {
            syncFeaturedVisibility();
            const matched = filteredCards();
            allCards().forEach((card) => { card.style.display = 'none'; });
            matched.forEach((card) => { card.style.display = ''; });

            const featuredMount = document.getElementById('storiesFeatured');
            const featuredVisible = featuredMount && !featuredMount.hidden && featuredMount.querySelector('.blog-card');
            const none = !matched.length && !featuredVisible;

            let emptyState = grid.querySelector('[data-blog-empty-state]');
            if (none) {
                if (!emptyState) {
                    emptyState = document.createElement('div');
                    emptyState.dataset.blogEmptyState = 'true';
                    emptyState.className = 'stories-empty';
                    emptyState.innerHTML = '<p>No stories found</p><button type="button" class="btn btn-outline" data-blog-clear-filters>Clear filters</button>';
                    grid.appendChild(emptyState);
                }
                emptyState.hidden = false;
            } else if (emptyState) {
                emptyState.hidden = true;
            }

            if (loadMoreWrap) loadMoreWrap.hidden = true;
        }

        function resetAndRender() {
            visibleCount = perPage;
            render();
            updateUrl();
            setActiveNav();
        }

        if (nav && nav.dataset.blogNavReady !== 'true') {
            nav.dataset.blogNavReady = 'true';
            nav.addEventListener('click', (event) => {
                const link = event.target.closest('[data-category-slug]');
                if (!link) return;
                event.preventDefault();
                activeCategory = canonicalCategory(link.getAttribute('data-category-slug') || 'all');
                resetAndRender();
            });
        }

        if (searchInput && searchInput.dataset.blogSearchReady !== 'true') {
            searchInput.dataset.blogSearchReady = 'true';
            searchInput.addEventListener('input', () => {
                searchQuery = searchInput.value.trim().toLowerCase();
                resetAndRender();
            });
        }

        if (loadMoreButton) {
            loadMoreButton.addEventListener('click', () => {
                visibleCount += perPage;
                render();
            });
        }

        grid.addEventListener('click', (event) => {
            const clear = event.target.closest('[data-blog-clear-filters]');
            if (!clear) return;
            activeCategory = 'all';
            searchQuery = '';
            activeAuthor = '';
            if (searchInput) searchInput.value = '';
            resetAndRender();
        });

        window.addEventListener('popstate', () => {
            activeCategory = readCategoryFromUrl();
            searchQuery = readSearchFromUrl();
            activeAuthor = readAuthorFromUrl();
            if (searchInput) searchInput.value = searchQuery;
            visibleCount = perPage;
            linkAuthorNames();
            render();
            setActiveNav();
        });

        activeCategory = readCategoryFromUrl();
        searchQuery = readSearchFromUrl();
        activeAuthor = readAuthorFromUrl();
        if (searchInput && searchQuery) searchInput.value = searchQuery;
        linkAuthorNames();

        document.addEventListener('bloomly:stories-updated', () => {
            linkAuthorNames();
            render();
            setActiveNav();
            fillHeartCounts();
        });

        visibleCount = Math.max(perPage, allCards().length);
        setActiveNav();
        render();
    }

    function initPostExtras() {
        const article = document.getElementById('articleBody');
        if (!article || !article.hasAttribute('data-static-content')) return;

        const bar = document.querySelector('[data-reading-progress]');
        if (bar && bar.dataset.bloomlyProgress !== 'true') bindReadingProgress(bar, article);
        refreshArticleCover();

        const button = document.querySelector('[data-copy-link]');
        if (button) {
            button.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(window.location.href);
                    button.textContent = 'Copied!';
                } catch (error) {
                    button.textContent = 'Copy failed';
                }
                window.setTimeout(() => { button.textContent = 'Copy link'; }, 2000);
            });
        }
    }

    function bindReadingProgress(bar, article) {
        bar.dataset.bloomlyProgress = 'true';
        const track = bar.closest('.reading-progress') || bar;
        const metrics = { nav: 0, start: 0, scrollable: 1 };

        function headerOffset() {
            const nav = document.getElementById('navbar');
            if (!nav) return 0;
            const box = nav.getBoundingClientRect();
            const position = getComputedStyle(nav).position;
            if (position === 'fixed' || position === 'sticky') return Math.max(0, box.top + box.height);
            return Math.max(0, box.bottom);
        }

        function measure() {
            const navH = headerOffset();
            document.documentElement.style.setProperty('--bloomly-nav-offset', navH + 'px');
            track.style.top = navH + 'px';
            track.style.zIndex = '990';
            bar.style.top = '';
            bar.style.zIndex = '';
            metrics.nav = navH;
            metrics.start = article.getBoundingClientRect().top + window.scrollY;
            metrics.scrollable = Math.max(1, article.offsetHeight - (window.innerHeight - navH));
        }

        function paint() {
            const scrolled = window.scrollY + metrics.nav - metrics.start;
            const progress = Math.min(1, Math.max(0, scrolled / metrics.scrollable));
            bar.style.transform = 'scaleX(' + progress + ')';
        }

        let ticking = false;
        let needsMeasure = false;
        function schedule(measureToo) {
            if (measureToo) needsMeasure = true;
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
                ticking = false;
                if (needsMeasure) {
                    needsMeasure = false;
                    measure();
                }
                paint();
            });
        }
        function onScroll() {
            schedule(false);
        }

        measure();
        paint();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', () => {
            schedule(true);
        });
        window.addEventListener('load', () => {
            schedule(true);
        });
        const nav = document.getElementById('navbar');
        if (nav && typeof ResizeObserver === 'function') {
            const observer = new ResizeObserver(() => {
                schedule(true);
            });
            observer.observe(nav);
        }
    }

    function articleSlug() {
        const path = window.location.pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
        const match = path.match(/\/blog\/([^/]+)$/);
        return match ? decodeURIComponent(match[1]).toLowerCase() : '';
    }

    function ensureFormat() {
        if (window.BloomlyFormat) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/public/studio-format.js?v=20261212live1';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('format'));
            document.head.appendChild(script);
        });
    }

    function refreshArticleCover() {
        const slug = articleSlug();
        const figure = document.querySelector('.story-hero-photo');
        const image = figure && figure.querySelector('img');
        if (!slug || !figure || !image) return;

        const run = () => {
            const auth = window.BloomlyAuth;
            if (!auth || typeof auth.getClient !== 'function') return;
            Promise.all([auth.getClient(), ensureFormat()]).then((results) => {
                const client = results[0];
                const fmt = window.BloomlyFormat;
                if (!client || !fmt) return null;
                function load(flags) {
                    let columns = 'id, slug, title, excerpt, summary, category, category_slug, tags, cover_image_url, updated_at, status';
                    if (flags.caption !== false) columns += ', cover_image_caption';
                    if (flags.credit !== false) columns += ', cover_image_credit';
                    return client.from('posts').select(columns).eq('status', 'published').in('slug', [slug, slug + '-']).then((result) => {
                        const message = (result.error && result.error.message) || '';
                        if (flags.caption !== false && /cover_image_caption/.test(message)) return load({ caption: false, credit: flags.credit });
                        if (flags.credit !== false && /cover_image_credit/.test(message)) return load({ caption: flags.caption, credit: false });
                        return result;
                    });
                }
                return load({ caption: true, credit: true });
            }).then((result) => {
                if (!result || result.error || !result.data || !result.data.length) return;
                const exact = result.data.filter((row) => String(row.slug || '').toLowerCase() === slug);
                const post = exact[0] || result.data[0];
                const fmt = window.BloomlyFormat;
                if (fmt.paintCover) fmt.paintCover(image, post, 1600);
                function placeLine(className, text) {
                    let node = null;
                    const lines = figure.querySelectorAll('figcaption');
                    for (let i = 0; i < lines.length; i += 1) {
                        if (lines[i].classList.contains(className)) node = lines[i];
                    }
                    if (!text) {
                        if (node) node.remove();
                        return;
                    }
                    if (!node) {
                        node = document.createElement('figcaption');
                        node.className = className;
                        figure.appendChild(node);
                    }
                    node.textContent = text;
                }
                var meta = fmt.coverMeta ? fmt.coverMeta(post) : '';
                placeLine('story-photo-meta', meta);
                placeLine('story-photo-caption', '');
                placeLine('story-photo-credit', '');
            }).catch(() => {});
        };

        if (window.BloomlyAuth && window.BloomlyAuth.getState && window.BloomlyAuth.getState().ready) run();
        else document.addEventListener('bloomly:auth', run, { once: true });
    }

    function ensureAuthNav() {
        if (!document.querySelector('script[data-bloomly-profile-helpers]')) {
            const helpers = document.createElement('script');
            helpers.src = '/public/profile-helpers.js?v=20261211editorial';
            helpers.defer = true;
            helpers.setAttribute('data-bloomly-profile-helpers', 'true');
            document.head.appendChild(helpers);
        }
        if (document.querySelector('script[data-bloomly-auth-nav]')) return;
        const script = document.createElement('script');
            script.src = '/public/auth-nav.js?v=20261229essay';
        script.defer = true;
        script.setAttribute('data-bloomly-auth-nav', 'true');
        document.head.appendChild(script);
    }

    function ensureInteractions() {
        if (!document.querySelector('.post[data-post-id]')) return;
        if (document.querySelector('script[data-bloomly-interactions]')) return;
        const script = document.createElement('script');
        script.src = '/public/blog-interactions.js?v=20261211editorial';
        script.defer = true;
        script.setAttribute('data-bloomly-interactions', 'true');
        document.body.appendChild(script);
    }

    function ensureStoryEngage() {
        if (!document.querySelector('.blog-card[data-post-id]')) return;
        if (document.querySelector('script[data-bloomly-story-engage]')) return;
        const script = document.createElement('script');
        script.src = '/public/story-engage.js?v=20261229magazine';
        script.defer = true;
        script.setAttribute('data-bloomly-story-engage', 'true');
        document.body.appendChild(script);
    }

    function init() {
        initNav();
        ensureAuthNav();
        initBlogFilter();
        initPostExtras();
        ensureInteractions();
        ensureStoryEngage();
        fillHeartCounts();
    }

    function fillHeartCounts() {
        if (!document.querySelector('[data-heart-for]')) return;
        const run = () => {
            const nodes = document.querySelectorAll('[data-heart-for]');
            if (!nodes.length) return;
            const auth = window.BloomlyAuth;
            if (!auth || typeof auth.getClient !== 'function') return;
            auth.getClient().then((client) => {
                const ids = Array.from(nodes).map((node) => node.getAttribute('data-heart-for')).filter(Boolean);
                return client.from('likes').select('post_id, count').in('post_id', ids);
            }).then((result) => {
                if (!result || result.error || !result.data) return;
                const counts = {};
                result.data.forEach((row) => {
                    counts[row.post_id] = typeof row.count === 'number' ? row.count : 0;
                });
                document.querySelectorAll('[data-heart-for]').forEach((node) => {
                    const count = counts[node.getAttribute('data-heart-for')] || 0;
                    const label = node.querySelector('[data-heart-count]');
                    if (label) label.textContent = String(count);
                    if (node.hasAttribute('data-story-like')) {
                        const liked = node.getAttribute('aria-pressed') === 'true';
                        node.setAttribute('aria-label', (liked ? 'Unlike this story, ' : 'Like this story, ') + count + (count === 1 ? ' like' : ' likes'));
                    } else {
                        node.setAttribute('aria-label', count + (count === 1 ? ' like' : ' likes'));
                    }
                });
            }).catch(() => {});
        };
        if (window.BloomlyAuth && window.BloomlyAuth.getState && window.BloomlyAuth.getState().ready) run();
        else document.addEventListener('bloomly:auth', run, { once: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
