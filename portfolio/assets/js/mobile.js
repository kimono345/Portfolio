// =====================================================================================================
// VERSION TÉLÉPHONE (écrans de moins de 768 px, classe .phone posée dans le <head>)
// - barre d'onglets en bas (HTML + CSS ; l'onglet actif est suivi par ui.js) ; le ☰ ne garde que les réglages ;
// - projets en cartes qu'on fait glisser, avec un compteur à points ;
// - univers 3D en plein écran : on glisse la rangée de planètes du bas pour passer de l'une à l'autre ;
// - fiche projet en panneau qui monte du bas, qu'on referme en la tirant vers le bas ;
// - parcours en blocs repliables ;
// - contact en un geste, dont « Enregistrer mon contact » (fiche vCard).
// Le reste (fond étoilé en CSS au lieu de la 3D, pas d'ouverture cinématique) est réglé dans main.js et le <head>.
// =====================================================================================================
const MobileUI = (() => {
    const root = document.documentElement;
    if (!root.classList.contains('phone')) return { universe() {} };

    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];

    // ---------- ☰ → réglages (ambiance, langue) : les sections sont dans la barre du bas ----------
    const menuIcon = $('#mobile-menu-btn [data-lucide]');
    if (menuIcon) menuIcon.setAttribute('data-lucide', 'settings-2');

    // ---------- PROJETS : cartes à glisser ----------
    const grid = $('#projects-grid');
    const filters = $('#project-filters');
    if (grid) {
        const dots = document.createElement('div');
        dots.className = 'm-dots';
        dots.setAttribute('aria-hidden', 'true');
        grid.after(dots);
        const visibleCards = () => $$('.project-card', grid).filter(c => c.style.display !== 'none');
        let count = -1;
        function current() {
            const cards = visibleCards(), mid = grid.scrollLeft + grid.clientWidth / 2;
            let best = 0, bestD = Infinity;
            cards.forEach((c, i) => {
                const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
                if (d < bestD) { bestD = d; best = i; }
            });
            return { cards, i: best };
        }
        function paint() {
            const { cards, i } = current();
            if (cards.length !== count) {
                count = cards.length;
                dots.innerHTML = '';
                cards.forEach(() => dots.appendChild(document.createElement('span')));
            }
            [...dots.children].forEach((d, k) => d.classList.toggle('is-on', k === i));
        }
        let raf = 0;
        grid.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }, { passive: true });
        // un filtre change les cartes (elles disparaissent après 200 ms) : on revient à la première
        const refilter = () => setTimeout(() => { grid.scrollTo({ left: 0 }); count = -1; paint(); }, 260);
        if (filters) filters.addEventListener('click', refilter);
        $$('#skills').forEach(s => s.addEventListener('click', e => { if (e.target.closest('.skill-link')) refilter(); }));
        paint();
        window.addEventListener('load', paint);
    }

    // ---------- UNIVERS 3D EN PLEIN ÉCRAN ----------
    const uni = $('#view-universe');
    const openBtn = $('#m-uni-open'), nameEl = $('#m-uni-name');
    let uniOpen = false, chipsBound = false, currentProject = null;

    function selectChip(chip, fly) {
        const chips = $('#planet-chips');
        $$('.planet-chip', chips).forEach(c => c.classList.toggle('is-current', c === chip));
        const name = chip.childNodes[1] ? chip.childNodes[1].textContent : chip.textContent;
        currentProject = (typeof PROJECTS !== 'undefined' && PROJECTS.find(p => p.name === name)) || null;
        if (currentProject) { nameEl.textContent = currentProject.name; openBtn.hidden = false; }
        if (fly) chip.click();
    }

    function bindChips() {
        const chips = $('#planet-chips');
        if (chipsBound || !chips || !chips.children.length) return;
        chipsBound = true;
        // la rangée s'arrête sur une planète : la caméra y vole
        let t = 0, last = null;
        chips.addEventListener('scroll', () => {
            clearTimeout(t);
            t = setTimeout(() => {
                if (!uniOpen) return;
                const mid = chips.scrollLeft + chips.clientWidth / 2;
                let best = null, bestD = Infinity;
                $$('.planet-chip', chips).forEach(c => {
                    const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
                    if (d < bestD) { bestD = d; best = c; }
                });
                if (best && best !== last) { last = best; selectChip(best, true); }
            }, 140);
        }, { passive: true });
        // toucher une pastille : la centrer (le défilement ci-dessus fait le reste)
        chips.addEventListener('click', e => {
            const c = e.target.closest('.planet-chip');
            if (c && e.isTrusted) { last = c; selectChip(c, false); c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }
        });
    }

    function universe(open) {
        if (open === uniOpen) return;
        uniOpen = open;
        if (open) {
            try { history.pushState({ mUniverse: 1 }, ''); } catch (e) {}
            requestAnimationFrame(() => {
                bindChips();
                if (window.lucide) lucide.createIcons();
                // on part de la vue d'ensemble, puis la caméra file vers la première planète
                const chips = $('#planet-chips');
                chips.scrollLeft = 0;
                setTimeout(() => { if (uniOpen && chips.firstElementChild) selectChip(chips.firstElementChild, true); }, 900);
            });
        } else {
            openBtn.hidden = true;
            currentProject = null;
            if (history.state && history.state.mUniverse) history.back();
            // (après le retour arrière de l'historique, qui peut lui aussi replacer la page)
            setTimeout(() => $('.view-switch').scrollIntoView({ block: 'center' }), 80);
        }
    }
    $('#m-uni-close')?.addEventListener('click', () => ProjectsView.show('grid'));
    openBtn?.addEventListener('click', () => { if (currentProject) openProjectModal(currentProject); });
    // bouton retour du téléphone : referme l'univers au lieu de quitter le site
    window.addEventListener('popstate', () => { if (uniOpen) ProjectsView.show('grid'); });

    // ---------- FICHE PROJET : panneau du bas, à tirer vers le bas pour fermer ----------
    const modal = $('#project-modal'), box = $('#modal-box');
    if (modal && box) {
        let y0 = 0, dy = 0, drag = false, armed = false;
        const close = () => { modal.classList.add('hidden'); document.body.classList.remove('modal-active'); };
        box.addEventListener('touchstart', e => {
            // seulement en haut du panneau (sinon on fait défiler son contenu) et pas dans la démo
            armed = box.scrollTop <= 0 && !e.target.closest('iframe');
            drag = false; dy = 0; y0 = e.touches[0].clientY;
        }, { passive: true });
        box.addEventListener('touchmove', e => {
            if (!armed) return;
            dy = e.touches[0].clientY - y0;
            if (!drag && dy > 8) { drag = true; box.style.transition = 'none'; }
            if (!drag) { if (dy < -4) armed = false; return; }
            e.preventDefault();
            box.style.transform = `translateY(${Math.max(0, dy)}px)`;
        }, { passive: false });
        box.addEventListener('touchend', () => {
            if (!drag) return;
            drag = false;
            box.style.transition = 'transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)';
            if (dy > 110) {
                box.style.transform = 'translateY(100%)';
                setTimeout(() => { close(); box.style.transform = ''; box.style.transition = ''; }, 260);
            } else {
                box.style.transform = '';
            }
        });
    }

    // ---------- PARCOURS : blocs repliables (le premier reste ouvert) ----------
    $$('#experience .glass-panel').forEach((panel, i) => {
        if (!$('p', panel)) return;
        panel.classList.add('m-acc');
        if (i === 0) panel.classList.add('is-open');
        const chev = document.createElement('i');
        chev.setAttribute('data-lucide', 'chevron-down');
        chev.className = 'm-acc-chev';
        panel.firstElementChild.appendChild(chev);
        panel.setAttribute('role', 'button');
        panel.tabIndex = 0;
        const toggle = () => panel.setAttribute('aria-expanded', String(panel.classList.toggle('is-open')));
        panel.setAttribute('aria-expanded', String(i === 0));
        panel.addEventListener('click', toggle);
        panel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });

    // ---------- CONTACT : enregistrer la fiche dans le téléphone ----------
    $('#m-vcard')?.addEventListener('click', () => {
        const vcf = [
            'BEGIN:VCARD', 'VERSION:3.0',
            'N:Roche Rodriguez;Killian;;;', 'FN:Killian Roche Rodriguez',
            'TITLE:' + tr('Développeur full-stack', 'Full-stack developer'),
            'EMAIL;TYPE=INTERNET:killianrocherodriguez@gmail.com',
            'URL:https://kimono345.github.io/Portfolio/',
            'URL:https://github.com/kimono345',
            "ADR;TYPE=HOME:;;;Saint-Pierre-d'Irube;;64990;France",
            'END:VCARD',
        ].join('\r\n');
        const url = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url; a.download = 'killian-roche-rodriguez.vcf';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    });

    return { universe };
})();
window.MobileUI = MobileUI;
