// =====================================================================================================
// Mise en mouvement de la page (GSAP + ScrollTrigger, défilement lissé par Lenis).
// - défilement lissé à la souris (pas sur écran tactile) ;
// - titres qui montent mot à mot, sur-titres qui s'écartent, blocs qui glissent en cascade ;
// - accueil : apparition à l'ouverture, puis s'éloigne quand on descend ;
// - frise du parcours qui se remplit avec le défilement ;
// - barre de progression en haut de page.
// En mode pro, tout reste plus sobre : simples fondus qui montent, sans mots ni parallaxe (le mode est lu au
// moment où chaque animation se joue, on peut donc en changer en cours de route).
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
    const PRO = () => typeof SiteMode !== 'undefined' && SiteMode.isPro();
    const SOFT = { duration: 0.9, ease: 'power2.out' };

    // ---------- DÉFILEMENT LISSÉ ----------
    let lenis = null;
    if (!COARSE_POINTER && typeof Lenis === 'function') {
        lenis = new Lenis({
            duration: 1.15,
            easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            // la fenêtre de projet et le système solaire (quand on le pilote) gardent la molette pour eux
            prevent: node => node.id === 'project-modal' || (node.classList && node.classList.contains('is-active')),
        });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(time => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
        window.__lenis = lenis;
        // fenêtre de projet ouverte : la page derrière ne bouge plus
        const modal = document.getElementById('project-modal');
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

    // ---------- OUVERTURE CINÉMATIQUE (une fois par visite, mode espace) ----------
    // ≈ 6 s : un point de lumière s'allume dans le noir, le nom et le métier apparaissent, le ciel étoilé se
    // dévoile doucement en dérivant, puis le point se charge, éclair, et la caméra fonce en hyperespace jusqu'à
    // l'accueil. Un clic, une touche ou la molette accélèrent la fin.
    let opening = null;
    const root = document.documentElement;
    if (root.classList.contains('intro') && !PRO()) {
        try { sessionStorage.setItem('portfolio-intro', '1'); } catch (e) {}
        const EN = root.lang === 'en';
        const ov = document.createElement('div');
        ov.className = 'intro-overlay'; ov.setAttribute('aria-hidden', 'true');
        ov.innerHTML = '<div class="intro-bg"></div><div class="intro-flare"></div><div class="intro-dot"></div>'
            + '<div class="intro-name">Killian Roche Rodriguez</div>'
            + `<div class="intro-role">${EN ? 'Full-stack developer' : 'Développeur full-stack'}</div>`
            + `<div class="intro-skip">${EN ? 'Click to skip' : 'Cliquer pour passer'}</div>`;
        document.body.appendChild(ov);
        root.classList.remove('intro');
        if (lenis) lenis.stop();
        const [bg, flare, dot, name, role, skipHint] = ov.children;
        const cam = { z: 4200 };
        window.__introZ = cam.z; window.__introSnap = true;
        const setZ = () => { window.__introZ = cam.z; };
        opening = gsap.timeline({
            onComplete: () => { ov.remove(); window.__introZ = 0; if (lenis) lenis.start(); },
        });
        opening
            // 1. le point de lumière s'allume et respire
            .from(dot, { scale: 0, duration: 0.9, ease: 'back.out(2.5)' }, 0.3)
            .to(dot, { scale: 1.35, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.2)
            // 2. le nom se resserre, puis le métier
            .from(name, { opacity: 0, letterSpacing: '1.1em', duration: 1.8, ease: EASE }, 0.7)
            .from(role, { opacity: 0, y: 10, duration: 1.1, ease: 'power2.out' }, 1.6)
            .from(skipHint, { opacity: 0, duration: 0.8 }, 2.0)
            // 3. le ciel apparaît derrière, la caméra dérive lentement
            .to(bg, { opacity: 0.45, duration: 1.8, ease: 'sine.inOut' }, 1.4)
            .to(cam, { z: 3950, duration: 2.6, ease: 'sine.inOut', onUpdate: setZ }, 1.0)
            // 4. tout s'efface, le point se charge
            .to([name, role, skipHint], { opacity: 0, y: -12, duration: 0.5, ease: 'power2.in', stagger: 0.05 }, 3.4)
            .to(dot, { scale: 2.6, duration: 0.55, ease: 'power3.in' }, 3.55)
            // 5. éclair et hyperespace
            .fromTo(flare, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, 4.0)
            .to(cam, { z: 0, duration: 2.8, ease: 'power3.out', onUpdate: setZ }, 4.0)
            .to(dot, { scale: 50, opacity: 0, duration: 0.8, ease: 'power2.out' }, 4.15)
            .to(flare, { opacity: 0, scaleY: 6, duration: 0.7 }, 4.3)
            .to(bg, { opacity: 0, duration: 0.8, ease: 'power2.inOut' }, 4.1)
            // l'en-tête du site attend la fin du saut
            .fromTo('#navbar', { opacity: 0 }, { opacity: 1, duration: 1, ease: 'power2.out', clearProps: 'opacity', immediateRender: true }, 4.6);
        const skip = () => { opening.timeScale(5); };
        ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, skip, { once: true, passive: true }));
    } else {
        root.classList.remove('intro');
    }

    // ---------- ACCUEIL ----------
    const hero = document.querySelector('#hero > div');
    if (hero) {
        const [h1, intro, ctas, socials] = hero.children;
        const words = h1 ? splitWords(h1) : [];
        if (PRO()) {
            gsap.from(hero.children, { y: 18, opacity: 0, transition: 'none', stagger: 0.1, delay: 0.1, ...SOFT, clearProps: 'transform,opacity,transition' });
        } else {
            // après l'ouverture cinématique, l'accueil apparaît pendant que la caméra freine
            const tl = gsap.timeline({ delay: opening ? 0 : 0.15, paused: !!opening, defaults: { ease: EASE } });
            if (opening) opening.call(() => tl.play(), null, 4.5);
            tl.from(words, { yPercent: 115, rotate: 6, duration: 1.3, stagger: 0.07 }, 0.1)
              .from(intro, { y: 30, opacity: 0, filter: 'blur(8px)', duration: 1.2, clearProps: 'filter' }, 0.6)
              .from(ctas ? ctas.children : [], { y: 30, opacity: 0, transition: 'none', duration: 1, stagger: 0.1, clearProps: 'transform,opacity,transition' }, 0.8)
              .from(socials ? socials.children : [], { y: 16, opacity: 0, duration: 0.8, stagger: 0.08 }, 1);
        }
        // en descendant, l'accueil recule et s'efface pendant que la caméra plonge dans l'espace
        // (en mode pro : un simple fondu)
        ScrollTrigger.create({
            trigger: '#hero', start: 'top top', end: 'bottom top',
            onUpdate: self => {
                const p = self.progress, pro = PRO();
                gsap.set(hero, { yPercent: pro ? 0 : -18 * p, scale: pro ? 1 : 1 - 0.08 * p, opacity: 1 - p });
            },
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
        gsap.set(h2, { opacity: 0 });
        ScrollTrigger.create({
            trigger: h2, start: 'top 88%', once: true,
            onEnter: () => {
                if (PRO()) { gsap.fromTo(h2, { opacity: 0, y: 16 }, { opacity: 1, y: 0, ...SOFT, clearProps: 'transform' }); return; }
                gsap.set(h2, { opacity: 1 });
                gsap.from(words, { yPercent: 115, rotate: 4, duration: 1.1, ease: EASE, stagger: 0.06 });
            },
        });
    });
    document.querySelectorAll('main section:not(#hero) span.tracking-widest.text-brand-gold:not([id])').forEach(k => {
        gsap.set(k, { opacity: 0 });
        ScrollTrigger.create({
            trigger: k, start: 'top 90%', once: true,
            onEnter: () => PRO()
                ? gsap.to(k, { opacity: 1, ...SOFT })
                : gsap.fromTo(k, { letterSpacing: '0.6em', x: -12 }, { opacity: 1, letterSpacing: '', x: 0, duration: 1.2, ease: EASE, clearProps: 'letterSpacing,transform' }),
        });
    });

    // ---------- BLOCS : glissent en cascade à leur arrivée ----------
    function reveal(selector, from, stagger = 0.1) {
        const els = gsap.utils.toArray(selector);
        if (!els.length) return;
        gsap.set(els, { opacity: 0, transition: 'none', ...from });
        ScrollTrigger.batch(els, {
            start: 'top 90%', once: true,
            onEnter: batch => {
                // mode pro : on part d'un léger décalage vertical seulement
                if (PRO()) gsap.set(batch, { x: 0, y: 18, scale: 1, rotateX: 0 });
                gsap.to(batch, {
                    opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0, stagger: PRO() ? 0.06 : stagger,
                    ...(PRO() ? SOFT : { duration: 1.1, ease: EASE }),
                    clearProps: 'transform,opacity,transition',
                });
            },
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
                onEnter: batch => {
                    if (PRO()) gsap.set(batch, { y: 18, rotateX: 0 });
                    gsap.to(batch, {
                        opacity: 1, y: 0, rotateX: 0, stagger: first ? 0.1 : 0.06,
                        ...(PRO() ? SOFT : { duration: 1.1, ease: EASE }),
                        clearProps: 'transform,opacity,transition',
                    });
                },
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

    // ---------- CARTES DE PROJET EN 3D (souris, mode espace) ----------
    // la carte s'incline vers le pointeur, un reflet suit la souris, la capture glisse en parallaxe
    if (grid && !COARSE_POINTER) {
        let cur = null;
        const reset = card => {
            card.classList.remove('is-tilting');
            card.style.transform = '';
            card.style.removeProperty('--px'); card.style.removeProperty('--py');
        };
        grid.addEventListener('pointermove', e => {
            const card = e.target.closest('.project-card');
            if (cur && cur !== card) reset(cur);
            cur = card;
            if (!card || PRO() || gsap.isTweening(card)) return;
            const r = card.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
            card.classList.add('is-tilting');
            card.style.transform = `perspective(1000px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg) translateY(-6px)`;
            card.style.setProperty('--px', px.toFixed(3));
            card.style.setProperty('--py', py.toFixed(3));
            card.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%');
            card.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%');
        });
        grid.addEventListener('pointerleave', () => { if (cur) reset(cur); cur = null; });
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

    // ---------- NOM GÉANT EN BAS DE PAGE ----------
    // « KILLIAN ROCHE » sur toute la largeur, qui monte lettre par lettre en arrivant au bas de la page
    const footer = document.querySelector('.site-footer');
    if (footer) {
        const wrap = document.createElement('div');
        wrap.className = 'giant-name'; wrap.setAttribute('aria-hidden', 'true');
        const inner = document.createElement('div');
        inner.className = 'giant-name-inner';
        'Killian Roche'.split('').forEach(ch => {
            const s = document.createElement('span');
            s.className = ch === ' ' ? 'gn-space' : 'gn-l';
            s.textContent = ch === ' ' ? ' ' : ch;
            inner.appendChild(s);
        });
        wrap.appendChild(inner);
        footer.prepend(wrap);
        // taille calée pour remplir la largeur
        const fit = () => {
            inner.style.fontSize = '100px';
            const w = inner.scrollWidth, avail = wrap.clientWidth;
            if (w) inner.style.fontSize = (100 * avail / w).toFixed(2) + 'px';
        };
        fit();
        window.addEventListener('resize', fit);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit(); ScrollTrigger.refresh(); });
        const letters = inner.querySelectorAll('.gn-l');
        gsap.set(letters, { yPercent: 105 });
        ScrollTrigger.create({
            trigger: wrap, start: 'top 92%', once: true,
            onEnter: () => gsap.to(letters, {
                yPercent: 0, duration: PRO() ? 0.9 : 1.2, ease: PRO() ? 'power2.out' : EASE,
                stagger: PRO() ? 0.02 : { each: 0.05, from: 'start' },
            }),
        });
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
