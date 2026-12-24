/**
 * Lightweight shell behavior for static informational pages.
 * Keeps nav responsive without loading the full site interaction bundle.
 */
(function() {
    'use strict';

    const navbar = document.getElementById('navbar');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const navLinks = document.getElementById('navLinks');
    const navMenu = document.getElementById('navMenu') || navLinks;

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
            } else if (linkRoute === '/subscribe' && (currentRoute === '/subscribe' || currentRoute.startsWith('/subscribe/'))) {
                isActive = true;
            } else if (linkRoute === '/about' && isTeam) {
                isActive = true;
            } else if (linkRoute === '/share' && currentRoute.startsWith('/share')) {
                isActive = true;
            } else if (linkRoute === '/get-involved' && currentRoute.startsWith('/get-involved')) {
                isActive = true;
            }

            link.classList.toggle('active', isActive);
        });
    }

    function syncNavOffset() {
        if (!navbar) return;
        const height = Math.round(navbar.getBoundingClientRect().height);
        if (height > 0) {
            document.documentElement.style.setProperty('--bloomly-nav-offset', height + 'px');
        }
    }

    function handleNavbarScroll() {
        if (!navbar) return;
        navbar.classList.toggle('scrolled', window.scrollY > 20);
    }

    function closeMobileMenu() {
        if (!navMenu || !mobileMenuToggle) return;

        navMenu.classList.remove('active');
        if (navLinks && navLinks !== navMenu) navLinks.classList.remove('active');
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('menu-open');
    }

    function toggleMobileMenu() {
        if (!navMenu || !mobileMenuToggle) return;

        const shouldOpen = !navMenu.classList.contains('active');
        navMenu.classList.toggle('active', shouldOpen);
        if (navLinks && navLinks !== navMenu) navLinks.classList.toggle('active', shouldOpen);
        mobileMenuToggle.setAttribute('aria-expanded', String(shouldOpen));
        document.body.classList.toggle('menu-open', shouldOpen);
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
        script.src = '/public/auth-nav.js?v=20261212auth1';
        script.defer = true;
        script.setAttribute('data-bloomly-auth-nav', 'true');
        document.head.appendChild(script);
    }

    function init() {
        setActiveNavLink();
        handleNavbarScroll();
        syncNavOffset();
        ensureAuthNav();
        let navMeasureQueued = false;
        function scheduleNavMeasure() {
            if (navMeasureQueued) return;
            navMeasureQueued = true;
            window.requestAnimationFrame(() => {
                navMeasureQueued = false;
                syncNavOffset();
            });
        }
        window.addEventListener('resize', scheduleNavMeasure);

        if (navLinks && !navLinks.getAttribute('aria-label')) {
            navLinks.setAttribute('aria-label', 'Primary');
        }

        if (mobileMenuToggle && mobileMenuToggle.dataset.bloomlyMenuBound !== 'true') {
            mobileMenuToggle.dataset.bloomlyMenuBound = 'true';
            if (!mobileMenuToggle.hasAttribute('aria-expanded')) {
                mobileMenuToggle.setAttribute('aria-expanded', 'false');
            }
            if (!mobileMenuToggle.hasAttribute('aria-controls')) {
                mobileMenuToggle.setAttribute('aria-controls', navMenu && navMenu.id ? navMenu.id : 'navLinks');
            }
            mobileMenuToggle.addEventListener('click', toggleMobileMenu);
        }

        if (navMenu) {
            navMenu.addEventListener('click', (event) => {
                if (event.target.closest('a')) {
                    closeMobileMenu();
                }
            });
        }

        document.addEventListener('click', (event) => {
            if (!navMenu || !mobileMenuToggle || !navMenu.classList.contains('active')) return;
            if (!navMenu.contains(event.target) && !mobileMenuToggle.contains(event.target)) {
                closeMobileMenu();
            }
        });

        window.addEventListener('scroll', handleNavbarScroll, { passive: true });
        fillHeartCounts();
    }

    function fillHeartCounts() {
        const nodes = document.querySelectorAll('[data-heart-for]');
        if (!nodes.length) return;

        const run = () => {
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
                nodes.forEach((node) => {
                    const count = counts[node.getAttribute('data-heart-for')] || 0;
                    const label = node.querySelector('[data-heart-count]');
                    if (label) label.textContent = String(count);
                    node.setAttribute('aria-label', count + (count === 1 ? ' like' : ' likes'));
                });
            }).catch(() => {});
        };

        if (window.BloomlyAuth && window.BloomlyAuth.getState && window.BloomlyAuth.getState().ready) {
            run();
        } else {
            document.addEventListener('bloomly:auth', run, { once: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
