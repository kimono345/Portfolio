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
    let visitCb = null; // visite d'une planète en cours : { onCovered, onClosed } du système solaire

    function buildUI() {
        const root = document.createElement('div');
        root.className = 'lv'; root.hidden = true;
        root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
        root.setAttribute('data-lenis-prevent', '');
        root.innerHTML = `
            <div class="lv-backdrop"></div>
            <canvas class="lv-canvas"></canvas>
            <div class="lv-heat" aria-hidden="true"></div>
            <div class="lv-flash" aria-hidden="true"></div>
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
            bubble: $('.lv-bubble'), bubbleName: $('.lv-bubble-name'), heat: $('.lv-heat'), flash: $('.lv-flash'),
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
            if (planet) { planet.camera.aspect = w / h; planet.camera.updateProjectionMatrix(); }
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
            const onPlanet = stage === 'planet';
            const scr = onPlanet ? planet.screen : screen, cam = onPlanet ? planet.camera : camera;
            const sw = onPlanet ? planet.SW : SW, shh = onPlanet ? planet.SH : SH;
            scr.updateWorldMatrix(true, false);
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => {
                const v = corners[i].set(sx * sw / 2, sy * shh / 2, 0).applyMatrix4(scr.matrixWorld).project(cam);
                const px = (v.x + 1) / 2 * window.innerWidth, py = (1 - v.y) / 2 * window.innerHeight;
                x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
            });
            return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
        }
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
        function hit(e) {
            if (stage === 'planet') return true; // sur la planète, un clic dans le décor ne ferme pas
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
        function render() {
            if (stage === 'planet') { planet.pose(); renderer.render(planet.scene, planet.camera); }
            else { pose(); renderer.render(scene, camera); }
        }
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
        // ---------- SURFACE D'UNE PLANÈTE (visite depuis le système solaire) ----------
        let stage = 'laptop', planet = null;
        function buildPlanetStage() {
            const pScene = new THREE.Scene();
            const pCam = new THREE.PerspectiveCamera(50, camera.aspect, 0.1, 1400);
            const sunDir = new THREE.Vector3(-0.55, 0.16, -0.82).normalize();

            // ciel : diffusion de l'atmosphère (zénith plus sombre, horizon voilé), halo et disque du soleil
            const skyMat = new THREE.ShaderMaterial({
                side: THREE.BackSide, depthWrite: false,
                uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: sunDir }, uStars: { value: 0.6 } },
                vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: `
                    uniform vec3 uTop, uHorizon, uGlow, uSun; uniform float uStars; varying vec3 vDir;
                    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
                    void main(){
                        vec3 d = normalize(vDir);
                        float y = max(d.y, 0.0);
                        // épaisseur d'air traversée : bien plus grande à l'horizon
                        float air = 1.0 / (y + 0.12);
                        vec3 top = pow(uTop, vec3(2.2)), hor = pow(uHorizon, vec3(2.2));
                        vec3 col = mix(top, hor, clamp(air * 0.11, 0.0, 1.0));
                        float s = max(dot(d, uSun), 0.0);
                        // diffusion avant (halo autour du soleil, plus fort près de l'horizon)
                        col += pow(uGlow, vec3(2.2)) * (pow(s, 8.0) * 0.6 + pow(s, 64.0) * 1.2) * (0.6 + 0.4 * clamp(air * 0.1, 0.0, 1.0));
                        // disque solaire
                        col += vec3(1.0, 0.95, 0.85) * smoothstep(0.9993, 0.9997, s) * 30.0;
                        // sous l'horizon : sol lointain dans la brume
                        col = mix(col, hor * 0.7, smoothstep(0.0, -0.08, d.y));
                        vec3 q = floor(d * 380.0);
                        float n = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
                        col += step(0.9985, n) * smoothstep(0.25, 0.8, d.y) * uStars * 0.5;
                        gl_FragColor = vec4(pow(aces(col * 1.2), vec3(1.0 / 2.2)), 1.0);
                    }`,
            });
            pScene.add(new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), skyMat));
            pScene.fog = new THREE.FogExp2(0x000000, 0.0042);

            // autre astre dans le ciel (vraie planète en shader, avec ses anneaux), éclairé par le même soleil
            const moon = new THREE.Group();
            moon.position.set(260, 170, -520);
            pScene.add(moon);
            let moonMesh = null, moonRing = null;
            const moons = {};

            // sol : relief en bruit fractal, ombrage lisse, grain de détail (recalculé pour chaque planète)
            const GS = 760, GN = 220;
            const groundGeo = new THREE.PlaneGeometry(GS, GS, GN, GN);
            groundGeo.rotateX(-Math.PI / 2);
            groundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(groundGeo.attributes.position.count * 3), 3));
            const detail = makeDetailTexture(512, 7);
            const groundDetail = detail.clone(); groundDetail.needsUpdate = true; groundDetail.repeat.set(70, 70);
            const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: groundDetail, bumpMap: groundDetail, bumpScale: 0.06, roughness: 0.97, metalness: 0.0 });
            const ground = new THREE.Mesh(groundGeo, groundMat);
            ground.receiveShadow = true;
            pScene.add(ground);
            let noise = makeNoise2D(1);
            const height = (x, z) => {
                const r = Math.hypot(x, z);
                // collines douces + dunes fines, aplanies autour du bureau
                let h = noise.fbm(x * 0.012, z * 0.012, 6) * 9 + noise.fbm(x * 0.06 + 40, z * 0.06, 3) * 1.4;
                h *= Math.min(1, Math.max(0, (r - 9) / 45));
                // chaînes de montagnes au loin (crêtes)
                h += Math.pow(Math.max(0, (r - 95) / 200), 1.3) * noise.ridged(x * 0.008 + 7, z * 0.008, 6) * 120;
                return h;
            };

            // lacs (lave incandescente ou glace) qui remplissent les creux
            const lakeTex = makeDetailTexture(256, 19, 110, 300); lakeTex.repeat.set(24, 24); // croûte sombre et veines brillantes
            const lakeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveMap: lakeTex, roughness: 0.15, metalness: 0.1 });
            const lake = new THREE.Mesh(new THREE.PlaneGeometry(GS, GS), lakeMat);
            lake.rotation.x = -Math.PI / 2; lake.receiveShadow = true; lake.visible = false;
            pScene.add(lake);

            // rochers irréguliers, lissés, avec le même grain que le sol
            const rockDetail = detail.clone(); rockDetail.needsUpdate = true; rockDetail.repeat.set(2, 2);
            const rockMat = new THREE.MeshStandardMaterial({ color: 0x555555, map: rockDetail, bumpMap: rockDetail, bumpScale: 0.25, roughness: 0.92 });
            const rocks = new THREE.InstancedMesh(makeAsteroidGeometry(2), rockMat, 140);
            rocks.castShadow = true; rocks.receiveShadow = true;
            pScene.add(rocks);
            const dummy = new THREE.Object3D();

            // nuages traversés pendant la descente
            const cloudTexs = [makeCloudPuffTexture(5), makeCloudPuffTexture(11), makeCloudPuffTexture(23)];
            const clouds = [];
            for (let i = 0; i < 46; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexs[i % 3], transparent: true, depthWrite: false, fog: false, opacity: 0 }));
                const a = Math.random() * Math.PI * 2, r = Math.random() * 110;
                sp.position.set(Math.cos(a) * r, 45 + Math.random() * 110, 40 + Math.sin(a) * r);
                const k = 50 + Math.random() * 80; sp.scale.set(k, k * 0.55, 1);
                sp.material.rotation = (Math.random() - 0.5) * 0.3;
                sp.userData.o = 0.45 + Math.random() * 0.4;
                clouds.push(sp); pScene.add(sp);
            }

            // fine poussière en suspension, éclairée à contre-jour
            const DN = 260, dPos = new Float32Array(DN * 3);
            for (let i = 0; i < DN; i++) { dPos[i * 3] = (Math.random() - 0.5) * 70; dPos[i * 3 + 1] = Math.random() * 16; dPos[i * 3 + 2] = (Math.random() - 0.5) * 50 + 8; }
            const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
            const dustMat = new THREE.PointsMaterial({ size: 0.12, map: makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
            const dust = new THREE.Points(dustGeo, dustMat);
            pScene.add(dust);

            // lumières : soleil rasant qui projette des ombres, ciel en lumière d'ambiance
            const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5); pScene.add(hemi);
            const sunL = new THREE.DirectionalLight(0xfff0d8, 1.6); sunL.position.copy(sunDir).multiplyScalar(100); pScene.add(sunL);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            sunL.castShadow = true;
            sunL.shadow.mapSize.set(2048, 2048);
            Object.assign(sunL.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 40, far: 170 });
            sunL.shadow.bias = -0.0004;
            sunL.shadow.normalBias = 0.03;
            sunL.shadow.camera.updateProjectionMatrix();

            // ---------- SETUP : bureau, écran, tour, clavier et souris, posé sur la planète ----------
            const rig = new THREE.Group();
            pScene.add(rig);
            const metal = new THREE.MeshStandardMaterial({ color: 0x15171f, metalness: 0.7, roughness: 0.35 });
            const matte = new THREE.MeshStandardMaterial({ color: 0x0b0c11, metalness: 0.2, roughness: 0.7 });
            const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, metalness: 0.6, roughness: 0.4 });
            const rgb = () => trimMat; // détails (molette, cadres de ventilateurs…) : sobres, sans RGB
            const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); rig.add(o); return o; };


            // bureau
            const DY = 2.05; // hauteur du plateau
            box(6.2, 0.12, 2.7, metal, 0, DY, 0);
            [-2.85, 2.85].forEach(x => { box(0.14, DY, 0.14, matte, x, DY / 2, 0.95); box(0.14, DY, 0.14, matte, x, DY / 2, -0.95); box(0.14, 0.08, 2.1, matte, x, 0.04, 0); });

            // écran (dalle = l'écran de démo) sur son pied
            const PSW = 3.5, PSH = PSW * SH / SW;
            const scrY = DY + 0.06 + 0.42 + PSH / 2, scrZ = -0.55;
            box(PSW + 0.14, PSH + 0.14, 0.12, matte, 0, scrY, scrZ);
            box(0.16, 0.55, 0.1, metal, 0, DY + 0.06 + 0.3, scrZ - 0.12);
            box(1.0, 0.04, 0.55, metal, 0, DY + 0.08, scrZ - 0.05);
            const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(PSW, PSH), screenMat);
            pScreen.position.set(0, scrY, scrZ + 0.062);
            rig.add(pScreen);

            // tapis de bureau
            box(4.5, 0.02, 1.45, new THREE.MeshStandardMaterial({ color: 0x0d0e13, roughness: 0.95 }), 0.15, DY + 0.07, 0.62);

            // ---------- CLAVIER (TKL) : vraies touches, lumière qui passe entre elles ----------
            const kbd = new THREE.Group();
            kbd.position.set(-0.45, DY + 0.08, 0.66);
            kbd.rotation.x = 0.05;
            rig.add(kbd);
            const U = 0.135;
            const ROWS = [
                [1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1],
                [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
                [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
                [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
                [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
                [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
            ];
            const KW = 15 * U, KD = ROWS.length * U + 0.1 * U;
            const caseMat = new THREE.MeshStandardMaterial({ color: 0x1c1f27, metalness: 0.8, roughness: 0.3 });
            kbd.add(new THREE.Mesh(slab(KW + 0.14, KD + 0.14, 0.07, 0.04), caseMat));
            // plaque sous les touches
            const plate = new THREE.Mesh(new THREE.PlaneGeometry(KW, KD), new THREE.MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.8 }));
            plate.rotation.x = -Math.PI / 2; plate.position.y = 0.072;
            kbd.add(plate);
            // touches : une instance par touche, plus étroites en haut
            const capGeo = new THREE.CylinderGeometry(0.5 * Math.SQRT2 * 0.82, 0.5 * Math.SQRT2, 1, 4, 1);
            capGeo.rotateY(Math.PI / 4); capGeo.translate(0, 0.5, 0);
            const keys = [];
            ROWS.forEach((row, r) => {
                let x = 0;
                row.forEach(w => {
                    if (w < 0) { x += -w; return; }
                    keys.push({ x: -KW / 2 + (x + w / 2) * U, z: -KD / 2 + (r + 0.55) * U, w, r });
                    x += w;
                });
            });
            const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.1, emissive: 0x050505 });
            const keycaps = new THREE.InstancedMesh(capGeo, capMat, keys.length);
            const kd = new THREE.Object3D(), keyCol = new THREE.Color();
            keys.forEach((k, n) => {
                kd.position.set(k.x, 0.072, k.z);
                kd.scale.set(k.w * U - 0.018, 0.055 + (5 - k.r) * 0.003, U - 0.018);
                kd.updateMatrix(); keycaps.setMatrixAt(n, kd.matrix);
                keycaps.setColorAt(n, keyCol.set(0x22252d));
            });
            kbd.add(keycaps);
            kbd.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
                new THREE.Vector3(0.1, 0.03, -KD / 2 - 0.05), new THREE.Vector3(0.2, 0.01, -KD / 2 - 0.4), new THREE.Vector3(0.9, 0.01, -KD / 2 - 0.8), new THREE.Vector3(2.4, 0.01, -KD / 2 - 0.9),
            ]), 24, 0.012, 6), matte));

            // ---------- SOURIS GAMING ----------
            const mouse = new THREE.Group();
            mouse.position.set(1.62, DY + 0.08, 0.66); mouse.rotation.y = -0.12;
            rig.add(mouse);
            const shellM = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.45, metalness: 0.3 });
            const mbody = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), shellM);
            mbody.scale.set(0.17, 0.11, 0.3); mbody.position.z = 0.02;
            mouse.add(mbody);
            const msole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), shellM);
            msole.scale.set(0.17, 0.02, 0.3); msole.position.set(0, 0.01, 0.02);
            mouse.add(msole);
            const split = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.16), matte);
            split.position.set(0, 0.105, -0.13); split.rotation.x = 0.35; mouse.add(split);
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 18), rgb(0.15));
            wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.107, -0.12); mouse.add(wheel);
            const strip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 40, Math.PI), rgb(0.3));
            strip.scale.set(0.172, 0.172, 0.3); strip.rotation.set(Math.PI / 2, 0, 0); strip.position.set(0, 0.02, 0.02); mouse.add(strip);
            const mlogo = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), rgb(0.5));
            mlogo.rotation.x = -Math.PI / 2 + 0.5; mlogo.position.set(0, 0.095, 0.15); mouse.add(mlogo);
            [-1, 1].forEach(sd => { const sb = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.025, 0.05), matte); sb.position.set(sd * 0.165, 0.06, -0.04); mouse.add(sb); });

            // ---------- TOUR PC : paroi vitrée, carte graphique, watercooling, RAM et ventilateurs RGB ----------
            const tower = new THREE.Group();
            tower.position.set(2.55, DY + 0.06, -0.35); tower.rotation.y = 0.55;
            rig.add(tower);
            const TW = 0.95, TH = 2.0, TD = 1.85;
            const caseBlack = new THREE.MeshStandardMaterial({ color: 0x101217, metalness: 0.6, roughness: 0.4 });
            const tbox = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); tower.add(o); return o; };
            tbox(0.04, TH, TD, caseBlack, TW / 2 - 0.02, TH / 2, 0);
            tbox(TW, 0.05, TD, caseBlack, 0, TH - 0.025, 0);
            tbox(TW, 0.06, TD, caseBlack, 0, 0.03, 0);
            tbox(TW, TH, 0.05, caseBlack, 0, TH / 2, -TD / 2 + 0.025);
            [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => tbox(0.12, 0.04, 0.12, matte, a * (TW / 2 - 0.1), -0.02, b * (TD / 2 - 0.12)));
            tbox(TW, TH, 0.04, new THREE.MeshStandardMaterial({ color: 0x0c0d12, metalness: 0.4, roughness: 0.8, transparent: true, opacity: 0.92 }), 0, TH / 2, TD / 2 - 0.02);
            const fanGeo = new THREE.TorusGeometry(0.26, 0.03, 8, 40);
            const bladeGeo = new THREE.CircleGeometry(0.22, 7);
            const fans = [];
            const fan = (x, y, z, off) => {
                const g = new THREE.Group(); g.position.set(x, y, z); tower.add(g);
                g.add(new THREE.Mesh(fanGeo, rgb(off)));
                const bl = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.6, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
                g.add(bl); fans.push(bl);
                return g;
            };
            [1.45, 0.92, 0.39].forEach((y, k) => fan(0, y, TD / 2 - 0.08, k * 0.1));
            fan(0, TH - 0.08, -0.2, 0.4).rotation.x = Math.PI / 2;
            fan(0, 1.45, -TD / 2 + 0.08, 0.55);
            const mbc = document.createElement('canvas'); mbc.width = 256; mbc.height = 256;
            const mx = mbc.getContext('2d');
            mx.fillStyle = '#121418'; mx.fillRect(0, 0, 256, 256);
            mx.strokeStyle = 'rgba(255,255,255,0.05)'; mx.lineWidth = 1;
            for (let k = 0; k < 40; k++) { mx.beginPath(); const y0 = Math.random() * 256; mx.moveTo(Math.random() * 256, y0); mx.lineTo(Math.random() * 256, y0); mx.lineTo(Math.random() * 256, Math.random() * 256); mx.stroke(); }
            mx.fillStyle = '#23262e'; mx.fillRect(150, 20, 60, 60); mx.fillRect(30, 150, 190, 18); mx.fillRect(30, 190, 190, 12);
            const mobo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.45), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(mbc), roughness: 0.7, metalness: 0.3 }));
            mobo.rotation.y = -Math.PI / 2; mobo.position.set(TW / 2 - 0.05, 1.18, -0.2);
            tower.add(mobo);
            const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 32), caseBlack);
            pump.rotation.z = Math.PI / 2; pump.position.set(TW / 2 - 0.1, 1.45, -0.05); tower.add(pump);
            const pumpRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 40), rgb(0.2));
            pumpRing.rotation.y = Math.PI / 2; pumpRing.position.set(TW / 2 - 0.145, 1.45, -0.05); tower.add(pumpRing);
            [-0.06, 0.06].forEach(dz => tower.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
                new THREE.Vector3(TW / 2 - 0.12, 1.52, -0.05 + dz), new THREE.Vector3(TW / 2 - 0.2, 1.75, -0.1 + dz), new THREE.Vector3(TW / 2 - 0.3, TH - 0.15, -0.25 + dz),
            ]), 16, 0.022, 6), matte)));
            tbox(0.7, 0.06, 1.2, caseBlack, 0.02, TH - 0.12, -0.2);
            for (let k = 0; k < 4; k++) {
                const z = 0.2 + k * 0.06;
                tbox(0.1, 0.42, 0.025, caseBlack, TW / 2 - 0.1, 1.35, z);
                tbox(0.1, 0.03, 0.027, rgb(0.6 + k * 0.05), TW / 2 - 0.1, 1.575, z);
            }
            tbox(0.32, 0.17, 1.25, new THREE.MeshStandardMaterial({ color: 0x1b1e26, metalness: 0.7, roughness: 0.35 }), TW / 2 - 0.22, 0.78, -0.1);
            tbox(0.008, 0.035, 1.0, rgb(0.75), TW / 2 - 0.385, 0.8, -0.1);
            tbox(0.06, 0.03, 0.2, trimMat, TW / 2 - 0.385, 0.74, 0.35);
            tbox(TW - 0.08, 0.38, TD - 0.1, caseBlack, 0, 0.25, 0);
            const glass = new THREE.Mesh(new THREE.PlaneGeometry(TD - 0.06, TH - 0.08), new THREE.MeshStandardMaterial({ color: 0x0a0d18, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false }));
            glass.rotation.y = -Math.PI / 2; glass.position.set(-TW / 2 + 0.01, TH / 2, 0);
            tower.add(glass);
            const glassEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(TW, TH, TD)), new THREE.LineBasicMaterial({ color: 0x2a2e3a }));
            glassEdge.position.y = TH / 2; tower.add(glassEdge);
            const caseLight = new THREE.PointLight(0xdfe6ff, 0, 3); caseLight.position.set(0, 1.1, 0); tower.add(caseLight);

            // lumières RGB du setup
            const rigLight = new THREE.PointLight(0xffffff, 0, 14); rigLight.position.set(0, DY + 1.2, 1.6); rig.add(rigLight);
            const screenGlow = new THREE.PointLight(0x9fb8ff, 0, 10); screenGlow.position.set(0, scrY, scrZ + 1.5); rig.add(screenGlow);

            // nuage de poussière soulevé par la fusée à l'atterrissage
            const landWave = new THREE.Group();
            pScene.add(landWave);
            const puffs = [];
            for (let i = 0; i < 18; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexs[i % 3], transparent: true, depthWrite: false, opacity: 0 }));
                const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
                sp.userData.dx = Math.cos(a); sp.userData.dz = Math.sin(a); sp.userData.k = 0.7 + Math.random() * 0.6;
                sp.material.rotation = Math.random() * 6;
                landWave.add(sp); puffs.push(sp);
            }

            // la fusée qui vient se poser
            let lander = null, landerFlame = null, landerLight = null;
            const landAt = new THREE.Vector3(-7.2, 0, 1.8);
            if (typeof makeRocket === 'function') {
                const r = makeRocket(); lander = r.group; landerFlame = r.flame;
                lander.scale.setScalar(5.5);
                landerLight = new THREE.PointLight(0xffa040, 0, 26); landerLight.position.y = -0.4;
                lander.add(landerLight);
                pScene.add(lander);
            }

            // ---------- couleurs et relief de la planète visitée ----------
            const cBase = new THREE.Color(), cGlow = new THREE.Color(), tmpCol = new THREE.Color();
            // ombres : tout le setup et la fusée en projettent et en reçoivent
            rig.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
            pScreen.castShadow = false;
            if (lander) lander.traverse(o => { if (o.isMesh && o.material && o.material.blending !== THREE.AdditiveBlending) o.castShadow = true; });

            // teintes naturelles du sol selon le type de planète : la couleur du projet ne fait que les nuancer
            const GROUND = {
                rock: { low: 0x6b5d50, high: 0x9a8f84, steep: 0x4a443f, mix: 0.35 },
                gas: { low: 0x7a6a58, high: 0xb6a58c, steep: 0x5a4c40, mix: 0.4 },
                ink: { low: 0x3c3a4a, high: 0x6c6880, steep: 0x2c2a36, mix: 0.4 },
                ice: { low: 0xc9d6e0, high: 0xf1f5f8, steep: 0x6f7c88, mix: 0.2 },
                lava: { low: 0x2a2320, high: 0x4a3c35, steep: 0x1a1513, mix: 0.12 },
                earth: { low: 0x4f5e34, high: 0x8a8458, steep: 0x5a5148, mix: 0.1 },
            };
            const cLow = new THREE.Color(), cHigh = new THREE.Color(), cSteep = new THREE.Color(), cSnow = new THREE.Color(0xf1f4f8);
            function setPlanet(info) {
                const type = info.type || 'rock';
                cBase.set(info.color || 0x6a7bd6); cGlow.set(info.glow || 0xb8c4ff);
                let seed = 0; for (const ch of String(info.id || 'x')) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
                noise = makeNoise2D(seed + 1);
                // ciel : bleu-gris de diffusion teinté par la planète, horizon voilé et clair
                const tint = cGlow.clone().lerp(new THREE.Color(0x9fb4d0), 0.55);
                const horizon = tint.clone().lerp(new THREE.Color(0xe8e2d8), 0.35).multiplyScalar(type === 'lava' ? 0.55 : 0.85);
                if (type === 'lava') horizon.lerp(new THREE.Color(0xa0502a), 0.4);
                skyMat.uniforms.uHorizon.value.copy(horizon);
                skyMat.uniforms.uTop.value.copy(tint).multiplyScalar(type === 'rock' || type === 'ice' ? 0.12 : 0.32);
                skyMat.uniforms.uGlow.value.copy(new THREE.Color(0xffe2b8).lerp(cGlow, 0.25));
                skyMat.uniforms.uStars.value = type === 'rock' || type === 'ice' ? 1 : 0.25; // air rare : étoiles visibles
                pScene.fog.color.copy(horizon).multiplyScalar(0.92);
                pScene.fog.density = type === 'rock' || type === 'ice' ? 0.0028 : type === 'lava' ? 0.006 : 0.0042;
                hemi.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.3);
                hemi.groundColor.copy(cBase).multiplyScalar(0.25);
                sunL.color.set(type === 'lava' ? 0xffd2a8 : 0xfff0d8);
                // astre du ciel : une autre planète, réaliste, de type différent
                // (une sphère par type, gardée d'une visite à l'autre : son shader, compilé au chargement, resservira)
                const hsl = {}; cGlow.getHSL(hsl);
                const moonCol = new THREE.Color().setHSL((hsl.h + 0.5) % 1, 0.35, 0.6);
                const moonType = type === 'gas' || type === 'ink' ? 'rock' : 'gas';
                if (!moons[moonType]) {
                    const m = new THREE.Mesh(new THREE.SphereGeometry(70, 64, 32), makePlanetMaterial({ type: moonType, radius: 70, light: sunDir, point: false, ambient: 0.01 }));
                    m.rotation.z = 0.4;
                    moon.add(m);
                    moons[moonType] = m;
                }
                Object.keys(moons).forEach(k => { moons[k].visible = k === moonType; });
                setPlanetLook(moons[moonType].material, { type: moonType, color: moonCol, glow: moonCol, seed: 'm' + seed });
                moonMesh = moons[moonType];
                if (!moonRing) {
                    moonRing = new THREE.Mesh(new THREE.RingGeometry(95, 150, 128, 1), makeRingMaterial({ inner: 95, outer: 150, radius: 70, light: sunDir, point: false }));
                    moonRing.rotation.set(1.25, 0.2, 0.3);
                    moon.add(moonRing);
                }
                moonRing.visible = moonType === 'gas';
                moonRing.material.uniforms.uC.value.copy(moonCol).lerp(new THREE.Color(0xd9ccb4), 0.6);
                moonRing.material.uniforms.uSeed.value.copy(seedVec('r' + seed));
                // relief, puis couleurs selon l'altitude et la pente
                const G = GROUND[type] || GROUND.rock;
                cLow.set(G.low).lerp(cBase, G.mix); cHigh.set(G.high).lerp(cBase, G.mix * 0.6); cSteep.set(G.steep).lerp(cBase, G.mix * 0.5);
                const pos = groundGeo.attributes.position, col = groundGeo.attributes.color;
                for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
                pos.needsUpdate = true;
                groundGeo.computeVertexNormals();
                const nrm = groundGeo.attributes.normal;
                for (let i = 0; i < pos.count; i++) {
                    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
                    const slope = 1 - nrm.getY(i);
                    const k = Math.min(1, Math.max(0, (h + 6) / 16));
                    tmpCol.copy(cLow).lerp(cHigh, k);
                    tmpCol.multiplyScalar(0.85 + 0.3 * (noise.fbm(x * 0.05 + 90, z * 0.05, 3) * 0.5 + 0.5));
                    tmpCol.lerp(cSteep, Math.min(1, Math.max(0, (slope - 0.08) * 5)));
                    // neige sur les sommets (et partout à plat sur la lune de glace)
                    const snow = type === 'lava' ? 0 : Math.min(1, Math.max(0, (h - 38) / 14)) * (1 - Math.min(1, slope * 3));
                    tmpCol.lerp(cSnow, snow);
                    col.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
                }
                col.needsUpdate = true;
                // lacs : lave dans les creux de la planète de lave, glace bleutée sur la lune de glace
                lake.visible = type === 'lava' || type === 'ice' || type === 'earth';
                if (lake.visible) {
                    lake.position.y = -3.2;
                    if (type === 'lava') { lakeMat.color.set(0x1a0d08); lakeMat.emissive.set(0xff5a14); lakeMat.emissiveIntensity = 1.25; lakeMat.roughness = 0.6; }
                    else if (type === 'ice') { lakeMat.color.set(0x9fc2dc); lakeMat.emissive.set(0x000000); lakeMat.emissiveIntensity = 0; lakeMat.roughness = 0.08; }
                    else { lakeMat.color.set(0x14324a); lakeMat.emissive.set(0x000000); lakeMat.emissiveIntensity = 0; lakeMat.roughness = 0.05; }
                }
                rockMat.color.copy(cSteep).lerp(cLow, 0.4).multiplyScalar(1.6);
                for (let i = 0; i < rocks.count; i++) {
                    const a = Math.random() * Math.PI * 2, r = 12 + Math.pow(Math.random(), 1.8) * 150;
                    const x = Math.cos(a) * r, z = Math.sin(a) * r;
                    const sc = 0.3 + Math.pow(Math.random(), 2.5) * (r > 40 ? 4.5 : 1.6);
                    dummy.position.set(x, height(x, z) - sc * 0.25, z);
                    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
                    dummy.scale.set(sc, sc * (0.5 + Math.random() * 0.5), sc * (0.8 + Math.random() * 0.4));
                    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
                }
                rocks.instanceMatrix.needsUpdate = true;
                clouds.forEach(c => c.material.color.copy(horizon).lerp(new THREE.Color(0xffffff), 0.7));
                dustMat.color.copy(new THREE.Color(0xffe8c8));
                puffs.forEach(sp => sp.material.color.copy(cLow).lerp(cHigh, 0.5).lerp(new THREE.Color(0xffffff), 0.25));
                landAt.y = height(landAt.x, landAt.z) - 0.05;
                landWave.position.set(landAt.x, landAt.y, landAt.z);
            }

            // ---------- animation ----------
            // dive : descente dans l'atmosphère ; land : la fusée se pose ; touch : poussière à l'impact ;
            // rise : le setup sort du sol ; cam : face à l'écran
            const P = { dive: 0, land: 0, touch: 0, rise: 0, cam: 0 };
            const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), look = new THREE.Vector3(), look2 = new THREE.Vector3();
            const clock = new THREE.Clock();
            const center = new THREE.Vector3(0, scrY, scrZ);
            const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
            function finalPose(out, outLook) {
                const vt = Math.tan(THREE.MathUtils.degToRad(pCam.fov / 2));
                const d = Math.max(PSW / (2 * vt * pCam.aspect * 0.96), PSH / (2 * vt * 0.92));
                out.set(0, scrY, scrZ + 0.062 + d); outLook.copy(center);
            }
            function pose() {
                const t = clock.getElapsedTime();
                const e = P.dive;
                // fusée : descend du ciel, rétrofusée allumée, ralentit et se pose
                const L = P.land;
                if (lander) {
                    lander.position.set(landAt.x + (1 - L) * 14, landAt.y + Math.pow(1 - L, 1.15) * 150, landAt.z - (1 - L) * 20);
                    lander.rotation.set((1 - L) * 0.25, 0.6, -(1 - L) * 0.2);
                    const burn = L > 0 && L < 0.995 ? 1 : 0;
                    landerFlame.visible = burn > 0;
                    landerFlame.scale.set(1 + Math.random() * 0.2, 1.4 + (1 - L) * 1.6 + Math.random() * 0.5, 1 + Math.random() * 0.2);
                    landerLight.intensity = burn * (2.2 + Math.random());
                }
                const tw = P.touch;
                puffs.forEach(sp => {
                    const d = (1.2 + tw * 10) * sp.userData.k, sc = (2 + tw * 7) * sp.userData.k;
                    sp.position.set(sp.userData.dx * d, 0.5 + tw * 1.6 * sp.userData.k, sp.userData.dz * d);
                    sp.scale.set(sc, sc * 0.6, 1);
                    sp.material.opacity = tw > 0 && tw < 1 ? Math.min(1, tw * 6) * Math.pow(1 - tw, 1.4) * 0.7 : 0;
                });
                // caméra : descend en suivant la fusée, puis regarde le bureau
                v1.set(Math.sin(e * 1.4) * 30 * (1 - e) + 6 * e, 5.5 + 185 * Math.pow(1 - e, 1.5), 15 + 155 * (1 - e));
                look.set(0, 40, -60).lerp(lander ? lander.position : center, sm(0.05, 0.45, e));
                look.lerp(v2.copy(landAt).lerp(center, 0.5), sm(0.75, 1, e) * sm(0.6, 1, L));
                if (P.cam > 0) {
                    finalPose(v2, look2);
                    v1.lerp(v2, P.cam); look.lerp(look2, P.cam);
                }
                pCam.position.copy(v1);
                pCam.lookAt(look);
                // secousses pendant la rentrée
                const shake = Math.sin(Math.PI * Math.min(1, e * 1.6)) * 0.012;
                pCam.rotation.z += (Math.random() - 0.5) * shake;
                clouds.forEach(c => c.material.opacity = c.userData.o * (1 - sm(0.55, 0.9, e)));
                // RGB qui tourne
                fans.forEach((b, k) => b.rotation.z = t * (9 + k));
                caseLight.intensity = 0.9;
                rigLight.intensity = 0.7;
                screenGlow.intensity = S.power * 1.4;
                dust.rotation.y = t * 0.02;
                dust.position.y = Math.sin(t * 0.4) * 0.4;
            }
            setPlanet({});
            return { scene: pScene, camera: pCam, screen: pScreen, SW: PSW, SH: PSH, P, pose, setPlanet };
        }
        function setStage(name, info) {
            if (name === 'planet') {
                if (!planet) { planet = buildPlanetStage(); resize(); }
                planet.setPlanet(info || {});
            }
            stage = name;
        }

        resize();
        // préparation pendant l'écran de chargement : ordinateur, surface des planètes et les deux astres
        // possibles du ciel, compilés d'avance (sinon la première ouverture se figerait une seconde)
        async function prewarm() {
            resize();
            await precompileScene(renderer, scene, camera);
            if (!planet) { planet = buildPlanetStage(); resize(); }
            for (const info of [{ type: 'rock', id: 'prewarm-a' }, { type: 'gas', id: 'prewarm-b' }]) {
                planet.setPlanet(info);
                await precompileScene(renderer, planet.scene, planet.camera);
            }
        }

        return { S, resize, render, start, stop, setProject, hit, placeFrame, setStage, prewarm, get P() { return planet && planet.P; } };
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
        endVisit();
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

    function prepare(p, stageName, info) {
        if (!ui) buildUI();
        if (!three) {
            try { three = buildThree(); } catch (err) { console.warn(err); return false; }
        }
        // une visite de planète encore ouverte (ex. Échap capté par la démo) : on la termine proprement
        if (stageName !== 'planet' && ui.root.classList.contains('is-planet')) { endVisit(); gsap.set(ui.flash, { opacity: 0 }); }
        try { three.setStage(stageName, info); } catch (err) { console.warn(err); return false; }
        current = p;
        isOpen = true;
        fill(p);
        three.setProject(p);
        three.resize();
        if (opening) opening.kill();
        return true;
    }
    function launchDemo(p) {
        // projet jouable : la démo prend place dans l'écran
        if (!p.preview || current !== p || !isOpen) return;
        three.placeFrame();
        ui.frame.classList.add('is-on');
        ui.loading.style.opacity = 1;
        ui.iframe.src = p.preview;
    }

    function open(p) {
        if (!prepare(p, 'laptop')) return classicOpen(p);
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
            .call(() => launchDemo(p), null, 2.15);
        setTimeout(() => ui.close.focus({ preventScroll: true }), 50);
    }

    // ---------- VISITE D'UNE PLANÈTE ----------
    // La fusée du système solaire vient de plonger dans la planète : éclair à ses couleurs, rentrée
    // atmosphérique à travers les nuages, puis on se pose ; un monolithe-écran sort du sol avec la démo.
    function visit(p, info, cb) {
        if (isOpen) { if (cb && cb.onClosed) cb.onClosed(); return; }
        if (!prepare(p, 'planet', Object.assign({ id: p.id }, info))) { if (cb && cb.onClosed) cb.onClosed(); return classicOpen(p); }
        visitCb = cb || null;
        const S = three.S, P = three.P;
        Object.assign(S, { power: 0 });
        Object.assign(P, { dive: 0, land: 0, touch: 0, rise: 0, cam: 0 });
        const glow = '#' + new THREE.Color(info.glow || 0xffffff).getHexString();
        ui.flash.style.background = `radial-gradient(circle at 50% 50%, #ffffff 0%, ${glow} 45%, ${glow}00 100%), ${glow}`;
        ui.heat.style.background = `radial-gradient(ellipse 65% 60% at 50% 50%, transparent 35%, ${glow}55 70%, #ff8a3acc 100%)`;
        ui.root.hidden = false;
        ui.root.classList.add('is-planet');
        ui.frame.classList.remove('is-on');
        ui.iframe.style.opacity = 0; ui.loading.style.opacity = 0;
        ui.iframe.removeAttribute('src');
        document.body.classList.add('modal-active');
        if (window.__lenis) window.__lenis.stop();
        toggleDetails(false);
        three.start();
        gsap.set(ui.canvas, { opacity: 0 });
        gsap.set([ui.bubble, ui.close], { opacity: 0 });
        opening = gsap.timeline();
        opening
            .fromTo(ui.flash, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.in' }, 0)
            .set([ui.canvas, ui.backdrop], { opacity: 1 }, 0.22)
            .call(() => { if (visitCb && visitCb.onCovered) visitCb.onCovered(); }, null, 0.24)
            .to(ui.flash, { opacity: 0, duration: 0.9, ease: 'power2.out' }, 0.3)
            .to(P, { dive: 1, duration: 2.5, ease: 'power2.inOut' }, 0.25)
            .to(P, { land: 1, duration: 2.6, ease: 'power3.out' }, 0.35)
            .fromTo(ui.heat, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0.35)
            .to(ui.heat, { opacity: 0, duration: 0.9, ease: 'power2.in' }, 1.05)
            .to(ui.close, { opacity: 1, duration: 0.5 }, 1.2)
            .to(P, { touch: 1, duration: 1.1, ease: 'power2.out' }, 2.8)
            .to(P, { cam: 1, duration: 1.5, ease: 'power3.inOut' }, 3.15)
            .to(S, { power: 1, duration: 0.8, ease: 'power2.out' }, 3.95)
            .fromTo(ui.bubble, { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.8)' }, 4.1)
            .call(() => launchDemo(p), null, 4.5);
        setTimeout(() => ui.close.focus({ preventScroll: true }), 50);
    }
    function endVisit() {
        ui.root.classList.remove('is-planet');
        const cb = visitCb; visitCb = null;
        if (cb && cb.onClosed) cb.onClosed();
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
        if (visitCb || ui.root.classList.contains('is-planet')) {
            // on redécolle : l'écran s'éteint, la caméra remonte dans le ciel, éclair, retour dans l'espace
            const P = three.P;
            opening = gsap.timeline({
                onComplete: () => {
                    ui.root.hidden = true;
                    three.stop();
                    gsap.set(ui.flash, { opacity: 0 });
                    document.body.classList.remove('modal-active');
                    if (window.__lenis) window.__lenis.start();
                },
            });
            opening
                .to([ui.bubble, ui.close], { opacity: 0, duration: 0.3 }, 0)
                .to(S, { power: 0, duration: 0.35, ease: 'power2.in' }, 0)
                .to(P, { cam: 0, duration: 0.9, ease: 'power3.inOut' }, 0.15)
                .set(P, { touch: 0 }, 0.6)
                .to(P, { land: 0, duration: 1.5, ease: 'power2.in' }, 0.6)
                .to(P, { dive: 0, duration: 1.2, ease: 'power2.in' }, 0.75)
                .to(ui.flash, { opacity: 1, duration: 0.3, ease: 'power2.in' }, 1.6)
                .call(endVisit, null, 1.92)
                .set([ui.canvas, ui.backdrop], { opacity: 0 }, 1.92)
                .to(ui.flash, { opacity: 0, duration: 0.6, ease: 'power2.out' }, 1.95);
            return;
        }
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

    // Pendant l'écran de chargement : tout ce qu'il faut pour ouvrir un projet ou visiter une planète est préparé
    // (seulement sur grand écran : en dessous de 900 px, c'est la fiche classique qui s'ouvre)
    window.addEventListener('DOMContentLoaded', () => {
        if (!window.SiteLoader || SiteLoader.finished || window.innerWidth < 900) return;
        SiteLoader.track(new Promise(resolve => {
            try {
                if (!ui) buildUI();
                if (!three) three = buildThree();
                three.prewarm().then(resolve, err => { console.warn(err); resolve(); });
            } catch (err) { console.warn(err); resolve(); }
        }), 3);
    });

    // Toutes les ouvertures de projet (grille, système solaire…) passent par ici
    window.ProjectViewer = {
        canVisit: () => !(typeof SiteMode !== 'undefined' && SiteMode.isPro()) && window.innerWidth >= 900,
        visit,
    };
    openProjectModal = function (p) {
        const pro = typeof SiteMode !== 'undefined' && SiteMode.isPro();
        if (pro || window.innerWidth < 900) return classicOpen(p);
        open(p);
    };
})();
