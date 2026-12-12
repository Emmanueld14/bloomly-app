/**
 * Lightweight post-page enhancements — reading progress and copy-link.
 * Article content is pre-rendered in HTML; no API calls.
 */
(function () {
    'use strict';

    function initReadingProgress() {
        const bar = document.querySelector('[data-reading-progress]');
        const article = document.getElementById('articleBody');
        if (!bar || !article) return;
        const metrics = { nav: 0, start: 0, scrollable: 1 };

        function measure() {
            const nav = document.getElementById('navbar');
            const navH = nav ? nav.offsetHeight : 0;
            bar.style.top = navH + 'px';
            bar.style.zIndex = '990';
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
