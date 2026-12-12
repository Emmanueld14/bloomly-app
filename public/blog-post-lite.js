/**
 * Lightweight post-page enhancements — reading progress and copy-link.
 * Article content is pre-rendered in HTML; no API calls.
 */
(function () {
    'use strict';

    function initReadingProgress() {
        const bar = document.querySelector('[data-reading-progress]');
        const article = document.getElementById('articleBody');
        if (!bar || !article || bar.dataset.bloomlyProgress === 'true') return;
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
        measure();
        paint();
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
                ticking = false;
                paint();
            });
        }, { passive: true });
        window.addEventListener('resize', () => {
            measure();
            paint();
        });
        window.addEventListener('load', () => {
            measure();
            paint();
        });
        const nav = document.getElementById('navbar');
        if (nav && typeof ResizeObserver === 'function') {
            new ResizeObserver(() => {
                measure();
                paint();
            }).observe(nav);
        }
    }

    function initCopyLink() {
        const button = document.querySelector('[data-copy-link]');
        if (!button) return;
        button.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(window.location.href);
                button.textContent = 'Copied!';
            } catch (error) {
                button.textContent = 'Copy failed';
            }
            window.setTimeout(() => {
                button.textContent = 'Copy link';
            }, 2000);
        });
    }

    function init() {
        initReadingProgress();
        initCopyLink();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
