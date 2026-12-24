/**
 * Bloomly Website - Main JavaScript
 * Handles navigation, animations, and interactive features
 */

(function() {
    'use strict';

    window.BLOOMLY_FEATURES = window.BLOOMLY_FEATURES || { charlaEnabled: false };

    function isCharlaEnabled() {
        return Boolean(window.BLOOMLY_FEATURES && window.BLOOMLY_FEATURES.charlaEnabled);
    }

    function initCharlaVisibility() {
        if (isCharlaEnabled()) {
            document.documentElement.classList.add('charla-enabled');
            return;
        }
        document.documentElement.classList.add('charla-disabled');
        document.querySelectorAll('a[href*="/appointments"]').forEach((link) => {
            if (link.textContent.trim() === 'Charla' || link.closest('.nav-links, .footer-section')) {
                const li = link.closest('li');
                if (li) li.remove();
                else link.remove();
            }
        });
        document.querySelectorAll('.charla-feature, [data-charla-feature]').forEach((el) => {
            el.hidden = true;
        });
    }

    // ========== Navigation ==========
    const navbar = document.getElementById('navbar');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const navLinks = document.getElementById('navLinks');
    const navMenu = document.getElementById('navMenu') || navLinks;
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    let activeOverlayLocks = 0;

    function lockUiOverlay() {
        activeOverlayLocks += 1;
        document.body.classList.add('ui-overlay-open');
        document.documentElement.classList.add('ui-overlay-open');
    }

    function unlockUiOverlay() {
        activeOverlayLocks = Math.max(0, activeOverlayLocks - 1);
        if (activeOverlayLocks === 0) {
            document.body.classList.remove('ui-overlay-open');
            document.documentElement.classList.remove('ui-overlay-open');
        }
    }

    function normalizeRoute(pathname) {
        const withoutQuery = (pathname || '/').split('?')[0].split('#')[0];
        let route = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;

        if (route === '/index.html' || route === '/index') {
            return '/';
        }

        route = route.replace(/\/index\.html$/, '').replace(/\.html$/, '');
        if (route.length > 1) {
            route = route.replace(/\/$/, '');
        }

        return route || '/';
    }

    function setActiveNavLink() {
        if (!navLinks) return;

        const path = window.location.pathname;
        const currentRoute = normalizeRoute(path);
        const isBlog = currentRoute === '/blog' || currentRoute.startsWith('/blog/') || path.includes('/blog-post');
        const isTeam = currentRoute === '/about' || /\/(team|profile|people|members)(\/|$)/.test(path);

        navLinks.querySelectorAll('a').forEach((link) => {
            if (link.classList.contains('nav-share')) return;
            const linkRoute = normalizeRoute(link.getAttribute('href') || '/');
            let isActive = false;

            if (linkRoute === '/' && currentRoute === '/') {
                isActive = true;
            } else if (linkRoute === '/programs' && currentRoute.startsWith('/programs')) {
                isActive = true;
            } else if (linkRoute === '/opportunities' && currentRoute.startsWith('/opportunities')) {
                isActive = true;
            } else if (linkRoute === '/resources' && currentRoute.startsWith('/resources')) {
                isActive = true;
            } else if (linkRoute === '/blog' && isBlog) {
                isActive = true;
            } else if (linkRoute === '/subscribe' && currentRoute === '/subscribe') {
                isActive = true;
            } else if (linkRoute === '/about' && isTeam) {
                isActive = true;
            }

            link.classList.toggle('active', isActive);
        });
    }

    // Navbar scroll effect
    function handleNavbarScroll() {
        if (navbar && window.scrollY > 20) {
            navbar.classList.add('scrolled');
        } else if (navbar) {
            navbar.classList.remove('scrolled');
        }
    }

    // Mobile menu toggle with smooth animations
    function setMenuOpen(shouldOpen) {
        if (!navMenu || !mobileMenuToggle) return;
        navMenu.classList.toggle('active', shouldOpen);
        if (navLinks && navLinks !== navMenu) navLinks.classList.toggle('active', shouldOpen);
        mobileMenuToggle.setAttribute('aria-expanded', String(shouldOpen));
        document.body.classList.toggle('menu-open', shouldOpen);
    }

    function toggleMobileMenu() {
        if (!navMenu || !mobileMenuToggle) return;
        setMenuOpen(!navMenu.classList.contains('active'));
    }

    function closeMobileMenuOnClickOutside(event) {
        if (!navMenu || !mobileMenuToggle || !navMenu.classList.contains('active')) return;
        if (!navMenu.contains(event.target) && !mobileMenuToggle.contains(event.target)) {
            setMenuOpen(false);
        }
    }

    function closeMobileMenuOnLinkClick() {
        if (!navMenu) return;
        navMenu.addEventListener('click', (event) => {
            if (event.target.closest('a')) setMenuOpen(false);
        });
    }

    // ========== Scroll Animations ==========
    let fadeInObserver = null;

    function getFadeInObserver() {
        if (fadeInObserver || typeof window.IntersectionObserver !== 'function') {
            return fadeInObserver;
        }

        fadeInObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    fadeInObserver.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        return fadeInObserver;
    }

    function initScrollAnimations(scope = document) {
        const fadeElements = scope.querySelectorAll('.fade-in');
        if (!fadeElements.length) return;

        const observer = getFadeInObserver();
        fadeElements.forEach((element) => {
            if (element.dataset.fadeObserved === 'true') {
                return;
            }

            if (!observer) {
                element.classList.add('visible');
                element.dataset.fadeObserved = 'true';
                return;
            }

            observer.observe(element);
            element.dataset.fadeObserved = 'true';
        });
    }

    // ========== Smooth Scrolling ==========
    function initSmoothScrolling() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                const href = this.getAttribute('href');
                if (href !== '#' && href.startsWith('#')) {
                    e.preventDefault();
                    const target = document.querySelector(href);
                    if (target) {
                        const offsetTop = target.offsetTop - 80;
                        window.scrollTo({
                            top: offsetTop,
                            behavior: 'smooth'
                        });
                    }
                }
            });
        });
    }

    // ========== Blog Category Helpers ==========
    const BLOG_CATEGORY_DEFAULTS = [
        'All',
        'Mental Health',
        'Mental Health & Awareness',
        'Self-Care',
        'Tips',
        'New Year Resolutions',
        'Poetry'
    ];

    function normalizeCategory(value) {
        if (!value) return '';
        return value
            .toString()
            .trim()
            .toLowerCase()
            .replace(/&/g, 'and')
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-');
    }

    const existingBloomlyBlog = window.BloomlyBlog || {};

    const normalizeBlogSlug = existingBloomlyBlog.normalizeBlogSlug || function normalizeBlogSlug(value) {
        if (!value) return null;
        let decoded = '';
        try {
            decoded = decodeURIComponent(String(value));
        } catch (error) {
            decoded = String(value);
        }
        const cleaned = decoded
            .trim()
            .toLowerCase()
            .replace(/^\/+/, '')
            .replace(/\/+$/, '')
            .replace(/\.html$/, '')
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-+|-+$/g, '');
        return cleaned || null;
    };

    const resolveBlogSlug = existingBloomlyBlog.resolveBlogSlug || function resolveBlogSlug() {
        const urlParams = new URLSearchParams(window.location.search);
        const slugParam = normalizeBlogSlug(urlParams.get('slug'));
        if (slugParam) return slugParam;

        const compatParam = normalizeBlogSlug(
            urlParams.get('id') || urlParams.get('post') || urlParams.get('postId') || urlParams.get('splat')
        );
        if (compatParam) return compatParam;

        const firstParam = normalizeBlogSlug(urlParams.values().next().value);
        if (firstParam) return firstParam;

        const firstKey = normalizeBlogSlug(urlParams.keys().next().value);
        if (firstKey) return firstKey;

        const pathMatch = window.location.pathname.match(/\/blog\/([^\/?#]+)(?:\/|\.html)?$/);
        const pathSlug = normalizeBlogSlug(pathMatch ? pathMatch[1] : null);
        if (pathSlug) return pathSlug;

        const hashMatch = (window.location.hash || '').match(/\/blog\/([^\/?#]+)(?:\/|\.html)?$/);
        const hashSlug = normalizeBlogSlug(hashMatch ? hashMatch[1] : null);
        if (hashSlug) return hashSlug;

        const refMatch = (document.referrer || '').match(/\/blog\/([^\/?#]+)(?:\/|\.html)?$/);
        return normalizeBlogSlug(refMatch ? refMatch[1] : null);
    };

    function buildCategoryOptions(list) {
        const categories = Array.isArray(list) ? list : [];
        const seen = new Set();
        const results = [];

        categories.forEach((item) => {
            const label = typeof item === 'string' ? item : item?.label;
            if (!label) return;
            const slug = typeof item === 'string'
                ? normalizeCategory(label)
                : normalizeCategory(item.slug || item.label);
            if (!slug || seen.has(slug)) return;
            seen.add(slug);
            results.push({ label, slug });
        });

        return results;
    }

    function getDefaultBlogCategories() {
        return buildCategoryOptions(BLOG_CATEGORY_DEFAULTS);
    }

    function getBlogCategoryFromUrl() {
        const params = new URLSearchParams(window.location.search);
        const value = params.get('category');
        return value ? normalizeCategory(value) : 'all';
    }

    function renderBlogCategoryPanel({ categories, activeSlug, baseUrl } = {}) {
        const panels = document.querySelectorAll('[data-blog-category-panel]');
        if (!panels.length) return null;

        const base = baseUrl || '/blog';
        const categoryList = buildCategoryOptions(categories);
        const active = activeSlug || 'all';

        panels.forEach((panel) => {
            panel.innerHTML = '';
            const fragment = document.createDocumentFragment();
            categoryList.forEach((category) => {
                const link = document.createElement('a');
                link.className = 'blog-category-pill';
                link.textContent = category.label;
                link.dataset.categorySlug = category.slug;
                link.href = category.slug === 'all'
                    ? base
                    : `${base}?category=${encodeURIComponent(category.slug)}`;
                if (category.slug === active) {
                    link.classList.add('is-active');
                }
                fragment.appendChild(link);
            });
            panel.appendChild(fragment);
        });

        return { categories: categoryList, active };
    }

    window.BloomlyBlog = {
        ...existingBloomlyBlog,
        normalizeCategory,
        getDefaultBlogCategories,
        getBlogCategoryFromUrl,
        renderBlogCategoryPanel,
        normalizeBlogSlug,
        resolveBlogSlug
    };

    // ========== Button Hover Effects ==========
    function initButtonEffects() {
        const buttons = document.querySelectorAll('.btn');
        buttons.forEach(btn => {
            btn.addEventListener('mouseenter', function() {
                this.style.transform = 'translateY(-2px)';
            });
            
            btn.addEventListener('mouseleave', function() {
                this.style.transform = 'translateY(0)';
            });
        });
    }

    // ========== Card Hover Effects ==========
    function initCardEffects() {
        const cards = document.querySelectorAll('.card, .blog-card, .glass-card, .writing-card, .why-card');
        cards.forEach(card => {
            card.addEventListener('mouseenter', function() {
                this.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
            });
        });
    }

    // ========== Floating Shapes Animation ==========
    function initFloatingShapes() {
        const shapes = document.querySelectorAll('.floating-shape');
        shapes.forEach((shape, index) => {
            shape.style.animationDelay = `${index * -2}s`;
        });
    }

    // ========== Home Parallax ==========
    function initHomeParallax() {
        const elements = Array.from(document.querySelectorAll('[data-parallax]'));
        if (!elements.length) return;

        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion) return;

        const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        const state = {
            mouseX: 0,
            mouseY: 0,
            scrollY: 0
        };
        let rafId = null;

        const update = () => {
            rafId = null;
            elements.forEach((element) => {
                const depth = parseFloat(element.dataset.parallaxDepth || '12');
                const speed = parseFloat(element.dataset.parallaxSpeed || '0.06');
                const translateX = state.mouseX * depth;
                const translateY = state.mouseY * depth - state.scrollY * speed;
                element.style.transform = `translate3d(${translateX}px, ${translateY}px, 0)`;
            });
        };

        const requestUpdate = () => {
            if (rafId === null) {
                rafId = window.requestAnimationFrame(update);
            }
        };

        if (supportsHover) {
            window.addEventListener('mousemove', (event) => {
                state.mouseX = (event.clientX / window.innerWidth) - 0.5;
                state.mouseY = (event.clientY / window.innerHeight) - 0.5;
                requestUpdate();
            }, { passive: true });
        }

        window.addEventListener('scroll', () => {
            state.scrollY = window.scrollY || 0;
            requestUpdate();
        }, { passive: true });

        requestUpdate();
    }

    // ========== Why Bloomly Cards ==========
    function initWhyBloomlyCards() {
        const cards = Array.from(document.querySelectorAll('[data-why-card]'));
        if (!cards.length) return;

        const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (supportsHover) return;

        const closeAll = () => {
            cards.forEach((card) => {
                card.classList.remove('is-revealed');
                card.setAttribute('aria-expanded', 'false');
            });
        };

        cards.forEach((card) => {
            card.setAttribute('aria-expanded', 'false');
            card.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (card.classList.contains('is-revealed')) {
                    card.classList.remove('is-revealed');
                    card.setAttribute('aria-expanded', 'false');
                } else {
                    closeAll();
                    card.classList.add('is-revealed');
                    card.setAttribute('aria-expanded', 'true');
                }
            });
        });

        document.addEventListener('click', (event) => {
            if (!event.target.closest('[data-why-card]')) {
                closeAll();
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                closeAll();
            }
        });
    }

    // ========== Global Bloomly Additions ==========
    function enhanceFooter() {
        document.querySelectorAll('.footer-section').forEach((section) => {
            const heading = section.querySelector('h4');
            if (!heading) return;
            const headingText = heading.textContent.trim().toLowerCase();

            if (
                isCharlaEnabled() &&
                headingText === 'quick links' &&
                !Array.from(section.querySelectorAll('a')).some((link) => link.textContent.trim() === 'Charla')
            ) {
                const charlaLink = document.createElement('a');
                charlaLink.href = '/appointments';
                charlaLink.textContent = 'Charla';
                const subscribeLink = Array.from(section.querySelectorAll('a')).find((link) => link.textContent.trim() === 'Subscribe');
                section.insertBefore(charlaLink, subscribeLink || null);
            }

            if (headingText === 'quick links' && !Array.from(section.querySelectorAll('a')).some((link) => link.textContent.trim() === 'Terms & Conditions')) {
                const termsLink = document.createElement('a');
                termsLink.href = '/terms';
                termsLink.textContent = 'Terms & Conditions';
                section.appendChild(termsLink);
            }
        });
    }

    // ========== Local Storage Helpers ==========
    function safeStorageGet(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            return null;
        }
    }

    function safeStorageSet(key, value) {
        try {
            window.localStorage.setItem(key, value);
            return true;
        } catch (error) {
            return false;
        }
    }

    function safeJSONParse(value, fallback) {
        if (!value) return fallback;
        try {
            return JSON.parse(value);
        } catch (error) {
            return fallback;
        }
    }

    // ========== Supabase Setup ==========
    // Public Supabase credentials for browser features.
    const SUPABASE_URL = 'https://xmhyjttyarskimsxcfhl.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4';

    // Sitewide Login / Account / Admin nav (+ profile helpers)
    (function ensureAuthNav() {
        if (!document.querySelector('script[data-bloomly-profile-helpers]')) {
            const helpers = document.createElement('script');
            helpers.src = '/public/profile-helpers.js?v=20260804c';
            helpers.defer = true;
            helpers.setAttribute('data-bloomly-profile-helpers', 'true');
            document.head.appendChild(helpers);
        }
        if (document.querySelector('script[data-bloomly-auth-nav]')) return;
        const script = document.createElement('script');
        script.src = '/public/auth-nav.js?v=20261212auth1';
        script.defer = true;
        script.setAttribute('data-bloomly-auth-nav', 'true');
        document.head.appendChild(script);
    })();

    function createSupabaseClient() {
        // Prefer the shared BloomlyAuth client when available.
        if (window.BloomlyAuth && typeof window.BloomlyAuth.getClient === 'function') {
            // getClient is async; sync path falls through until auth-nav is ready
        }
        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
            return null;
        }

        if (SUPABASE_URL === 'SUPABASE_URL' || SUPABASE_ANON_KEY === 'SUPABASE_ANON_KEY') {
            console.warn('Supabase not configured. Replace SUPABASE_URL and SUPABASE_ANON_KEY.');
            return null;
        }

        // Reuse a single module-level client (created once).
        return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }

    const supabaseClient = createSupabaseClient();

    // ========== Post Interactions (Likes + Comments) ==========
    function resolvePostId(container) {
        // Use explicit data-post-id if provided, otherwise derive from the URL
        const explicitId = container.getAttribute('data-post-id');
        if (explicitId && explicitId.trim()) {
            return explicitId.trim();
        }

        const parentPost = container.closest('.post[data-post-id]');
        if (parentPost) {
            const parentId = parentPost.getAttribute('data-post-id');
            if (parentId && parentId.trim()) {
                return parentId.trim();
            }
        }

        const sharedResolve = window.BloomlyBlog?.resolveBlogSlug || resolveBlogSlug;
        return sharedResolve ? sharedResolve() : null;
    }

    function formatTimestamp(isoString) {
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) {
            return 'Just now';
        }
        return date.toLocaleString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function setFormMessage(messageEl, text, type) {
        if (!messageEl) return;
        messageEl.textContent = text || '';
        messageEl.classList.remove('is-success', 'is-error');

        if (type === 'success') {
            messageEl.classList.add('is-success');
        }

        if (type === 'error') {
            messageEl.classList.add('is-error');
        }
    }

    function isSupabaseReady() {
        return Boolean(supabaseClient);
    }

    function subscribeToLikeUpdates(postId, onUpdate) {
        if (!isSupabaseReady() || typeof supabaseClient.channel !== 'function') {
            return null;
        }

        return supabaseClient
            .channel(`likes-${postId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'likes',
                    filter: `post_id=eq.${postId}`
                },
                (payload) => {
                    const newCount = payload?.new?.count;
                    if (typeof newCount === 'number') {
                        onUpdate(newCount);
                    }
                }
            )
            .subscribe();
    }

    async function fetchSupabaseLikeCount(postId) {
        if (!isSupabaseReady()) return null;

        const { data, error } = await supabaseClient
            .from('likes')
            .select('count')
            .eq('post_id', postId)
            .maybeSingle();

        if (error) {
            console.warn('Unable to load like count from Supabase.', error);
            return null;
        }

        if (data && typeof data.count === 'number') {
            return data.count;
        }

        return 0;
    }

    async function upsertSupabaseLikeCount(postId, count) {
        if (!isSupabaseReady()) return false;

        const { error } = await supabaseClient
            .from('likes')
            .upsert({ post_id: postId, count }, { onConflict: 'post_id' });

        if (error) {
            console.warn('Unable to save like count to Supabase.', error);
            return false;
        }

        return true;
    }

    async function fetchSupabaseComments(postId) {
        if (!isSupabaseReady()) return null;

        const { data, error } = await supabaseClient
            .from('comments')
            .select('*')
            .eq('post_id', postId)
            .order('timestamp', { ascending: false });

        if (error) {
            console.warn('Unable to load comments from Supabase.', error);
            return null;
        }

        return data || [];
    }

    async function insertSupabaseComment(postId, nickname, text) {
        if (!isSupabaseReady()) return null;

        const userId = window.BloomlyAuth?.getState()?.user?.id || null;
        const { data, error } = await supabaseClient
            .from('comments')
            .insert({
                post_id: postId,
                nick: nickname || null,
                text,
                ...(userId ? { user_id: userId } : {}),
            })
            .select('*')
            .single();

        if (error) {
            console.warn('Unable to save comment to Supabase.', error);
            return null;
        }

        return data;
    }

    function getCommentAuthorName(comment, profile) {
        const h = window.BloomlyProfile;
        if (profile?.username && h && !h.isDefaultUsername(profile.username)) {
            return profile.username;
        }
        if (profile?.display_name) return profile.display_name;
        return comment.nick || comment.nickname || comment.author || 'Anonymous';
    }

    function getCommentInitials(name) {
        if (window.BloomlyProfile) return window.BloomlyProfile.initials(name);
        const parts = String(name || 'A')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2);
        if (!parts.length) return 'A';
        return parts.map((part) => part.charAt(0).toUpperCase()).join('');
    }

    function isReplyComment(comment) {
        return Boolean(
            comment?.parent_id ||
            comment?.parentId ||
            comment?.reply_to ||
            comment?.replyTo
        );
    }

    async function fetchCommentProfiles(comments) {
        const map = {};
        if (!isSupabaseReady() || !Array.isArray(comments) || !comments.length) return map;
        const ids = Array.from(
            new Set(comments.map((c) => c.user_id).filter(Boolean))
        );
        if (!ids.length) return map;
        const { data, error } = await supabaseClient
            .from('public_profiles')
            .select('id, username, avatar_url, display_name')
            .in('id', ids);
        if (error || !data) return map;
        data.forEach((row) => {
            map[row.id] = row;
        });
        return map;
    }

    function renderComments(list, comments, profileMap) {
        list.innerHTML = '';
        const profiles = profileMap || {};

        if (!comments.length) {
            const empty = document.createElement('p');
            empty.className = 'comment-empty';
            empty.textContent = 'No comments yet. Be the first to share.';
            list.appendChild(empty);
            return;
        }

        comments.forEach((comment, index) => {
            const item = document.createElement('div');
            item.className = 'comment-item';
            if (isReplyComment(comment)) {
                item.classList.add('is-reply');
            }
            if (index < 2) {
                item.classList.add('is-new');
            }

            const profile = comment.user_id ? profiles[comment.user_id] : null;
            const authorName = getCommentAuthorName(comment, profile);
            const avatar = document.createElement('span');
            avatar.className = 'comment-avatar bloomly-avatar';
            if (profile?.avatar_url) {
                const img = document.createElement('img');
                img.className = 'bloomly-avatar-img';
                img.src = profile.avatar_url;
                img.alt = '';
                img.loading = 'lazy';
                avatar.appendChild(img);
            } else {
                avatar.classList.add('bloomly-avatar--initials');
                avatar.textContent = getCommentInitials(authorName);
            }

            const content = document.createElement('div');
            content.className = 'comment-content';

            const meta = document.createElement('div');
            meta.className = 'comment-meta';

            const author = document.createElement('span');
            author.className = 'comment-author';
            author.textContent = authorName;

            const time = document.createElement('span');
            time.className = 'comment-time';
            time.textContent = formatTimestamp(comment.timestamp);

            meta.appendChild(author);
            if (isReplyComment(comment)) {
                const replyLabel = document.createElement('span');
                replyLabel.className = 'comment-reply-label';
                replyLabel.textContent = 'Reply';
                meta.appendChild(replyLabel);
            }
            meta.appendChild(time);

            const text = document.createElement('p');
            text.className = 'comment-text';
            text.textContent = comment.text || '';

            content.appendChild(meta);
            content.appendChild(text);
            item.appendChild(avatar);
            item.appendChild(content);
            list.appendChild(item);
        });
    }

    async function initLikeButton(container, postId) {
        const likeButtons = Array.from(container.querySelectorAll('[data-like-button]'));
        const likeCountEls = Array.from(container.querySelectorAll('[data-like-count]'));
        if (!likeButtons.length || !likeCountEls.length) return;

        const likedKey = `bloomly:liked:${postId}`;
        const countKey = `bloomly:like-count:${postId}`;

        let likeCount = 0;
        const supabaseCount = await fetchSupabaseLikeCount(postId);

        if (typeof supabaseCount === 'number') {
            likeCount = supabaseCount;
        } else {
            likeCount = parseInt(safeStorageGet(countKey) || '0', 10);
            if (Number.isNaN(likeCount) || likeCount < 0) {
                likeCount = 0;
            }
        }

        let liked = safeStorageGet(likedKey) === 'true';
        const setBusyState = (isBusy) => {
            likeButtons.forEach((button) => {
                button.disabled = isBusy;
            });
        };

        const updateLikeUI = () => {
            likeCountEls.forEach((countEl) => {
                countEl.textContent = `${likeCount} like${likeCount === 1 ? '' : 's'}`;
            });

            likeButtons.forEach((button) => {
                const likeText = button.querySelector('.like-text');
                button.classList.toggle('liked', liked);
                button.setAttribute('aria-pressed', liked ? 'true' : 'false');
                button.disabled = liked;
                if (likeText) {
                    likeText.textContent = liked ? 'Liked' : 'Like';
                }
            });
        };

        updateLikeUI();

        subscribeToLikeUpdates(postId, (newCount) => {
            likeCount = newCount;
            updateLikeUI();
        });

        likeButtons.forEach((button) => {
            button.addEventListener('click', async () => {
                // Likes require a signed-in Bloomly member.
                if (!window.BloomlyAuth) {
                    window.location.href = '/login/?next=' + encodeURIComponent(
                        window.location.pathname + window.location.search
                    );
                    return;
                }
                const authed = await window.BloomlyAuth.requireUser({
                    message: 'Log in to like this post.',
                });
                if (!authed?.user) return;

                // Prevent multiple likes per browser by storing a flag
                if (liked) return;
                liked = true;
                likeCount += 1;
                safeStorageSet(likedKey, 'true');
                updateLikeUI();
                setBusyState(true);

                if (isSupabaseReady()) {
                    try {
                        if (window.BloomlyAuth?.getState()?.user) {
                            await supabaseClient.from('user_post_likes').insert({
                                post_id: postId,
                                user_id: window.BloomlyAuth.getState().user.id,
                            });
                        }
                    } catch (e) {
                        // ignore duplicate like rows
                    }
                    const saved = await upsertSupabaseLikeCount(postId, likeCount);
                    if (!saved) {
                        // Fallback to local storage if Supabase write fails
                        safeStorageSet(countKey, String(likeCount));
                    }
                } else {
                    safeStorageSet(countKey, String(likeCount));
                }

                setBusyState(false);
                updateLikeUI();
            });
        });
    }

    async function initComments(container, postId) {
        const form = container.querySelector('[data-comment-form]');
        const list = container.querySelector('[data-comment-list]');
        const messageEl = container.querySelector('[data-comment-message]');
        const commentPanel = container.querySelector('[data-comment-panel]');
        const commentPanelBody = container.querySelector('[data-comment-panel-body]');
        const drawerToggle = document.querySelector('[data-comment-drawer-toggle]');
        const drawerClose = container.querySelector('[data-comment-drawer-close]');
        const drawerOverlay = document.querySelector('[data-comment-drawer-overlay]');
        if (!form || !list) return;

        let isDrawerOpen = false;
        let drawerLocked = false;

        const setDrawerState = (open) => {
            const nextOpen = Boolean(open);
            if (nextOpen === isDrawerOpen) return;

            isDrawerOpen = nextOpen;
            document.body.classList.toggle('comment-drawer-open', nextOpen);

            if (commentPanel) {
                commentPanel.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
            }

            if (drawerOverlay) {
                if (nextOpen) {
                    drawerOverlay.hidden = false;
                } else {
                    drawerOverlay.hidden = true;
                }
            }

            if (drawerToggle) {
                drawerToggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
                drawerToggle.textContent = nextOpen ? 'Close comments' : 'Comments';
            }

            if (nextOpen && !drawerLocked) {
                lockUiOverlay();
                drawerLocked = true;
            } else if (!nextOpen && drawerLocked) {
                unlockUiOverlay();
                drawerLocked = false;
            }
        };

        if (drawerToggle && commentPanelBody) {
            if (!commentPanelBody.id) {
                commentPanelBody.id = `post-comments-panel-${postId}`;
            }
            drawerToggle.setAttribute('aria-controls', commentPanelBody.id);
            drawerToggle.addEventListener('click', (event) => {
                event.preventDefault();
                if (document.body.classList.contains('snippet-modal-open')) {
                    return;
                }
                setDrawerState(!isDrawerOpen);
            });
        }

        if (drawerClose) {
            drawerClose.addEventListener('click', () => {
                setDrawerState(false);
            });
        }

        if (drawerOverlay) {
            drawerOverlay.addEventListener('click', () => {
                setDrawerState(false);
            });
        }

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            if (document.body.classList.contains('snippet-modal-open')) return;
            if (isDrawerOpen) {
                setDrawerState(false);
            }
        });

        const commentsKey = `bloomly:comments:${postId}`;
        let comments = [];
        const supabaseComments = await fetchSupabaseComments(postId);

        if (Array.isArray(supabaseComments)) {
            comments = supabaseComments;
        } else {
            comments = safeJSONParse(safeStorageGet(commentsKey), []);
            if (!Array.isArray(comments)) {
                comments = [];
            }
        }

        let commentProfiles = await fetchCommentProfiles(comments);
        renderComments(list, comments, commentProfiles);

        // Hide the comment form until the visitor is signed in.
        const authState = window.BloomlyAuth?.getState?.();
        const nicknameField = form.querySelector('input[name="nickname"]')?.closest('label');
        if (nicknameField) nicknameField.hidden = true;
        if (!authState?.user) {
            form.hidden = true;
            let loginHint = container.querySelector('[data-comment-login-hint]');
            if (!loginHint) {
                loginHint = document.createElement('p');
                loginHint.className = 'comment-login-hint';
                loginHint.setAttribute('data-comment-login-hint', 'true');
                form.insertAdjacentElement('beforebegin', loginHint);
            }
            const loginHref =
                window.BloomlyAuth?.loginUrl?.() ||
                '/login/?next=' + encodeURIComponent(window.location.pathname + window.location.search);
            loginHint.hidden = false;
            loginHint.innerHTML = `<a href="${loginHref}">Log in</a> to leave a comment.`;
        } else {
            form.hidden = false;
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            // Comments require a signed-in Bloomly member.
            if (!window.BloomlyAuth) {
                window.location.href = '/login/?next=' + encodeURIComponent(
                    window.location.pathname + window.location.search
                );
                return;
            }
            const authed = await window.BloomlyAuth.requireUser({
                message: 'Log in to leave a comment.',
            });
            if (!authed?.user) return;

            const commentInput = form.querySelector('textarea[name="comment"]');
            const h = window.BloomlyProfile;
            const nickname =
                (h ? h.displayName(authed.profile, authed.user) : authed.profile?.username) ||
                authed.profile?.display_name ||
                'Member';
            const text = commentInput ? commentInput.value.trim() : '';

            if (!text) {
                setFormMessage(messageEl, 'Please write a comment before submitting.', 'error');
                if (commentInput) {
                    commentInput.focus();
                }
                return;
            }

            if (!isSupabaseReady()) {
                setFormMessage(messageEl, 'Comments need an online connection. Please try again.', 'error');
                return;
            }

            const savedComment = await insertSupabaseComment(postId, nickname, text);
            if (!savedComment) {
                setFormMessage(messageEl, 'Unable to save comment. Please try again.', 'error');
                return;
            }

            comments.unshift(savedComment);
            commentProfiles[authed.user.id] = {
                id: authed.user.id,
                username: authed.profile?.username,
                avatar_url: authed.profile?.avatar_url,
                display_name: authed.profile?.display_name,
            };
            renderComments(list, comments, commentProfiles);
            setFormMessage(messageEl, 'Thanks! Your comment is now public.', 'success');

            if (!isDrawerOpen) {
                setDrawerState(true);
            }

            if (commentInput) {
                commentInput.value = '';
            }
        });
    }

    async function initPostInteractions() {
        const postBlocks = Array.from(document.querySelectorAll('.post'));
        const interactionBlocks = postBlocks.length
            ? postBlocks
            : Array.from(document.querySelectorAll('[data-post-interactions]'));

        if (!interactionBlocks.length) return;

        if (document.body.dataset.postSlugMissing === 'true' || document.body.dataset.postUnavailable === 'true') {
            return;
        }

        for (const block of interactionBlocks) {
            const postId = resolvePostId(block);
            if (!postId) {
                continue;
            }

            // Store the resolved ID to keep multiple components consistent
            block.setAttribute('data-post-id', postId);
            await initLikeButton(block, postId);
            await initComments(block, postId);
        }
    }

    // ========== Blog Snippet Share ==========
    function getSnippetThemeConfig(theme) {
        const normalized = String(theme || 'gradient').toLowerCase();

        if (normalized === 'dark') {
            return {
                textColor: '#f5f7ff',
                metaColor: 'rgba(245, 247, 255, 0.88)',
                accentColor: 'rgba(166, 190, 255, 0.85)',
                backgroundPainter(ctx, width, height) {
                    const gradient = ctx.createLinearGradient(0, 0, width, height);
                    gradient.addColorStop(0, '#111827');
                    gradient.addColorStop(0.5, '#1f2937');
                    gradient.addColorStop(1, '#3b425a');
                    ctx.fillStyle = gradient;
                    ctx.fillRect(0, 0, width, height);
                }
            };
        }

        if (normalized === 'pastel') {
            return {
                textColor: '#1f3158',
                metaColor: 'rgba(31, 49, 88, 0.82)',
                accentColor: 'rgba(168, 123, 255, 0.72)',
                backgroundPainter(ctx, width, height) {
                    const gradient = ctx.createLinearGradient(0, 0, width, height);
                    gradient.addColorStop(0, '#fdf2ff');
                    gradient.addColorStop(0.45, '#e6f2ff');
                    gradient.addColorStop(1, '#ffe4f2');
                    ctx.fillStyle = gradient;
                    ctx.fillRect(0, 0, width, height);
                }
            };
        }

        if (normalized === 'minimal') {
            return {
                textColor: '#1c2440',
                metaColor: 'rgba(28, 36, 64, 0.75)',
                accentColor: 'rgba(28, 36, 64, 0.3)',
                backgroundPainter(ctx, width, height) {
                    const gradient = ctx.createLinearGradient(0, 0, width, height);
                    gradient.addColorStop(0, '#ffffff');
                    gradient.addColorStop(0.55, '#f5f8ff');
                    gradient.addColorStop(1, '#eef2fb');
                    ctx.fillStyle = gradient;
                    ctx.fillRect(0, 0, width, height);
                }
            };
        }
        return {
            textColor: '#ffffff',
            metaColor: 'rgba(255, 255, 255, 0.9)',
            accentColor: 'rgba(255, 255, 255, 0.62)',
            backgroundPainter(ctx, width, height) {
                const gradient = ctx.createLinearGradient(0, 0, width, height);
                gradient.addColorStop(0, '#6d6af8');
                gradient.addColorStop(0.55, '#5ea8ff');
                gradient.addColorStop(1, '#ff7bb6');
                ctx.fillStyle = gradient;
                ctx.fillRect(0, 0, width, height);
            }
        };
    }

    function wrapCanvasText(ctx, text, maxWidth) {
        const words = String(text || '').split(/\s+/).filter(Boolean);
        const lines = [];
        let currentLine = '';

        words.forEach((word) => {
            const nextLine = currentLine ? `${currentLine} ${word}` : word;
            if (ctx.measureText(nextLine).width <= maxWidth) {
                currentLine = nextLine;
            } else {
                if (currentLine) {
                    lines.push(currentLine);
                }
                currentLine = word;
            }
        });

        if (currentLine) {
            lines.push(currentLine);
        }

        return lines;
    }

    function sanitizeSnippetText(text, maxLength = 320) {
        const normalized = String(text || '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!normalized) return '';
        if (normalized.length <= maxLength) return normalized;

        return `${normalized.slice(0, maxLength - 1).trimEnd()}...`;
    }

    function renderSnippetCanvas(canvas, snippet, theme, articleTitle) {
        if (!canvas || typeof canvas.getContext !== 'function') return false;
        const context = canvas.getContext('2d');
        if (!context) return false;

        const width = Number(canvas.width || 1080);
        const height = Number(canvas.height || 1920);
        const padding = 110;
        const maxTextWidth = width - (padding * 2);
        const safeTitle = sanitizeSnippetText(articleTitle || 'Bloomly Blog', 78);
        const safeSnippet = sanitizeSnippetText(snippet, 360);
        const themeConfig = getSnippetThemeConfig(theme);

        themeConfig.backgroundPainter(context, width, height);

        context.save();
        context.globalAlpha = 0.22;
        context.fillStyle = '#ffffff';
        context.beginPath();
        context.arc(width - 120, 150, 170, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.arc(130, height - 130, 200, 0, Math.PI * 2);
        context.fill();
        context.restore();

        context.save();
        context.fillStyle = 'rgba(0, 0, 0, 0.13)';
        context.fillRect(56, 56, width - 112, height - 112);
        context.restore();

        context.save();
        context.fillStyle = themeConfig.textColor;
        context.globalAlpha = 0.95;
        context.font = '700 40px Poppins, Nunito, sans-serif';
        context.fillText('BLOOMLY SNIPPET', padding, 170);
        context.restore();

        context.save();
        context.fillStyle = themeConfig.accentColor;
        context.font = '700 220px Poppins, Nunito, sans-serif';
        context.fillText('“', padding - 18, 430);
        context.restore();

        let fontSize = 76;
        let lineHeight = 1.32;
        let lines = [];
        const maxLines = 11;
        while (fontSize >= 50) {
            context.font = `700 ${fontSize}px Poppins, Nunito, sans-serif`;
            lines = wrapCanvasText(context, safeSnippet, maxTextWidth);
            if (lines.length <= maxLines) {
                break;
            }
            fontSize -= 2;
            lineHeight = 1.3;
        }

        context.save();
        context.fillStyle = themeConfig.textColor;
        context.font = `700 ${fontSize}px Poppins, Nunito, sans-serif`;
        context.textBaseline = 'top';
        let textY = 445;
        const computedLineHeight = Math.round(fontSize * lineHeight);
        lines.forEach((line, index) => {
            if (index >= maxLines) return;
            context.fillText(line, padding, textY);
            textY += computedLineHeight;
        });
        context.restore();

        context.save();
        const authorSource = document.body?.dataset?.postAuthor || '';
        const authorLine = authorSource
            ? `By ${sanitizeSnippetText(authorSource, 60)}`
            : 'By Bloomly Team';
        context.fillStyle = themeConfig.metaColor;
        context.font = '600 38px Poppins, Nunito, sans-serif';
        context.fillText(`Bloomly Blog • ${safeTitle}`, padding, height - 248);
        context.font = '500 33px Poppins, Nunito, sans-serif';
        context.fillText(authorLine, padding, height - 198);
        context.font = '600 34px Poppins, Nunito, sans-serif';
        context.fillText('@bloomly', padding, height - 148);
        context.restore();

        return true;
    }

    function initSnippetShareCards() {
        // Spotify-style snippet sharing has been removed from the blog post experience.
        return;
        const articleBody = document.getElementById('articleBody');
        const articleTitle = document.getElementById('articleTitle');
        const articleAuthor = document.querySelector('[data-post-author]');
        const floatShare = document.querySelector('[data-snippet-float-share]');
        const modalOverlay = document.querySelector('[data-snippet-modal-overlay]');
        const modalClose = modalOverlay?.querySelector('[data-snippet-modal-close]');
        const previewCard = modalOverlay?.querySelector('[data-snippet-preview]');
        const previewText = modalOverlay?.querySelector('[data-snippet-preview-text]');
        const previewMeta = modalOverlay?.querySelector('[data-snippet-preview-meta]');
        const message = modalOverlay?.querySelector('[data-snippet-message]');
        const downloadButton = modalOverlay?.querySelector('[data-snippet-download]');
        const shareInstagram = modalOverlay?.querySelector('[data-snippet-share-instagram]');
        const shareWhatsApp = modalOverlay?.querySelector('[data-snippet-share-whatsapp]');
        const shareX = modalOverlay?.querySelector('[data-snippet-share-x]');
        const canvas = modalOverlay?.querySelector('[data-snippet-canvas]');
        const themeButtons = Array.from(modalOverlay?.querySelectorAll('[data-snippet-theme]') || []);

        if (!articleBody || !floatShare || !modalOverlay || !previewCard || !previewText || !downloadButton || !canvas || !themeButtons.length) {
            return;
        }

        let selectedSnippet = '';
        let activeTheme = 'gradient';
        let modalLocked = false;

        const defaultText = previewText.textContent || 'Select text from the article to preview it here.';

        function setMessage(text, tone = 'neutral') {
            if (!message) return;
            message.textContent = text || '';
            message.classList.remove('is-error', 'is-success');
            if (tone === 'error') message.classList.add('is-error');
            if (tone === 'success') message.classList.add('is-success');
        }

        function getShareCaption() {
            const titleText = sanitizeSnippetText(articleTitle?.textContent || 'Bloomly Blog', 88);
            return `"${selectedSnippet}" — ${titleText} | Bloomly`;
        }

        function updatePreviewContent() {
            previewText.textContent = selectedSnippet || defaultText;
            const titleText = sanitizeSnippetText(articleTitle?.textContent || 'Bloomly Blog', 72);
            if (previewMeta) {
                const authorSource = document.body?.dataset?.postAuthor || 'Bloomly Team';
                previewMeta.textContent = `Bloomly Blog · ${titleText} · By ${sanitizeSnippetText(authorSource, 48)}`;
            }
        }

        function updateThemeUI() {
            previewCard.classList.remove('theme-gradient', 'theme-dark', 'theme-pastel', 'theme-minimal');
            previewCard.classList.add(`theme-${activeTheme}`);

            themeButtons.forEach((button) => {
                const theme = String(button.getAttribute('data-snippet-theme') || '');
                button.classList.toggle('is-active', theme === activeTheme);
            });
        }

        function hideFloatShare() {
            floatShare.classList.remove('is-visible');
            floatShare.hidden = true;
        }

        function showFloatShareAt(rangeRect) {
            if (!rangeRect) {
                hideFloatShare();
                return;
            }
            const horizontalPadding = 16;
            const top = Math.max(84, rangeRect.top + window.scrollY - 44);
            const preferredLeft = rangeRect.left + window.scrollX + (rangeRect.width / 2);
            const clampedLeft = Math.min(
                window.scrollX + window.innerWidth - horizontalPadding,
                Math.max(window.scrollX + horizontalPadding, preferredLeft)
            );

            floatShare.style.top = `${top}px`;
            floatShare.style.left = `${clampedLeft}px`;
            floatShare.hidden = false;
            window.requestAnimationFrame(() => {
                floatShare.classList.add('is-visible');
            });
        }

        function getSelectionFromArticle() {
            const selection = window.getSelection();
            if (!selection || selection.isCollapsed || !selection.rangeCount) {
                return { text: '', rect: null };
            }

            const range = selection.getRangeAt(0);
            const containerNode = range.commonAncestorContainer;
            const hostNode = containerNode.nodeType === Node.TEXT_NODE ? containerNode.parentNode : containerNode;

            if (!hostNode || !articleBody.contains(hostNode)) {
                return { text: '', rect: null };
            }

            const text = sanitizeSnippetText(selection.toString(), 320);
            if (!text) {
                return { text: '', rect: null };
            }

            return { text, rect: range.getBoundingClientRect() };
        }

        function syncSelectionShareButton() {
            if (document.body.classList.contains('snippet-modal-open')) return;
            const next = getSelectionFromArticle();
            if (!next.text) {
                hideFloatShare();
                return;
            }

            selectedSnippet = next.text;
            updatePreviewContent();
            showFloatShareAt(next.rect);
        }

        function openModal() {
            if (!selectedSnippet) {
                setMessage('Select text first to create a share card.', 'error');
                return;
            }
            modalOverlay.hidden = false;
            modalOverlay.setAttribute('aria-hidden', 'false');
            document.body.classList.add('snippet-modal-open');
            window.requestAnimationFrame(() => {
                modalOverlay.classList.add('is-open');
            });
            if (!modalLocked) {
                lockUiOverlay();
                modalLocked = true;
            }
            hideFloatShare();
        }

        function closeModal() {
            modalOverlay.classList.remove('is-open');
            modalOverlay.setAttribute('aria-hidden', 'true');
            document.body.classList.remove('snippet-modal-open');
            window.setTimeout(() => {
                if (!modalOverlay.classList.contains('is-open')) {
                    modalOverlay.hidden = true;
                }
            }, 280);
            if (modalLocked) {
                unlockUiOverlay();
                modalLocked = false;
            }
        }

        function exportSnippetCard(onSuccess) {
            if (!selectedSnippet) {
                setMessage('Select a sentence or paragraph from the article first.', 'error');
                return;
            }

            const rendered = renderSnippetCanvas(
                canvas,
                selectedSnippet,
                activeTheme,
                articleTitle?.textContent || 'Bloomly Blog'
            );

            if (!rendered) {
                setMessage('Unable to generate share card on this browser.', 'error');
                return;
            }

            const filename = `bloomly-snippet-${activeTheme}-${Date.now()}.png`;

            if (typeof canvas.toBlob === 'function') {
                canvas.toBlob((blob) => {
                    if (!blob) {
                        setMessage('Unable to generate share image. Please try again.', 'error');
                        return;
                    }

                    if (typeof onSuccess === 'function') {
                        onSuccess({ blob, filename });
                        return;
                    }

                    const blobUrl = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = blobUrl;
                    link.download = filename;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(blobUrl), 1200);
                    setMessage('Share card downloaded. Post it to Instagram Stories or anywhere.', 'success');
                }, 'image/png');
                return;
            }

            try {
                const fallbackUrl = canvas.toDataURL('image/png');
                const link = document.createElement('a');
                link.href = fallbackUrl;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                link.remove();
                setMessage('Share card downloaded. Post it to Instagram Stories or anywhere.', 'success');
            } catch (error) {
                console.error('Snippet card export failed', error);
                setMessage('Unable to download right now. Please try again.', 'error');
            }
        }

        async function copyCaptionToClipboard(caption) {
            if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
                return false;
            }
            try {
                await navigator.clipboard.writeText(caption);
                return true;
            } catch (error) {
                return false;
            }
        }

        function openShareWindow(url) {
            window.open(url, '_blank', 'noopener,noreferrer,width=680,height=760');
        }

        function shareToX() {
            if (!selectedSnippet) {
                setMessage('Select text first to share.', 'error');
                return;
            }
            const caption = getShareCaption();
            const shareUrl = new URL('https://twitter.com/intent/tweet');
            shareUrl.searchParams.set('text', caption);
            shareUrl.searchParams.set('url', window.location.href);
            openShareWindow(shareUrl.toString());
            setMessage('Opened X share window.', 'success');
        }

        function shareToWhatsApp() {
            if (!selectedSnippet) {
                setMessage('Select text first to share.', 'error');
                return;
            }
            const caption = `${getShareCaption()} ${window.location.href}`;
            const shareUrl = new URL('https://wa.me/');
            shareUrl.searchParams.set('text', caption);
            openShareWindow(shareUrl.toString());
            setMessage('Opened WhatsApp share window.', 'success');
        }

        async function shareToInstagram() {
            if (!selectedSnippet) {
                setMessage('Select text first to share.', 'error');
                return;
            }
            exportSnippetCard(async () => {
                const copied = await copyCaptionToClipboard(getShareCaption());
                openShareWindow('https://www.instagram.com/');
                if (copied) {
                    setMessage('Card downloaded. Caption copied — paste it in Instagram.', 'success');
                } else {
                    setMessage('Card downloaded. Open Instagram and add your caption.', 'success');
                }
            });
        }

        floatShare.addEventListener('click', (event) => {
            event.preventDefault();
            openModal();
        });

        if (modalClose) {
            modalClose.addEventListener('click', closeModal);
        }

        modalOverlay.addEventListener('click', (event) => {
            if (event.target === modalOverlay) {
                closeModal();
            }
        });

        downloadButton.addEventListener('click', () => {
            exportSnippetCard();
        });

        if (shareInstagram) {
            shareInstagram.addEventListener('click', shareToInstagram);
        }
        if (shareWhatsApp) {
            shareWhatsApp.addEventListener('click', shareToWhatsApp);
        }
        if (shareX) {
            shareX.addEventListener('click', shareToX);
        }

        themeButtons.forEach((button) => {
            button.addEventListener('click', () => {
                const nextTheme = String(button.getAttribute('data-snippet-theme') || 'gradient');
                activeTheme = nextTheme;
                updateThemeUI();
                updatePreviewContent();
            });
        });

        document.addEventListener('selectionchange', () => {
            if (document.activeElement && /input|textarea/i.test(document.activeElement.tagName)) {
                return;
            }
            syncSelectionShareButton();
        });
        articleBody.addEventListener('mouseup', () => window.requestAnimationFrame(syncSelectionShareButton));
        articleBody.addEventListener('keyup', () => window.requestAnimationFrame(syncSelectionShareButton));
        articleBody.addEventListener('touchend', () => window.setTimeout(syncSelectionShareButton, 20));

        window.addEventListener('scroll', hideFloatShare, { passive: true });
        window.addEventListener('resize', hideFloatShare);

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && modalOverlay.classList.contains('is-open')) {
                closeModal();
            }
        });

        updateThemeUI();
        updatePreviewContent();
    }

    // ========== Newsletter Signup ==========
    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function isSupabaseFunctionsReady() {
        return Boolean(
            supabaseClient &&
            supabaseClient.functions &&
            typeof supabaseClient.functions.invoke === 'function'
        );
    }

    function parseFunctionError(error) {
        if (!error) return null;

        const context = error.context || {};
        let payload = context.body;
        let payloadObject = null;

        if (payload && typeof payload === 'string') {
            try {
                payloadObject = JSON.parse(payload);
            } catch (parseError) {
                payloadObject = null;
            }
        } else if (payload && typeof payload === 'object') {
            payloadObject = payload;
        }

        return {
            status: context.status,
            message: payloadObject?.error || payloadObject?.message || error.message,
            payload: payloadObject,
            original: error
        };
    }

    function resolveNewsletterErrorMessage(errorInfo) {
        if (!errorInfo) {
            return 'Subscription failed. Please try again.';
        }

        const message = String(errorInfo.message || '').toLowerCase();

        if (errorInfo.status === 400 && message.includes('email')) {
            return 'Please enter a valid email address.';
        }

        if (message.includes('already') || message.includes('duplicate')) {
            return 'You are already subscribed.';
        }

        if (message.includes('network') || message.includes('fetch')) {
            return 'Network error. Please try again.';
        }

        if (errorInfo.status === 401 || errorInfo.status === 403) {
            return 'Subscription service is unavailable right now.';
        }

        return 'Subscription failed. Please try again.';
    }

    function isDuplicateDatabaseError(error) {
        const message = String(error?.message || '').toLowerCase();
        return error?.code === '23505' || message.includes('duplicate') || message.includes('unique');
    }

    function resolveDirectInsertErrorMessage(error) {
        if (!error) {
            return 'Subscription failed. Please try again.';
        }

        if (isDuplicateDatabaseError(error)) {
            return 'You are already subscribed.';
        }

        const message = String(error.message || '').toLowerCase();
        if (message.includes('row-level security') || message.includes('permission')) {
            return 'Subscription service is unavailable right now.';
        }

        if (message.includes('does not exist')) {
            return 'Subscription service is unavailable right now.';
        }

        return 'Subscription failed. Please try again.';
    }

    async function insertSubscriberDirect(email) {
        if (!isSupabaseReady()) {
            return { status: 'error', error: new Error('Supabase client unavailable') };
        }

        const { error } = await supabaseClient
            .from('subscribers')
            .insert({ email });

        if (error) {
            if (isDuplicateDatabaseError(error)) {
                return { status: 'already_subscribed' };
            }
            return { status: 'error', error };
        }

        return { status: 'subscribed' };
    }

    function setNewsletterLoading(form, button, isLoading) {
        if (button) {
            if (!button.dataset.defaultLabel) {
                button.dataset.defaultLabel = button.textContent || 'Subscribe';
            }
            button.textContent = isLoading ? 'Subscribing...' : button.dataset.defaultLabel;
            button.disabled = isLoading;
            button.classList.toggle('is-loading', isLoading);
        }

        if (form) {
            form.dataset.submitting = isLoading ? 'true' : 'false';
            form.setAttribute('aria-busy', isLoading ? 'true' : 'false');
        }
    }

    function redirectToSubscribeThanks(status) {
        const target = status === 'already_subscribed'
            ? '/subscribe/thanks/?already=1'
            : '/subscribe/thanks/';
        window.location.assign(target);
    }

    function initNewsletterForms() {
        const forms = document.querySelectorAll('[data-newsletter-form]');
        if (!forms.length) return;

        forms.forEach(form => {
            const emailInput = form.querySelector('input[name="email"]');
            const nameInput = form.querySelector('input[name="name"]');
            const termsInput = form.querySelector('input[name="terms"]');
            const messageEl = form.querySelector('[data-newsletter-message]');
            const submitButton = form.querySelector('button[type="submit"]');
            if (!emailInput) return;

            form.addEventListener('submit', async (event) => {
                event.preventDefault();

                if (form.dataset.submitting === 'true') {
                    return;
                }

                const email = emailInput.value.trim().toLowerCase();
                const name = nameInput ? nameInput.value.trim() : '';
                if (!isValidEmail(email)) {
                    setFormMessage(messageEl, 'Please enter a valid email address.', 'error');
                    emailInput.focus();
                    return;
                }

                if (termsInput && !termsInput.checked) {
                    setFormMessage(messageEl, 'Please agree to the Terms & Conditions before subscribing.', 'error');
                    termsInput.focus();
                    return;
                }

                setFormMessage(messageEl, '', null);
                setNewsletterLoading(form, submitButton, true);

                try {
                    if (isSupabaseFunctionsReady()) {
                        const { data, error } = await supabaseClient.functions.invoke(
                            'subscribe-newsletter',
                            { body: { email, name: name || null } }
                        );

                        if (error) {
                            const errorInfo = parseFunctionError(error);
                            console.error('Newsletter subscription failed', errorInfo);
                            if (isSupabaseReady()) {
                                const fallbackResult = await insertSubscriberDirect(email);
                                if (fallbackResult.status === 'subscribed') {
                                    redirectToSubscribeThanks('subscribed');
                                    return;
                                }

                                if (fallbackResult.status === 'already_subscribed') {
                                    redirectToSubscribeThanks('already_subscribed');
                                    return;
                                }

                                if (fallbackResult.status === 'error') {
                                    console.error('Newsletter direct insert failed', fallbackResult.error);
                                    setFormMessage(
                                        messageEl,
                                        resolveDirectInsertErrorMessage(fallbackResult.error),
                                        'error'
                                    );
                                    return;
                                }
                            }

                            setFormMessage(messageEl, resolveNewsletterErrorMessage(errorInfo), 'error');
                            return;
                        }

                        if (!data || !data.status) {
                            console.error('Newsletter subscription returned no status', data);
                            setFormMessage(messageEl, 'Subscription failed. Please try again.', 'error');
                            return;
                        }

                        if (data.status === 'already_subscribed') {
                            redirectToSubscribeThanks('already_subscribed');
                            return;
                        }

                        if (data.status !== 'subscribed') {
                            console.error('Unexpected newsletter response', data);
                            setFormMessage(messageEl, 'Subscription failed. Please try again.', 'error');
                            return;
                        }

                        const emailStatus = data.email_status || null;
                        if (emailStatus === 'failed' || emailStatus === 'skipped' || !emailStatus) {
                            redirectToSubscribeThanks('subscribed');
                            return;
                        }

                        redirectToSubscribeThanks('subscribed');
                    } else if (isSupabaseReady()) {
                        const fallbackResult = await insertSubscriberDirect(email);
                        if (fallbackResult.status === 'subscribed') {
                            redirectToSubscribeThanks('subscribed');
                        } else if (fallbackResult.status === 'already_subscribed') {
                            redirectToSubscribeThanks('already_subscribed');
                        } else if (fallbackResult.status === 'error') {
                            console.error('Newsletter direct insert failed', fallbackResult.error);
                            setFormMessage(
                                messageEl,
                                resolveDirectInsertErrorMessage(fallbackResult.error),
                                'error'
                            );
                        } else {
                            setFormMessage(messageEl, 'Subscription failed. Please try again.', 'error');
                        }
                    } else {
                        console.warn('Supabase not configured; saving locally.');
                        const storageKey = 'bloomly:newsletter-emails';
                        const stored = safeJSONParse(safeStorageGet(storageKey), []);
                        const emails = Array.isArray(stored) ? stored : [];
                        const alreadySubscribed = emails.includes(email);

                        if (!alreadySubscribed) {
                            emails.push(email);
                            safeStorageSet(storageKey, JSON.stringify(emails));
                        }

                        setFormMessage(
                            messageEl,
                            alreadySubscribed
                                ? 'We could not reach the signup service. Your email is saved on this device.'
                                : 'We could not reach the signup service. Your email is saved on this device.',
                            'error'
                        );
                    }

                    emailInput.value = '';
                    if (nameInput) {
                        nameInput.value = '';
                    }
                } catch (error) {
                    console.error('Newsletter subscription error', error);
                    setFormMessage(messageEl, 'Subscription failed. Please try again.', 'error');
                } finally {
                    setNewsletterLoading(form, submitButton, false);
                }
            });
        });
    }

    // ========== Bloomly Team Data ==========
    const BLOOMLY_TEAM_MEMBERS = [
        {
            id: 'manuel-muhunami',
            slug: 'manuel-muhunami',
            name: 'Manuel Muhunami',
            role: 'Founder & Lead Builder',
            country: 'Kenya',
            image: '/images/team/manuel-muhunami-avatar-800.webp?v=20260805b',
            accent: 'sage',
            details: [
                'Product building',
                'Writing',
                'Youth listening',
                'Debate'
            ],
            panelSummary: 'Keeps Bloomly focused on honest writing, safer support, and careful product work.',
            summary: 'Builds Bloomly and writes for young people who need a calmer place to think.',
            story: `I used to think growing up would feel like becoming more certain.

Instead, it felt like losing pieces of myself I didn't even realize I needed.

High school wasn't what I expected. I thought it would be loud laughter, unbreakable friendships, and moments that would last forever. And for a while, it was. But somewhere along the way, things changed.

People changed.

Or maybe... they just became more of who they already were.

I remember sitting in a room full of people I once called my friends, and feeling completely alone. Conversations became quieter when I walked in. Jokes were made at my expense, disguised as "just playing." And the things that made me me - my voice, my reactions, my personality - slowly became things I started to question.

There's a specific kind of pain that comes with being rejected by people you never thought you'd lose.

Not a loud, dramatic pain.
But a quiet one.

The kind that makes you overthink everything.
The kind that makes you ask yourself, "Was it me?"

And for a long time, I thought it was.

I tried to adjust. To be less of a problem. Less expressive. Less noticeable. I thought if I could just become easier to accept, things would go back to how they were.

But they didn't.

And that's when I realized something uncomfortable:

Sometimes, people don't leave because you're not enough.
They leave because you're no longer willing to shrink yourself.

That realization didn't fix everything overnight. There were still days I felt angry. Days I felt misunderstood. Days I questioned my worth.

But slowly, something started to change.

I stopped trying to perform for people who had already decided who I was.

I started paying attention to the things that actually mattered to me - learning, growing, building something of my own, becoming someone I could be proud of.

I started accepting myself.

Not perfectly. Not all at once.
But honestly.

And that's something I wish more people understood:

You don't have to filter yourself to fit into someone else's idea of "acceptable."

Because the moment you do that, you don't just lose them -
you lose yourself.

I'm still learning. Still growing. Still figuring things out.

But if there's one thing I know now, it's this:

I want to live in a world where people don't feel the need to hide who they are just to belong.

And maybe I can't change the whole world.

But I can start by being honest about my own story.`,
            bio: 'Manuel builds Bloomly at the intersection of technology, writing, and debate.',
            work: {
                summary: 'Manuel shapes Bloomly\'s product, writing, and support standards.',
                highlights: [
                    'Plans the product roadmap.',
                    'Reviews the tone and safety of public content.',
                    'Keeps user trust at the center of the work.'
                ]
            },
            values: [
                'Build what helps people feel less alone.',
                'Listen before deciding.',
                'Let teen voices shape the work.',
                'Protect trust in small details.',
                'Ship carefully.'
            ],
            links: [
                { label: 'LinkedIn', url: 'https://www.linkedin.com/in/manuel-indombera/' },
                { label: 'Portfolio', url: 'https://www.behance.net/manuel-muhunami' }
            ],
            // TODO: Add Manuel's preferred public email link when the owner confirms it.
            skills: [
                'Product building',
                'Writing',
                'Community listening',
                'Youth mental wellness',
                'Debate'
            ],
            projects: [
                {
                    title: 'Bloomly product plan',
                    description: 'A practical roadmap for the blog, Charla booking, and safety features.',
                    icon: '🗺️',
                    link: 'https://bloomly.co.ke'
                },
                {
                    title: 'Builder notes',
                    description: 'Essays and reflections that connect technology, culture, and youth voice.',
                    icon: '📓'
                },
                {
                    title: 'Youth listening',
                    description: 'Conversations that help Bloomly understand what young people actually need.',
                    icon: '🤝'
                }
            ],
            extra: {
                highlights: [
                    'Founded Bloomly from a personal journaling practice.',
                    'Hosts monthly listening circles with teen advisors.',
                    'Believes every product decision should reduce stigma.'
                ],
                quote: 'Build with empathy first, then everything else follows.'
            }
        },
        {
            id: 'ryan-k',
            slug: 'ryan-k',
            name: 'Ryan K',
            role: 'Systems Architect',
            country: 'Kenya',
            accent: 'mist',
            summary: 'Designs the systems that keep Bloomly reliable, secure, and ready to grow.',
            links: []
        },
        {
            id: 'vinny-k',
            slug: 'vinny-k',
            name: 'Vinny K',
            role: 'Head of Marketing',
            country: 'Kenya',
            accent: 'stone',
            summary: 'Shapes how Bloomly shows up, sounds, and connects with young people.',
            links: []
        }
    ];
    // ========== Bloomly Team Cards ==========

    function getTeamInitials(name) {
        return String(name || '')
            .trim()
            .split(/\s+/)
            .map((part) => part[0] || '')
            .join('')
            .slice(0, 2)
            .toUpperCase();
    }

    function getCountryCode(country) {
        const normalized = String(country || '').trim().toLowerCase();
        if (normalized === 'kenya') return 'KE';
        if (normalized.length === 2) return normalized.toUpperCase();
        return (normalized.slice(0, 2) || '??').toUpperCase();
    }

    function createCountryBadge(country) {
        const badge = document.createElement('span');
        badge.className = 'team-grid-country';
        badge.setAttribute('aria-label', country || 'Country');

        const code = document.createElement('span');
        code.className = 'team-grid-country-code';
        code.setAttribute('aria-hidden', 'true');
        code.textContent = getCountryCode(country);

        badge.appendChild(code);
        return badge;
    }

    function buildSimpleTeamCard(member, index = 0) {
        const card = document.createElement('article');
        card.className = 'team-grid-card';
        card.dataset.memberId = member.id || member.slug || '';

        const media = document.createElement('div');
        media.className = 'team-grid-media';

        const photoRing = document.createElement('div');
        photoRing.className = 'team-grid-photo-ring';

        if (member.image) {
            const frame = document.createElement('div');
            frame.className = 'team-grid-photo-frame';
            const image = document.createElement('img');
            image.className = 'team-grid-photo';
            if (member.id === 'manuel-muhunami' || member.slug === 'manuel-muhunami') {
                image.classList.add('team-grid-photo--manuel');
            }
            image.src = member.image;
            image.alt = `${member.name} portrait`;
            image.decoding = 'async';
            image.loading = index === 0 ? 'eager' : 'lazy';
            image.fetchPriority = index === 0 ? 'high' : 'auto';
            image.width = 200;
            image.height = 200;
            frame.appendChild(image);
            photoRing.appendChild(frame);
        } else {
            const placeholder = document.createElement('div');
            placeholder.className = 'team-grid-photo team-grid-photo--placeholder';
            placeholder.setAttribute('aria-hidden', 'true');
            placeholder.textContent = getTeamInitials(member.name);
            photoRing.appendChild(placeholder);
        }

        photoRing.appendChild(createCountryBadge(member.country));
        media.appendChild(photoRing);

        const copy = document.createElement('div');
        copy.className = 'team-grid-copy';

        const name = document.createElement('h2');
        name.className = 'team-grid-name';
        name.textContent = member.name;

        const role = document.createElement('p');
        role.className = 'team-grid-role';
        role.textContent = member.role;

        copy.append(name, role);

        const profileButton = document.createElement('button');
        profileButton.type = 'button';
        profileButton.className = 'team-grid-profile';
        profileButton.dataset.teamProfileTrigger = '';
        profileButton.setAttribute('aria-expanded', 'false');
        profileButton.setAttribute('aria-controls', 'team-profile-popover');
        profileButton.setAttribute('aria-haspopup', 'dialog');
        profileButton.textContent = 'View profile';

        card.append(media, copy, profileButton);
        return card;
    }

    function buildTeamCard(member, index = 0) {
        const wrapper = document.createElement('article');
        wrapper.className = 'bloomly-team-item';
        wrapper.dataset.teamCard = '';
        wrapper.dataset.accent = member.accent || 'sage';
        wrapper.dataset.slug = member.slug;
        wrapper.dataset.memberId = member.id || member.slug || '';

        const card = document.createElement('div');
        card.className = 'bloomly-team-card';

        const core = document.createElement('div');
        core.className = 'bloomly-team-core';

        const avatar = document.createElement('div');
        avatar.className = 'bloomly-team-avatar';

        const image = document.createElement('img');
        image.className = 'bloomly-team-photo';
        image.src = member.image || '/logo.svg';
        image.alt = `${member.name} portrait`;
        image.decoding = 'async';
        image.loading = index === 0 ? 'eager' : 'lazy';
        image.fetchPriority = index === 0 ? 'high' : 'auto';
        const onAboutPage = Boolean(document.querySelector('.about-team-hero [data-team-grid]'));
        image.width = onAboutPage ? 224 : 520;
        image.height = onAboutPage ? 224 : 620;

        avatar.appendChild(image);

        const info = document.createElement('div');
        info.className = 'bloomly-team-info';

        const eyebrow = document.createElement('p');
        eyebrow.className = 'bloomly-team-eyebrow';
        eyebrow.textContent = 'Bloomly Team';

        const name = document.createElement('h3');
        name.className = 'bloomly-team-name';
        name.textContent = member.name;

        const role = document.createElement('p');
        role.className = 'bloomly-team-role';
        role.textContent = member.role;

        const summary = document.createElement('p');
        summary.className = 'bloomly-team-summary';
        summary.textContent = member.summary || member.panelSummary || '';

        const socialLinks = document.createElement('div');
        socialLinks.className = 'bloomly-team-social-links';
        if (Array.isArray(member.links) && member.links.length) {
            member.links.forEach((linkData) => {
                const social = document.createElement('a');
                social.href = linkData.url;
                social.target = '_blank';
                social.rel = 'noopener noreferrer';
                social.textContent = linkData.label;
                socialLinks.appendChild(social);
            });
        }

        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'bloomly-team-link';
        link.dataset.teamProfileTrigger = '';
        link.setAttribute('aria-expanded', 'false');
        link.setAttribute('aria-controls', 'team-profile-popover');
        link.setAttribute('aria-haspopup', 'dialog');
        link.textContent = 'View profile';

        info.append(eyebrow, name, role, summary);
        info.appendChild(socialLinks);
        info.appendChild(link);
        core.append(avatar, info);
        card.appendChild(core);
        wrapper.appendChild(card);

        return wrapper;
    }

    function renderTeamGrid() {
        const grid = document.querySelector('[data-team-grid]');
        if (!grid || grid.dataset.teamStatic === 'true' || grid.hasAttribute('data-team-static')) return;
        if (grid.childElementCount > 0) return;
        grid.innerHTML = '';
        const fragment = document.createDocumentFragment();
        const useSimpleLayout = grid.dataset.teamLayout === 'simple';
        BLOOMLY_TEAM_MEMBERS.forEach((member, index) => {
            fragment.appendChild(
                useSimpleLayout ? buildSimpleTeamCard(member, index) : buildTeamCard(member, index)
            );
        });
        grid.appendChild(fragment);
    }

    function initBloomlyTeamCards() {
        renderTeamGrid();
    }

    function teamProfileBlurb(member) {
        const source = (member && (member.summary || member.panelSummary || member.bio)) || '';
        const text = String(source).replace(/\s+/g, ' ').trim();
        if (!text) return '';
        const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
        return sentences.slice(0, 2).map((sentence) => sentence.trim()).filter(Boolean).join(' ');
    }

    function teamProfileSocialLinks(member) {
        if (!member || !Array.isArray(member.links)) return [];
        return member.links.filter((link) => link && link.url && link.label);
    }

    function initTeamProfilePopovers() {
        const triggers = Array.from(document.querySelectorAll('[data-team-profile-trigger]'));
        if (!triggers.length) return;

        const popover = document.createElement('div');
        popover.id = 'team-profile-popover';
        popover.className = 'team-profile-popover';
        popover.setAttribute('role', 'dialog');
        popover.setAttribute('aria-modal', 'false');
        popover.tabIndex = -1;
        popover.hidden = true;

        const narrowQuery = window.matchMedia('(max-width: 899px)');

        function teamPeopleFrame(grid) {
            if (!grid) return null;
            const parent = grid.parentElement;
            if (parent && parent.classList.contains('team-page-people')) return parent;
            const frame = document.createElement('div');
            frame.className = 'team-page-people';
            grid.parentNode.insertBefore(frame, grid);
            frame.appendChild(grid);
            return frame;
        }

        triggers.forEach((trigger) => {
            const grid = trigger.closest('[data-team-grid]');
            if (grid) teamPeopleFrame(grid);
        });

        const firstFrame = document.querySelector('.team-page-people');
        (firstFrame || document.body).appendChild(popover);

        let activeTrigger = null;

        function focusableItems() {
            return Array.from(popover.querySelectorAll('button, a[href]')).filter((el) => !el.disabled);
        }

        function clearPlacement() {
            popover.style.marginTop = '';
            popover.style.marginLeft = '';
            popover.style.marginRight = '';
            popover.style.justifySelf = '';
            popover.style.width = '';
            popover.style.maxWidth = '';
            popover.style.maxHeight = '';
            popover.style.top = '';
            popover.style.left = '';
            document.querySelectorAll('.team-page-people').forEach((frame) => {
                frame.classList.remove('is-popover-left', 'is-popover-right');
            });
        }

        function alignPopoverToCard(card, side) {
            const gap = 48;
            const slack = 16;
            popover.style.width = 'min(22rem, calc(100vw - 24px))';
            popover.style.maxWidth = '22rem';
            popover.style.justifySelf = side === 'right' ? 'start' : 'end';
            void popover.offsetWidth;
            const cardRect = card.getBoundingClientRect();
            const popRect = popover.getBoundingClientRect();
            if (side === 'right') {
                const space = popRect.left - cardRect.right;
                if (space > gap + slack) popover.style.marginLeft = `${Math.round(gap - space)}px`;
            } else {
                const space = cardRect.left - popRect.right;
                if (space > gap + slack) popover.style.marginRight = `${Math.round(gap - space)}px`;
            }
            const next = popover.getBoundingClientRect();
            const minLeft = 12;
            const maxRight = window.innerWidth - 12;
            if (next.left < minLeft) {
                const current = parseFloat(popover.style.marginLeft || '0') || 0;
                popover.style.marginLeft = `${Math.round(current + (minLeft - next.left))}px`;
            } else if (next.right > maxRight) {
                const current = parseFloat(popover.style.marginLeft || '0') || 0;
                popover.style.marginLeft = `${Math.round(current - (next.right - maxRight))}px`;
            }
        }

        function placePopover(anchor) {
            const card = anchor.closest('.team-grid-card, .bloomly-team-item') || anchor;
            const grid = card.closest('[data-team-grid]');
            const frame = teamPeopleFrame(grid);
            const wasHidden = popover.hidden;

            popover.hidden = true;
            clearPlacement();
            if (frame) frame.appendChild(popover);

            if (!frame || !grid || narrowQuery.matches) {
                if (card.parentNode) card.after(popover);
                const nav = document.querySelector('.navbar');
                const minTop = Math.max(16, nav ? nav.getBoundingClientRect().bottom + 8 : 16);
                const available = Math.max(180, window.innerHeight - minTop - 16);
                popover.style.maxHeight = `${Math.floor(available)}px`;
                popover.hidden = wasHidden;
                return;
            }

            const beforeGrid = grid.getBoundingClientRect();
            const beforeCard = card.getBoundingClientRect();
            const side = (beforeCard.left + beforeCard.width / 2) < (beforeGrid.left + beforeGrid.width / 2) - 4
                ? 'left'
                : 'right';
            frame.classList.add(side === 'left' ? 'is-popover-left' : 'is-popover-right');
            frame.appendChild(popover);
            popover.hidden = false;

            const gridRect = grid.getBoundingClientRect();
            const cardRect = card.getBoundingClientRect();
            const offset = Math.max(0, Math.round(cardRect.top - gridRect.top));
            popover.style.marginTop = `${offset}px`;
            alignPopoverToCard(card, side);
            if (wasHidden) popover.hidden = true;
        }

        function keepPopoverInView() {
            const nav = document.querySelector('.navbar');
            const minTop = Math.max(16, nav ? nav.getBoundingClientRect().bottom + 8 : 16);
            const margin = 12;
            if (narrowQuery.matches) {
                const available = Math.max(180, window.innerHeight - minTop - margin);
                popover.style.maxHeight = `${Math.floor(available)}px`;
            }
            const rect = popover.getBoundingClientRect();
            const overflowBottom = rect.bottom - (window.innerHeight - margin);
            let delta = 0;
            if (overflowBottom > 1) delta = overflowBottom;
            if (rect.top - delta < minTop - 1) delta = rect.top - minTop;
            const overflowLeft = margin - rect.left;
            const overflowRight = rect.right - (window.innerWidth - margin);
            let deltaX = 0;
            if (overflowLeft > 1) deltaX = -overflowLeft;
            else if (overflowRight > 1) deltaX = overflowRight;
            if (Math.abs(delta) > 1 || Math.abs(deltaX) > 1) {
                const root = document.documentElement;
                const previous = root.style.scrollBehavior;
                root.style.scrollBehavior = 'auto';
                window.scrollTo(window.scrollX + deltaX, window.scrollY + delta);
                root.style.scrollBehavior = previous;
            }
        }

        function closePopover(restoreFocus) {
            if (popover.hidden && !activeTrigger) return;
            popover.hidden = true;
            popover.classList.remove('is-open');
            clearPlacement();
            const frame = document.querySelector('.team-page-people');
            if (frame) frame.appendChild(popover);
            if (activeTrigger) {
                activeTrigger.setAttribute('aria-expanded', 'false');
                if (restoreFocus) activeTrigger.focus();
            }
            activeTrigger = null;
        }

        function openPopover(trigger) {
            const card = trigger.closest('[data-member-id]');
            const memberId = card && card.dataset.memberId;
            const member = BLOOMLY_TEAM_MEMBERS.find((item) => item.id === memberId || item.slug === memberId);
            if (!member) return;

            triggers.forEach((item) => item.setAttribute('aria-expanded', 'false'));
            activeTrigger = trigger;

            const titleId = 'team-profile-popover-title';
            const blurb = teamProfileBlurb(member);
            const links = teamProfileSocialLinks(member);

            popover.setAttribute('aria-labelledby', titleId);
            popover.replaceChildren();

            const head = document.createElement('div');
            head.className = 'team-profile-popover-head';

            const title = document.createElement('h3');
            title.id = titleId;
            title.className = 'team-profile-popover-name';
            title.textContent = member.name;

            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.className = 'team-profile-popover-close';
            closeButton.setAttribute('aria-label', 'Close profile');
            closeButton.textContent = '\u00d7';

            head.append(title, closeButton);

            const role = document.createElement('p');
            role.className = 'team-profile-popover-role';
            role.textContent = member.role || '';

            popover.append(head, role);

            if (blurb) {
                const summary = document.createElement('p');
                summary.className = 'team-profile-popover-summary';
                summary.textContent = blurb;
                popover.appendChild(summary);
            }

            if (links.length) {
                const linkRow = document.createElement('div');
                linkRow.className = 'team-profile-popover-links';
                links.forEach((linkData) => {
                    const link = document.createElement('a');
                    link.href = linkData.url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    link.textContent = linkData.label;
                    linkRow.appendChild(link);
                });
                popover.appendChild(linkRow);
            }

            closeButton.addEventListener('click', () => closePopover(true));
            trigger.setAttribute('aria-expanded', 'true');

            popover.classList.remove('is-open');
            placePopover(trigger);
            popover.hidden = false;
            void popover.offsetWidth;
            popover.classList.add('is-open');
            popover.focus({ preventScroll: true });
            keepPopoverInView();
        }

        triggers.forEach((trigger) => {
            trigger.setAttribute('aria-expanded', trigger.getAttribute('aria-expanded') || 'false');
            trigger.setAttribute('aria-controls', popover.id);
            trigger.setAttribute('aria-haspopup', 'dialog');
            trigger.addEventListener('click', (event) => {
                event.preventDefault();
                if (activeTrigger === trigger && !popover.hidden) {
                    closePopover(false);
                    return;
                }
                openPopover(trigger);
            });
        });

        document.addEventListener('pointerdown', (event) => {
            if (popover.hidden) return;
            const target = event.target;
            if (!(target instanceof Node)) return;
            if (popover.contains(target)) return;
            if (target instanceof Element && target.closest('[data-team-profile-trigger]')) return;
            closePopover(false);
        });

        document.addEventListener('keydown', (event) => {
            if (popover.hidden) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                closePopover(true);
                return;
            }
            if (event.key !== 'Tab') return;
            const items = focusableItems();
            if (!items.length) return;
            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || active === popover)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        });

        window.addEventListener('resize', () => {
            if (!popover.hidden && activeTrigger) placePopover(activeTrigger);
        });
    }

    // ========== Team Profile Page ==========
    const TEAM_PROFILE_LOADING_DELAY = 180;

    function slugify(value) {
        return String(value || '')
            .trim()
            .toLowerCase()
            .replace(/['"]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    function normalizeTeamSlug(value) {
        if (!value) return null;
        let decoded = '';
        try {
            decoded = decodeURIComponent(String(value));
        } catch (error) {
            decoded = String(value);
        }
        const cleaned = decoded.trim().replace(/^\/+/, '').replace(/\/+$/, '').replace(/\.html$/, '');
        const slug = slugify(cleaned);
        return slug || null;
    }

    function resolveTeamSlug() {
        const params = new URLSearchParams(window.location.search);
        const slugParam = normalizeTeamSlug(
            params.get('slug') || params.get('id') || params.get('member') || params.get('profile')
        );
        if (slugParam) {
            return slugParam;
        }

        const pathMatch = window.location.pathname.match(/\/(team|profile|people|members)\/([^\/?#]+)(?:\.html)?\/?$/);
        const pathSlug = normalizeTeamSlug(pathMatch ? pathMatch[2] : null);
        if (pathSlug) {
            return pathSlug;
        }

        const hashMatch = (window.location.hash || '').match(/\/(team|profile|people|members)\/([^\/?#]+)(?:\.html)?\/?$/);
        return normalizeTeamSlug(hashMatch ? hashMatch[2] : null);
    }

    function findTeamMemberBySlug(slug) {
        if (!slug) return null;
        const normalized = normalizeTeamSlug(slug);
        if (!normalized) return null;
        return BLOOMLY_TEAM_MEMBERS.find((item) => {
            if (item.slug === normalized || item.id === normalized) {
                return true;
            }
            return slugify(item.name) === normalized;
        }) || null;
    }

    function fetchTeamMember(slug) {
        const normalized = normalizeTeamSlug(slug);
        return new Promise((resolve) => {
            window.setTimeout(() => {
                resolve(findTeamMemberBySlug(normalized));
            }, TEAM_PROFILE_LOADING_DELAY);
        });
    }

    function renderTeamProfileLoading(container) {
        if (!container) return;
        container.innerHTML = '';

        const section = document.createElement('section');
        section.className = 'team-profile-hero';

        const wrapper = document.createElement('div');
        wrapper.className = 'container';

        const card = document.createElement('div');
        card.className = 'glass-card team-profile-card team-profile-loading';
        card.setAttribute('role', 'status');
        card.setAttribute('aria-live', 'polite');

        const spinner = document.createElement('div');
        spinner.className = 'team-profile-spinner';
        spinner.setAttribute('aria-hidden', 'true');

        const message = document.createElement('p');
        message.textContent = 'Loading profile...';

        card.append(spinner, message);
        wrapper.appendChild(card);
        section.appendChild(wrapper);
        container.appendChild(section);
    }

    function renderTeamProfileNotFound(container) {
        container.innerHTML = '';
        const section = document.createElement('section');
        section.className = 'team-profile-hero';

        const wrapper = document.createElement('div');
        wrapper.className = 'container';

        const card = document.createElement('div');
        card.className = 'glass-card team-profile-card team-profile-notice';

        const message = document.createElement('p');
        message.textContent = 'We could not find this profile. Please return to the About page.';

        const link = document.createElement('a');
        link.className = 'btn btn-primary';
        link.href = '/about/';
        link.textContent = 'Back to About';

        card.append(message, link);
        wrapper.appendChild(card);
        section.appendChild(wrapper);
        container.appendChild(section);
    }

    function getStoryParagraphs(member) {
        const storySource = member?.story || member?.bio || member?.summary || '';
        const rawParagraphs = Array.isArray(storySource)
            ? storySource
            : String(storySource).split(/\n{2,}/);

        return rawParagraphs
            .map((paragraph) => String(paragraph).trim())
            .filter(Boolean);
    }

    function renderProfileContactSection(member) {
        const section = document.createElement('section');
        section.className = 'section team-profile-contact profile-contact';

        const container = document.createElement('div');
        container.className = 'container';

        const card = document.createElement('div');
        card.className = 'team-profile-contact-card profile-contact-card';

        const title = document.createElement('h2');
        title.textContent = 'Contact and links';

        const copy = document.createElement('p');
        copy.textContent = 'Use Manuel\'s verified public links below.';

        const actions = document.createElement('div');
        actions.className = 'team-profile-contact-actions';

        const returnLink = document.createElement('a');
        returnLink.className = 'btn btn-primary';
        returnLink.href = '/about/';
        returnLink.textContent = 'Back to About';
        actions.appendChild(returnLink);

        const homeLink = document.createElement('a');
        homeLink.className = 'btn btn-neutral';
        homeLink.href = '/index.html';
        homeLink.textContent = 'Bloomly Home';
        actions.appendChild(homeLink);

        if (Array.isArray(member.links) && member.links.length) {
            member.links.forEach((linkData) => {
                const link = document.createElement('a');
                link.className = 'btn btn-secondary';
                link.href = linkData.url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = linkData.label;
                actions.appendChild(link);
            });
        }

        card.append(title, copy, actions);
        container.appendChild(card);
        section.appendChild(container);

        return section;
    }

    function renderSimpleProfileSection(member) {
        const section = document.createElement('section');
        section.className = 'simple-profile-section';

        const container = document.createElement('div');
        container.className = 'container';

        const card = document.createElement('article');
        card.className = 'simple-profile-card';

        const backLink = document.createElement('a');
        backLink.className = 'simple-profile-back';
        backLink.href = '/about/';
        backLink.textContent = 'Back to About';

        const header = document.createElement('header');
        header.className = 'simple-profile-header';

        const image = document.createElement('img');
        image.className = 'simple-profile-avatar';
        image.src = member.image || '/logo.svg';
        image.alt = `${member.name} portrait`;
        image.decoding = 'async';
        image.fetchPriority = 'high';
        image.width = 220;
        image.height = 220;

        const content = document.createElement('div');
        content.className = 'simple-profile-content';

        const title = document.createElement('h1');
        title.className = 'simple-profile-title';
        title.textContent = member.name;

        const role = document.createElement('p');
        role.className = 'simple-profile-role';
        role.textContent = member.role || 'Bloomly Team';

        const bio = document.createElement('p');
        bio.className = 'simple-profile-bio';
        bio.textContent = member.bio || member.summary || '';

        const headerCopy = document.createElement('div');
        headerCopy.className = 'simple-profile-header-copy';
        headerCopy.append(title, role, bio);
        header.append(image, headerCopy);

        const story = document.createElement('div');
        story.className = 'simple-profile-story';
        const paragraphs = getStoryParagraphs(member);
        if (paragraphs.length) {
            paragraphs.forEach((text) => {
                const paragraph = document.createElement('p');
                paragraph.textContent = text;
                story.appendChild(paragraph);
            });
        } else {
            const paragraph = document.createElement('p');
            paragraph.textContent = member.bio || member.summary || '';
            story.appendChild(paragraph);
        }

        const skillsWrap = document.createElement('div');
        skillsWrap.className = 'simple-profile-skills';
        const skillsTitle = document.createElement('h2');
        skillsTitle.textContent = 'Expertise';
        const skillsList = document.createElement('div');
        skillsList.className = 'simple-profile-skill-list';
        (member.skills || []).forEach((skill) => {
            const tag = document.createElement('span');
            tag.className = 'simple-profile-skill';
            tag.textContent = skill;
            skillsList.appendChild(tag);
        });
        skillsWrap.append(skillsTitle, skillsList);

        const contact = document.createElement('div');
        contact.className = 'simple-profile-contact';
        const contactTitle = document.createElement('h2');
        contactTitle.textContent = 'Contact and social links';
        const contactLinks = document.createElement('div');
        contactLinks.className = 'simple-profile-contact-links';
        (member.links || []).forEach((linkData) => {
            const profileLink = document.createElement('a');
            profileLink.href = linkData.url;
            profileLink.target = '_blank';
            profileLink.rel = 'noopener noreferrer';
            profileLink.textContent = linkData.label;
            contactLinks.appendChild(profileLink);
        });
        contact.append(contactTitle, contactLinks);

        content.append(story, skillsWrap, contact);
        card.append(backLink, header, content);
        container.appendChild(card);
        section.appendChild(container);
        return section;
    }


    async function initTeamProfilePage() {
        const container = document.querySelector('[data-profile-page]') || document.querySelector('[data-team-profile]');
        if (!container) return;

        container.setAttribute('aria-busy', 'true');
        renderTeamProfileLoading(container);

        const slug = resolveTeamSlug();
        const member = await fetchTeamMember(slug);
        container.setAttribute('aria-busy', 'false');
        if (!member) {
            renderTeamProfileNotFound(container);
            return;
        }
        document.title = `${member.name} | Bloomly`;

        container.innerHTML = '';
        const profileSection = renderSimpleProfileSection(member);
        container.append(profileSection);
    }

    // ========== Initialize Everything ==========
    function init() {
        // Navigation
        setActiveNavLink();
        handleNavbarScroll();
        
        if (mobileMenuToggle && mobileMenuToggle.dataset.bloomlyMenuBound !== 'true') {
            mobileMenuToggle.dataset.bloomlyMenuBound = 'true';
            mobileMenuToggle.addEventListener('click', toggleMobileMenu);
            closeMobileMenuOnLinkClick();
            document.addEventListener('click', closeMobileMenuOnClickOutside);
        }
        
        // Scroll effects
        window.addEventListener('scroll', handleNavbarScroll);
        initScrollAnimations();
        initSmoothScrolling();
        
        // Interactive effects
        initButtonEffects();
        initCardEffects();
        initFloatingShapes();
        initHomeParallax();
        initWhyBloomlyCards();
        void initPostInteractions();
        initNewsletterForms();
        initCharlaVisibility();
        initBloomlyTeamCards();
        initTeamProfilePopovers();
        void initTeamProfilePage();
        enhanceFooter();
        
        // Trigger initial scroll check
        handleNavbarScroll();
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Handle page visibility for performance
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            // Pause any animations or heavy operations
        } else {
            // Resume operations
        }
    });

})();

