// =====================================================================================================
// ÉCRAN DE CHARGEMENT
// Affiché dès l'ouverture, le temps que la page, les polices et surtout les scènes 3D soient prêtes :
// les shaders des planètes sont compilés en arrière-plan pendant ce temps (voir precompileScene dans
// three-utils.js), pour que rien ne saccade une fois le site affiché.
//   SiteLoader.track(promesse, poids) : une étape de plus à attendre (la barre avance quand elle se termine)
//   SiteLoader.done                   : promesse résolue quand l'écran a commencé à disparaître
// Sécurité : l'écran disparaît de toute façon au bout de 20 s (et la CSS le masque si ce script manque).
// =====================================================================================================
(function () {
    const el = document.getElementById('site-loader');
    const bar = el && el.querySelector('.sl-bar span');
    const pct = el && el.querySelector('.sl-pct');
    let total = 0, doneW = 0, shown = 0, finished = false, resolveDone;
    const pending = new Set();
    const done = new Promise(r => { resolveDone = r; });

    function paint() {
        // la barre rattrape doucement la progression réelle
        if (!el || finished) return;
        const target = total ? doneW / total : 0;
        shown += (target - shown) * 0.12;
        if (bar) bar.style.transform = `scaleX(${Math.max(0.02, shown).toFixed(3)})`;
        if (pct) pct.textContent = Math.round(shown * 100) + ' %';
        requestAnimationFrame(paint);
    }

    function finish() {
        if (finished) return;
        finished = true;
        if (bar) bar.style.transform = 'scaleX(1)';
        if (pct) pct.textContent = '100 %';
        if (el) {
            el.classList.add('is-done');
            setTimeout(() => el.remove(), 900);
        }
        document.documentElement.classList.remove('is-loading');
        resolveDone();
    }

    function check() {
        if (pending.size || finished) return;
        // laisse la barre arriver au bout avant de lever le rideau
        setTimeout(finish, 350);
    }

    function track(promise, weight = 1) {
        if (finished) return promise;
        total += weight;
        const p = Promise.resolve(promise).catch(err => console.warn(err));
        pending.add(p);
        p.then(() => { pending.delete(p); doneW += weight; check(); });
        return promise;
    }

    // étape de base : la page entière (scripts, images visibles, polices)
    track(new Promise(res => {
        const fonts = () => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(res, res);
        if (document.readyState === 'complete') fonts(); else window.addEventListener('load', fonts, { once: true });
    }), 2);

    setTimeout(finish, 20000);
    if (el) requestAnimationFrame(paint);
    window.SiteLoader = { track, done, get finished() { return finished; } };
})();
