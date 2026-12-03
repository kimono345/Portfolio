// =====================================================================================================
// Mise en mouvement de la page (GSAP + ScrollTrigger, défilement lissé par Lenis).
// - défilement lissé à la souris (pas sur écran tactile) ;
// - titres qui montent mot à mot, sur-titres qui s'écartent, blocs qui glissent en cascade ;
// - accueil : apparition à l'ouverture, puis s'éloigne quand on descend ;
// - frise du parcours qui se remplit avec le défilement ;
// - bandeaux de texte qui défilent et se penchent selon la vitesse, grands numéros de section en parallaxe ;
// - barre de progression en haut de page.
// Le fond spatial (space-background.js + journey.js) suit lui aussi le défilement.
// Sans GSAP (CDN indisponible) ou avec « réduire les animations », rien ne se passe : ui.js garde ses
// apparitions simples et la page reste entièrement lisible.
// =====================================================================================================
(function () {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || REDUCED_MOTION) return;
    gsap.registerPlugin(ScrollTrigger);
    window.MOTION_ON = true;
    document.documentElement.classList.add('motion');
    const EASE = 'expo.out';
    const EN = document.documentElement.lang === 'en';

    // ---------- DÉFILEMENT LISSÉ ----------
    let lenis = null;
    if (!COARSE_POINTER && typeof Lenis === 'function') {
        lenis = new Lenis({
            duration: 1.15,
            easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            // la fenêtre de projet et le système solaire (quand on le pilote) gardent la molette pour eux
            prevent: node => node.id === 'modal' || (node.classList && node.classList.contains('is-active')),
        });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(time => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
        window.__lenis = lenis;
        // fenêtre de projet ouverte : la page derrière ne bouge plus
        const modal = document.getElementById('modal');
        if (modal) new MutationObserver(() => {
            modal.classList.contains('hidden') ? lenis.start() : lenis.stop();
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });
        // liens internes (#projects…) : glissement lissé jusqu'à la section
        document.addEventListener('click', e => {
            const a = e.target.closest && e.target.closest('a[href^="#"]');
            if (!a) return;
            const id = a.getAttribute('href');
            const target = id.length > 1 && document.querySelector(id);
            if (!target) return;
            e.preventDefault();
            lenis.scrollTo(target, { offset: -72, duration: 1.6 });
        });
    }

    // ---------- DÉCOUPE EN MOTS ----------
    // chaque mot devient <span class="w"><span class="wi">mot</span></span> : .w masque, .wi monte dedans.
    // Les balises internes (<br>, dégradé doré…) sont conservées.
    function splitWords(el) {
        const words = [];
        const walk = node => {
            [...node.childNodes].forEach(n => {
                if (n.nodeType === 3) {
                    if (!n.textContent.trim()) return;
                    const frag = document.createDocumentFragment();
                    n.textContent.split(/(\s+)/).forEach(p => {
                        if (!p) return;
                        if (!p.trim()) { frag.appendChild(document.createTextNode(' ')); return; }
                        const w = document.createElement('span'); w.className = 'w';
                        const i = document.createElement('span'); i.className = 'wi'; i.textContent = p;
                        w.appendChild(i); frag.appendChild(w); words.push(i);
                    });
                    n.replaceWith(frag);
                } else if (n.nodeType === 1 && n.tagName !== 'BR') {
                    // le texte en dégradé (background-clip: text) ne suit pas les mots déplacés : on le
                    // reporte sur chaque mot
                    if (n.classList.contains('text-gradient-gold')) {
                        n.classList.remove('text-gradient-gold');
                        n.dataset.gold = '1';
                    }
                    walk(n);
                    if (n.dataset.gold) n.querySelectorAll('.wi').forEach(i => i.classList.add('text-gradient-gold'));
                }
            });
        };
        walk(el);
        return words;
    }

    // ---------- ACCUEIL ----------
    const hero = document.querySelector('#hero > div');
    if (hero) {
        const [badge, h1, intro, ctas, socials] = hero.children;
        const words = h1 ? splitWords(h1) : [];
        const tl = gsap.timeline({ delay: 0.15, defaults: { ease: EASE } });
        tl.from(badge, { y: -24, opacity: 0, duration: 1 })
          .from(words, { yPercent: 115, rotate: 6, duration: 1.3, stagger: 0.07 }, 0.1)
          .from(intro, { y: 30, opacity: 0, filter: 'blur(8px)', duration: 1.2, clearProps: 'filter' }, 0.6)
          .from(ctas ? ctas.children : [], { y: 30, opacity: 0, transition: 'none', duration: 1, stagger: 0.1, clearProps: 'transform,opacity,transition' }, 0.8)
          .from(socials ? socials.children : [], { y: 16, opacity: 0, duration: 0.8, stagger: 0.08 }, 1);
        // en descendant, l'accueil recule et s'efface pendant que la caméra plonge dans l'espace
        gsap.to(hero, {
            yPercent: -18, scale: 0.92, opacity: 0, ease: 'none',
            scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true },
        });
        // indicateur « défiler »
        const cue = document.createElement('div');
        cue.className = 'scroll-cue'; cue.setAttribute('aria-hidden', 'true');
        cue.innerHTML = '<span></span>';
        document.getElementById('hero').appendChild(cue);
        gsap.from(cue, { opacity: 0, y: -10, duration: 1, delay: 1.6 });
        gsap.to(cue, { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '15% top', scrub: true } });
    }

    // ---------- TITRES DE SECTION ----------
    document.querySelectorAll('main section:not(#hero) h2').forEach(h2 => {
        const words = splitWords(h2);
        gsap.from(words, {
            yPercent: 115, rotate: 4, duration: 1.1, ease: EASE, stagger: 0.06,
            scrollTrigger: { trigger: h2, start: 'top 88%', once: true },
        });
    });
    document.querySelectorAll('main section:not(#hero) span.tracking-widest.text-brand-gold:not([id])').forEach(k => {
        gsap.from(k, {
            opacity: 0, letterSpacing: '0.6em', x: -12, duration: 1.2, ease: EASE,
            scrollTrigger: { trigger: k, start: 'top 90%', once: true },
        });
    });

    // ---------- BLOCS : glissent en cascade à leur arrivée ----------
    function reveal(selector, from, stagger = 0.1) {
        const els = gsap.utils.toArray(selector);
        if (!els.length) return;
        gsap.set(els, { opacity: 0, transition: 'none', ...from });
        ScrollTrigger.batch(els, {
            start: 'top 90%', once: true,
            onEnter: batch => gsap.to(batch, {
                opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0, duration: 1.1, ease: EASE, stagger,
                clearProps: 'transform,opacity,transition',
            }),
        });
    }
    reveal('#about .md\\:col-span-5', { x: -60, scale: 0.94 });
    reveal('#about .md\\:col-span-7 p', { y: 40 }, 0.12);
    reveal('#experience .relative.group', { x: 60 }, 0.12);
    reveal('#skills .grid > .glass-panel, #skills > .glass-panel', { y: 60, scale: 0.95 }, 0.08);
    reveal('.view-switch, #project-filters', { y: 30 });
    reveal('#contact .lg\\:col-span-5 > :not(:first-child), #contact .lg\\:col-span-7', { y: 50 }, 0.12);
    reveal('#contact .lg\\:col-span-5 > :first-child p', { y: 30 });

    // ---------- CARTES DE PROJET (recréées à chaque filtre) ----------
    const grid = document.getElementById('projects-grid');
    if (grid) {
        let cardTriggers = [];
        const animateCards = first => {
            cardTriggers.forEach(t => t.kill());
            const cards = gsap.utils.toArray(grid.querySelectorAll('.project-card'));
            gsap.set(cards, { opacity: 0, transition: 'none', y: 70, rotateX: -12, transformPerspective: 900, transformOrigin: '50% 0%' });
            cardTriggers = ScrollTrigger.batch(cards, {
                start: 'top 92%', once: true,
                onEnter: batch => gsap.to(batch, {
                    opacity: 1, y: 0, rotateX: 0, duration: 1.1, ease: EASE, stagger: first ? 0.1 : 0.06,
                    clearProps: 'transform,opacity,transition',
                }),
            });
            ScrollTrigger.refresh();
        };
        animateCards(true);
        let pending = 0;
        new MutationObserver(() => {
            cancelAnimationFrame(pending);
            pending = requestAnimationFrame(() => animateCards(false));
        }).observe(grid, { childList: true });
    }

    // ---------- FRISE DU PARCOURS ----------
    const line = document.querySelector('#experience .border-l');
    if (line) {
        const fill = document.createElement('div');
        fill.className = 'tl-fill'; fill.setAttribute('aria-hidden', 'true');
        line.prepend(fill);
        gsap.fromTo(fill, { scaleY: 0 }, {
            scaleY: 1, ease: 'none',
            scrollTrigger: { trigger: line, start: 'top 70%', end: 'bottom 60%', scrub: 0.6 },
        });
        // les pastilles s'allument quand la ligne les atteint
        line.querySelectorAll('.relative.group > .absolute.rounded-full').forEach(dot => {
            gsap.from(dot, {
                scale: 0, duration: 0.7, ease: 'back.out(3)',
                scrollTrigger: { trigger: dot, start: 'top 65%', once: true },
            });
        });
    }

    // ---------- GRANDS NUMÉROS DE SECTION ----------
    ['about', 'experience', 'skills', 'projects', 'contact'].forEach((id, i) => {
        const s = document.getElementById(id);
        if (!s) return;
        s.classList.add('motion-section');
        const n = document.createElement('span');
        n.className = 'sec-num' + (i % 2 ? ' sec-num--right' : '');
        n.setAttribute('aria-hidden', 'true');
        n.textContent = String(i + 1).padStart(2, '0');
        s.prepend(n);
        gsap.fromTo(n, { yPercent: 60 }, {
            yPercent: -60, ease: 'none',
            scrollTrigger: { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true },
        });
    });

    // ---------- BANDEAUX DE TEXTE ----------
    const BANDS = EN
        ? [['Ideas', 'Code', 'Explore', 'Build'], ['Web', '3D', 'Games', 'Tools', 'Apps']]
        : [['Idées', 'Code', 'Explorer', 'Construire'], ['Web', '3D', 'Jeux', 'Outils', 'Applis']];
    const marquees = [];
    [['experience', 0, -1], ['projects', 1, 1]].forEach(([before, k, dir]) => {
        const s = document.getElementById(before);
        if (!s) return;
        const band = document.createElement('div');
        band.className = 'marquee'; band.setAttribute('aria-hidden', 'true');
        const row = BANDS[k].map((w, j) => `<span class="${j % 2 ? 'mq-out' : 'mq-fill'}">${w}</span><span class="mq-star">✦</span>`).join('');
        band.innerHTML = `<div class="marquee-track">${row.repeat(4)}</div>`;
        s.before(band);
        const track = band.firstChild;
        gsap.fromTo(track, { xPercent: dir < 0 ? 0 : -25 }, {
            xPercent: dir < 0 ? -25 : 0, ease: 'none',
            scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: 0.4 },
        });
        marquees.push(band);
    });
    // inclinaison selon la vitesse de défilement
    if (marquees.length) {
        const skew = gsap.quickTo(marquees, 'skewX', { duration: 0.5, ease: 'power3' });
        ScrollTrigger.create({
            start: 0, end: 'max',
            onUpdate: self => skew(gsap.utils.clamp(-12, 12, self.getVelocity() / -250)),
        });
        let leaning = false;
        ScrollTrigger.addEventListener('scrollStart', () => { leaning = true; });
        ScrollTrigger.addEventListener('scrollEnd', () => { if (leaning) skew(0); leaning = false; });
    }

    // ---------- BARRE DE PROGRESSION ----------
    const bar = document.createElement('div');
    bar.className = 'scroll-progress'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    // le fond spatial replace ses planètes quand la mise en page change
    ScrollTrigger.addEventListener('refresh', () => window.SpaceJourney && window.SpaceJourney.layout());
    window.addEventListener('load', () => ScrollTrigger.refresh());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
