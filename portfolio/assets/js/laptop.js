// =====================================================================================================
// OUVERTURE D'UN PROJET : UN ORDINATEUR 3D (mode espace, à l'ordinateur)
// À la place de la fiche classique : un portable monte dans l'espace, s'ouvre et s'allume sur le projet.
//   - projet jouable : la vraie démo se lance dans l'écran de l'ordinateur ;
//   - sinon : sa capture d'écran (ou une affiche à son nom) ;
//   - à côté : catégorie, titre, description, technos et boutons (démo, GitHub, téléchargement).
// Croix, Échap ou clic à côté : l'écran se referme et l'ordinateur redescend.
// Le portable est construit en code (formes extrudées, clavier dessiné dans un canvas) et n'est créé qu'à la
// première ouverture. En mode pro, sur téléphone / tablette ou avec « réduire les animations », c'est la fiche
// classique (modal.js) qui s'ouvre.
// =====================================================================================================
(function () {
    if (typeof THREE === 'undefined' || typeof gsap === 'undefined' || typeof openProjectModal !== 'function'
        || REDUCED_MOTION || COARSE_POINTER) return;
    const classicOpen = openProjectModal;
    const EN = document.documentElement.lang === 'en';
    const txt = (sel, fr, en) => { const el = document.querySelector(sel); return (el && el.textContent.trim()) || (EN ? en : fr); };

    // ---------- INTERFACE (créée une fois) ----------
    let ui = null, three = null, current = null, opening = null, isOpen = false;

    function buildUI() {
        const root = document.createElement('div');
        root.className = 'lv'; root.hidden = true;
        root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
        root.setAttribute('data-lenis-prevent', '');
        root.innerHTML = `
            <div class="lv-backdrop"></div>
            <canvas class="lv-canvas"></canvas>
            <div class="lv-frame"><iframe title="${EN ? 'Project demo' : 'Démo du projet'}" loading="lazy"></iframe><div class="lv-loading">${EN ? 'Starting the demo…' : 'Lancement de la démo…'}</div></div>
            <button type="button" class="lv-bubble" aria-expanded="false">
                <span class="lv-bubble-i">i</span><span class="lv-bubble-name"></span><span class="lv-bubble-hint">${EN ? 'Details' : 'Détails'}</span>
            </button>
            <aside class="lv-info" aria-hidden="true">
                <span class="lv-cat"></span>
                <h3 class="lv-title"></h3>
                <p class="lv-live"><span></span>${EN ? 'Live demo, playable on the screen' : 'Démo en direct, jouable sur l\'écran'}</p>
                <p class="lv-desc"></p>
                <button type="button" class="lv-more">${EN ? 'Read more' : 'Lire la suite'}</button>
                <span class="lv-label">${txt('[data-i18n="modal.stack"]', 'Stack technique', 'Tech stack')}</span>
                <div class="lv-tags"></div>
                <div class="lv-actions">
                    <a class="lv-btn lv-btn--gold lv-download" target="_blank" rel="noopener">${txt('[data-i18n="modal.download"]', 'Télécharger pour Windows', 'Download for Windows')}</a>
                    <a class="lv-btn lv-btn--white lv-demo" target="_blank" rel="noopener">${txt('[data-i18n="modal.view"]', 'Voir le projet', 'View project')} ↗</a>
                    <a class="lv-btn lv-full" target="_blank" rel="noopener">${EN ? 'Full screen' : 'Plein écran'} ⤢</a>
                    <a class="lv-btn lv-github" target="_blank" rel="noopener">GitHub</a>
                </div>
            </aside>
            <button type="button" class="lv-close" aria-label="${EN ? 'Close' : 'Fermer'}">✕</button>`;
        document.body.appendChild(root);
        const $ = s => root.querySelector(s);
        ui = {
            root, backdrop: $('.lv-backdrop'), canvas: $('.lv-canvas'), frame: $('.lv-frame'), iframe: $('iframe'),
            loading: $('.lv-loading'), info: $('.lv-info'), cat: $('.lv-cat'), title: $('.lv-title'), live: $('.lv-live'),
            desc: $('.lv-desc'), tags: $('.lv-tags'), download: $('.lv-download'), demo: $('.lv-demo'), full: $('.lv-full'),
            github: $('.lv-github'), close: $('.lv-close'), more: $('.lv-more'),
            bubble: $('.lv-bubble'), bubbleName: $('.lv-bubble-name'),
        };
        ui.bubble.addEventListener('click', () => toggleDetails());
        ui.close.addEventListener('click', close);
        ui.more.addEventListener('click', () => { ui.desc.classList.remove('is-clamped'); ui.more.style.display = 'none'; });
        ui.backdrop.addEventListener('click', close);
        ui.canvas.addEventListener('click', onCanvasClick);
        ui.iframe.addEventListener('load', () => { if (ui.iframe.getAttribute('src')) { ui.loading.style.opacity = 0; ui.iframe.style.opacity = 1; } });
        window.addEventListener('keydown', e => {
            if (e.code !== 'Escape' || !isOpen) return;
            if (ui.root.classList.contains('is-details')) toggleDetails(false); else close();
        });
        window.addEventListener('resize', () => { if (three) { three.resize(); three.render(); } });
    }

    // ---------- SCÈNE 3D (créée une fois) ----------
    function buildThree() {
        const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, alpha: true, antialias: true });
        ui.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost(); }, { once: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x0a0a14, 0.75));
        const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-4, 6, 5); scene.add(key);
        const rim = new THREE.PointLight(0xd4af37, 1.4, 14); rim.position.set(3.5, 2.5, -3); scene.add(rim);
        const screenLight = new THREE.PointLight(0x9fb8ff, 0, 5); screenLight.position.set(0, 1.1, 0.3); scene.add(screenLight);

        const W = 3.2, D = 2.2, T = 0.09, LT = 0.055, R = 0.13;
        function slab(w, d, h, r) {
            const s = new THREE.Shape();
            s.moveTo(-w / 2 + r, -d / 2);
            s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
            s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
            s.lineTo(-w / 2 + r, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
            s.lineTo(-w / 2, -d / 2 + r); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
            const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 6 });
            g.rotateX(-Math.PI / 2);
            return g;
        }
        const shell = new THREE.MeshStandardMaterial({ color: 0x2a2d38, metalness: 0.75, roughness: 0.32 });
        const laptop = new THREE.Group();
        scene.add(laptop);
        laptop.add(new THREE.Mesh(slab(W, D, T, R), shell));

        // dessus du clavier, dessiné une fois
        const kc = document.createElement('canvas'); kc.width = 1024; kc.height = 704;
        const k = kc.getContext('2d');
        const rr = (x, y, w, h, r) => { k.beginPath(); if (k.roundRect) k.roundRect(x, y, w, h, r); else k.rect(x, y, w, h); };
        k.fillStyle = '#20232c'; k.fillRect(0, 0, 1024, 704);
        [14, 14, 13, 12, 11].forEach((n, r) => {
            const kw = 58, gap = 8, top = 52, start = (1024 - (n * kw + (n - 1) * gap)) / 2;
            for (let i = 0; i < n; i++) {
                if (r === 4 && i > 5 && i < 9) continue;
                const wide = r === 4 && i === 5 ? kw * 4 + gap * 3 : kw, px = start + i * (kw + gap), py = top + r * (kw + gap);
                k.fillStyle = '#0d0f15'; rr(px, py, wide, kw, 8); k.fill();
                k.fillStyle = 'rgba(212,175,55,0.22)'; k.fillRect(px + 12, py + 14, wide - 24, 3);
            }
        });
        k.fillStyle = '#1a1d25'; k.strokeStyle = 'rgba(255,255,255,0.08)'; k.lineWidth = 2;
        rr(352, 432, 320, 220, 14); k.fill(); k.stroke();
        const deckMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(kc), metalness: 0.3, roughness: 0.6, emissive: 0xd4af37, emissiveIntensity: 0 });
        const deck = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.22, D - 0.2), deckMat);
        deck.rotation.x = -Math.PI / 2; deck.position.y = T + 0.016;
        laptop.add(deck);

        // couvercle, charnière au bord arrière : fermé (0) → ouvert (≈ -106°)
        const lid = new THREE.Group();
        lid.position.set(0, T + 0.03, -D / 2 + 0.02);
        laptop.add(lid);
        const lidShell = new THREE.Mesh(slab(W, D - 0.04, LT, R), shell);
        lidShell.position.set(0, 0, (D - 0.04) / 2);
        lid.add(lidShell);
        const logo = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.25, emissive: 0x3a2a06 }));
        logo.rotation.x = -Math.PI / 2; logo.position.set(0, LT + 0.017, (D - 0.04) / 2);
        lid.add(logo);

        const screenMat = new THREE.ShaderMaterial({
            uniforms: { tMap: { value: null }, uRect: { value: new THREE.Vector4(1, 1, 0, 0) }, uPower: { value: 0 } },
            vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: `
                uniform sampler2D tMap; uniform vec4 uRect; uniform float uPower; varying vec2 vUv;
                void main(){
                    vec3 c = texture2D(tMap, vUv * uRect.xy + uRect.zw).rgb;
                    float glare = (1.0 - smoothstep(0.0, 0.55, abs(vUv.x - vUv.y * 0.6 - 0.15))) * 0.06;
                    float vig = 1.0 - smoothstep(0.35, 1.15, length(vUv - 0.5) * 1.4);
                    // allumage : une bande lumineuse balaie l'écran du centre vers les bords
                    float band = 1.0 - smoothstep(uPower * 0.62 - 0.08, uPower * 0.62, abs(vUv.y - 0.5));
                    vec3 on = c * vig + glare;
                    gl_FragColor = vec4(mix(vec3(0.015, 0.017, 0.025), on, band * smoothstep(0.0, 0.15, uPower)), 1.0);
                }`,
        });
        const SW = W - 0.26, SH = D - 0.34;
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat);
        screen.rotation.x = Math.PI / 2;
        screen.position.set(0, -0.022, (D - 0.04) / 2 + 0.04);
        lid.add(screen);

        const sh = document.createElement('canvas'); sh.width = sh.height = 128;
        const shx = sh.getContext('2d'), sg = shx.createRadialGradient(64, 64, 0, 64, 64, 64);
        sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        shx.fillStyle = sg; shx.fillRect(0, 0, 128, 128);
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, D * 1.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.02;
        laptop.add(shadow);

        // ---------- état animé ----------
        // rise : 0 en bas / 1 en place ; open : couvercle ; power : écran ; cam : 0 vue de trois quarts → 1 face à l'écran
        const S = { rise: 0, open: 0, power: 0, cam: 0 };
        const tmpC = new THREE.Vector3(), tmpN = new THREE.Vector3(), camA = new THREE.Vector3(), camB = new THREE.Vector3();
        const look = new THREE.Vector3(), lookA = new THREE.Vector3(0, 0.4, 0);

        function resize() {
            const w = window.innerWidth, h = window.innerHeight;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
        // pose finale de la caméra : face à l'écran, le long de sa normale, assez loin pour qu'il tienne
        function finalCamera(out, outLook) {
            screen.updateWorldMatrix(true, false);
            screen.getWorldPosition(tmpC);
            tmpN.set(0, 0, 1).transformDirection(screen.matrixWorld);
            const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            // l'écran remplit la fenêtre (un fin liseré du cadre reste visible)
            const d = Math.max(SW / (2 * vt * camera.aspect * 0.9), SH / (2 * vt * 0.86));
            out.copy(tmpC).addScaledVector(tmpN, d);
            outLook.copy(tmpC);
        }
        function pose() {
            // arrive du fond, bien au centre, sans rotation de côté
            laptop.position.y = (1 - S.rise) * -1.2;
            laptop.position.z = (1 - S.rise) * -9;
            laptop.rotation.y = 0;
            laptop.rotation.x = (1 - S.rise) * 0.25;
            lid.rotation.x = -1.86 * S.open;
            screenMat.uniforms.uPower.value = S.power;
            screenLight.intensity = S.power * 1.3;
            deckMat.emissiveIntensity = S.power * 0.08;
            // de face, légèrement au-dessus → face à l'écran (la pose finale est calculée couvercle ouvert)
            camA.set(0, 2.6, 7.6);
            const keep = lid.rotation.x; lid.rotation.x = -1.86;
            finalCamera(camB, look);
            lid.rotation.x = keep;
            const e = S.cam;
            camera.position.lerpVectors(camA, camB, e);
            camera.lookAt(tmpC.lerpVectors(lookA, look, e));
        }
        // rectangle de l'écran, en pixels (pour poser la démo dessus)
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(() => new THREE.Vector3());
        function screenRect() {
            screen.updateWorldMatrix(true, false);
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => {
                const v = corners[i].set(sx * SW / 2, sy * SH / 2, 0).applyMatrix4(screen.matrixWorld).project(camera);
                const px = (v.x + 1) / 2 * window.innerWidth, py = (1 - v.y) / 2 * window.innerHeight;
                x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
            });
            return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
        }
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
        function hit(e) {
            ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            return ray.intersectObject(laptop, true).some(h => h.object !== shadow);
        }

        // ---------- captures / affiches ----------
        const loader = new THREE.TextureLoader();
        const cache = new Map();
        function cover(img) {
            const sa = SW / SH, ia = img.width / img.height;
            return ia > sa ? new THREE.Vector4(sa / ia, 1, (1 - sa / ia) / 2, 0) : new THREE.Vector4(1, ia / sa, 0, 1 - ia / sa);
        }
        function poster(p) {
            const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
            const x = c.getContext('2d');
            const glow = '#' + (p.glow || 0xd4af37).toString(16).padStart(6, '0');
            const g = x.createRadialGradient(512, 300, 20, 512, 320, 620);
            g.addColorStop(0, glow + '55'); g.addColorStop(0.5, '#0d1022'); g.addColorStop(1, '#05060c');
            x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
            x.textAlign = 'center'; x.fillStyle = '#fff';
            x.font = '800 78px "Plus Jakarta Sans", sans-serif'; x.fillText(p.name, 512, 330);
            x.fillStyle = glow; x.font = '700 24px "Plus Jakarta Sans", sans-serif';
            x.fillText((p.category || '').toUpperCase(), 512, 385);
            return new THREE.CanvasTexture(c);
        }
        function textureFor(p) {
            if (cache.has(p.id)) return cache.get(p.id);
            let entry;
            if (p.image) {
                entry = { tex: null, rect: new THREE.Vector4(1, 1, 0, 0) };
                entry.tex = loader.load(p.image, t => { entry.rect = cover(t.image); if (current === p) screenMat.uniforms.uRect.value = entry.rect; });
                entry.tex.minFilter = THREE.LinearFilter; entry.tex.generateMipmaps = false;
            } else {
                entry = { tex: poster(p), rect: new THREE.Vector4(1, 1, 0, 0) };
            }
            cache.set(p.id, entry);
            return entry;
        }
        function setProject(p) {
            const e = textureFor(p);
            screenMat.uniforms.tMap.value = e.tex;
            screenMat.uniforms.uRect.value = e.rect;
        }

        let running = false;
        function render() { pose(); renderer.render(scene, camera); }
        function loop() {
            if (!running) return;
            requestAnimationFrame(loop);
            render();
            if (ui.frame.classList.contains('is-on')) placeFrame();
        }
        function start() { if (!running) { running = true; loop(); } }
        function stop() { running = false; }
        function placeFrame() {
            const r = screenRect();
            const f = ui.frame.style;
            f.left = r.x.toFixed(1) + 'px'; f.top = r.y.toFixed(1) + 'px';
            f.width = r.w.toFixed(1) + 'px'; f.height = r.h.toFixed(1) + 'px';
        }
        resize();
        return { S, resize, render, start, stop, setProject, hit, placeFrame };
    }

    function overLaptop(e) { return three && three.hit(e); }
    function onCanvasClick(e) { if (!overLaptop(e)) close(); }

    // Contexte WebGL perdu (GPU saturé, onglet en veille…) : on jette la scène, on remet un canvas neuf
    // pour la prochaine ouverture et, si l'ordinateur était affiché, on bascule sur la fiche classique.
    function contextLost() {
        if (!three) return;
        three.stop(); three = null;
        const fresh = ui.canvas.cloneNode(false);
        ui.canvas.replaceWith(fresh); ui.canvas = fresh;
        fresh.addEventListener('click', onCanvasClick);
        if (!isOpen) return;
        isOpen = false;
        if (opening) opening.kill();
        ui.frame.classList.remove('is-on');
        ui.iframe.removeAttribute('src');
        ui.root.hidden = true;
        document.body.classList.remove('modal-active');
        if (window.__lenis) window.__lenis.start();
        classicOpen(current);
    }

    // ---------- OUVRIR / FERMER ----------
    function fill(p) {
        ui.cat.textContent = p.category || '';
        ui.bubbleName.textContent = p.name || p.title || '';
        ui.title.textContent = p.name;
        ui.desc.textContent = p.desc || p.short || '';
        // description longue : repliée, avec « Lire la suite »
        const long = ui.desc.textContent.length > 420;
        ui.desc.classList.toggle('is-clamped', long);
        ui.more.style.display = long ? '' : 'none';
        ui.tags.innerHTML = '';
        (p.tags || []).forEach(t => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = t; ui.tags.appendChild(s); });
        const link = (el, href) => { el.style.display = href ? '' : 'none'; if (href) el.href = href; };
        link(ui.download, p.download); link(ui.demo, p.demo); link(ui.github, p.github); link(ui.full, p.preview);
        ui.live.style.display = p.preview ? '' : 'none';
    }

    function open(p) {
        if (!ui) buildUI();
        if (!three) {
            try { three = buildThree(); } catch (err) { console.warn(err); return classicOpen(p); }
        }
        current = p;
        isOpen = true;
        fill(p);
        three.setProject(p);
        three.resize();
        if (opening) opening.kill();
        const S = three.S;
        Object.assign(S, { rise: 0, open: 0, power: 0, cam: 0 });
        ui.root.hidden = false;
        ui.frame.classList.remove('is-on');
        ui.iframe.style.opacity = 0; ui.loading.style.opacity = 0;
        ui.iframe.removeAttribute('src');
        document.body.classList.add('modal-active');
        if (window.__lenis) window.__lenis.stop();
        three.start();
        toggleDetails(false);
        opening = gsap.timeline();
        opening
            .fromTo(ui.backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0)
            .set(ui.canvas, { opacity: 1 }, 0)
            .fromTo(ui.close, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, 0.3)
            .to(S, { rise: 1, duration: 1.1, ease: 'expo.out' }, 0.05)
            .to(S, { open: 1, duration: 1.1, ease: 'power3.inOut' }, 0.55)
            .to(S, { cam: 1, duration: 1.5, ease: 'power3.inOut' }, 0.6)
            .to(S, { power: 1, duration: 0.8, ease: 'power2.out' }, 1.35)
            .fromTo(ui.bubble, { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.8)' }, 1.6)
            .call(() => {
                // projet jouable : la démo prend place dans l'écran
                if (!p.preview || current !== p) return;
                three.placeFrame();
                ui.frame.classList.add('is-on');
                ui.loading.style.opacity = 1;
                ui.iframe.src = p.preview;
            }, null, 2.15);
        setTimeout(() => ui.close.focus({ preventScroll: true }), 50);
    }

    // bulle en haut à gauche : affiche / masque la fiche du projet par-dessus l'écran
    function toggleDetails(force) {
        const on = force === undefined ? !ui.root.classList.contains('is-details') : force;
        ui.root.classList.toggle('is-details', on);
        ui.bubble.setAttribute('aria-expanded', on);
        ui.info.setAttribute('aria-hidden', !on);
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        const S = three.S;
        if (opening) opening.kill();
        toggleDetails(false);
        ui.frame.classList.remove('is-on');
        ui.iframe.style.opacity = 0; ui.loading.style.opacity = 0;
        setTimeout(() => { if (!isOpen) ui.iframe.removeAttribute('src'); }, 300);
        opening = gsap.timeline({
            onComplete: () => {
                ui.root.hidden = true;
                three.stop();
                document.body.classList.remove('modal-active');
                if (window.__lenis) window.__lenis.start();
            },
        });
        opening
            .to(ui.bubble, { opacity: 0, y: -12, duration: 0.3, ease: 'power2.in' }, 0)
            .to(ui.close, { opacity: 0, duration: 0.25 }, 0)
            .to(S, { power: 0, duration: 0.3, ease: 'power2.in' }, 0)
            .to(S, { cam: 0, duration: 0.9, ease: 'power3.inOut' }, 0.1)
            .to(S, { open: 0, duration: 0.7, ease: 'power3.in' }, 0.25)
            .to(S, { rise: 0, duration: 0.6, ease: 'power3.in' }, 0.75)
            // l'ordinateur s'efface d'abord, le site ne réapparaît qu'une fois qu'il a disparu
            .to(ui.canvas, { opacity: 0, duration: 0.3, ease: 'power1.in' }, 1.05)
            .to(ui.backdrop, { opacity: 0, duration: 0.4, ease: 'power2.out' }, 1.35);
    }

    // Toutes les ouvertures de projet (grille, système solaire…) passent par ici
    openProjectModal = function (p) {
        const pro = typeof SiteMode !== 'undefined' && SiteMode.isPro();
        if (pro || window.innerWidth < 900) return classicOpen(p);
        open(p);
    };
})();
