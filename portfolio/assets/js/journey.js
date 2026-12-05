// ====================================================
// VOYAGE DANS L'ESPACE PILOTÉ PAR LE DÉFILEMENT
// La caméra du fond avance quand on fait défiler la page (JOURNEY_K unités 3D par pixel) :
// - un tunnel d'étoiles qui se renouvelle sans fin devant elle,
// - des traînées de vitesse qui s'allongent quand on défile vite,
// - une planète par section, placée le long du trajet : elle passe à côté pendant qu'on lit la section,
//   et une étoile brillante au bout du voyage (contact).
// Utilisé par space-background.js. Masqué en mode « pro » (noir et or).
// ====================================================
const JOURNEY_K = 0.9;

function createJourney(scene, { pr = 1, lite = 1 } = {}) {
    const group = new THREE.Group();
    scene.add(group);
    const L = 1400; // profondeur du tunnel d'étoiles (elles reviennent devant une fois dépassées)

    // ---------- tunnel d'étoiles ----------
    const N = Math.round(2400 * lite);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
    const palette = [0xffffff, 0xcfe0ff, 0xa9c4ff, 0xfff1c9, 0xffd9a0, 0xe7d6ff].map(c => new THREE.Color(c));
    for (let i = 0; i < N; i++) {
        let x, y;
        do { x = (Math.random() - 0.5) * 1040; y = (Math.random() - 0.5) * 640; } while (Math.abs(x) < 22 && Math.abs(y) < 14); // rien sur la trajectoire
        pos.set([x, y, Math.random() * L], i * 3);
        const c = palette[(Math.random() * palette.length) | 0];
        col.set([c.r, c.g, c.b], i * 3);
        size[i] = Math.random() < 0.05 ? 2.6 + Math.random() * 1.6 : 0.7 + Math.random() * 1.5;
        phase[i] = Math.random() * 6.283;
    }
    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tunnelGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    tunnelGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    tunnelGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const wrapGLSL = `
        uniform float uCamZ, uL;
        float wrapZ(float z) { return uCamZ + 40.0 - mod(uCamZ + 40.0 - z, uL); }
        float depthFade(float z) { float d = uCamZ - z; return smoothstep(uL, uL * 0.7, d + 40.0) * smoothstep(-30.0, 25.0, d); }`;
    const tunnelMat = new THREE.ShaderMaterial({
        uniforms: { uCamZ: { value: 0 }, uL: { value: L }, uPR: { value: pr }, uTime: { value: 0 }, uFade: { value: 1 } },
        vertexShader: `
            attribute vec3 aColor; attribute float aSize; attribute float aPhase;
            uniform float uPR, uTime; varying vec3 vColor; varying float vAlpha;
            ${wrapGLSL}
            void main() {
                vec3 p = vec3(position.xy, wrapZ(position.z));
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                gl_PointSize = aSize * uPR * (300.0 / -mv.z);
                gl_Position = projectionMatrix * mv;
                vColor = aColor;
                vAlpha = (0.55 + 0.45 * sin(uTime * (0.6 + fract(aPhase) * 1.8) + aPhase)) * depthFade(p.z);
            }`,
        fragmentShader: `
            uniform float uFade; varying vec3 vColor; varying float vAlpha;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float core = smoothstep(0.5, 0.0, d);
                gl_FragColor = vec4(vColor, (core * 0.35 + pow(core, 3.0)) * vAlpha * uFade);
            }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const tunnel = new THREE.Points(tunnelGeo, tunnelMat);
    tunnel.frustumCulled = false;
    group.add(tunnel);

    // ---------- traînées de vitesse (s'allongent avec la vitesse de défilement) ----------
    const S = Math.round(260 * lite);
    const spos = new Float32Array(S * 6), send = new Float32Array(S * 2);
    for (let i = 0; i < S; i++) {
        let x, y;
        do { x = (Math.random() - 0.5) * 700; y = (Math.random() - 0.5) * 440; } while (Math.abs(x) < 30 && Math.abs(y) < 20);
        const z = Math.random() * L;
        spos.set([x, y, z, x, y, z], i * 6);
        send[i * 2] = 0; send[i * 2 + 1] = 1;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
    streakGeo.setAttribute('aEnd', new THREE.BufferAttribute(send, 1));
    const streakMat = new THREE.ShaderMaterial({
        uniforms: { uCamZ: { value: 0 }, uL: { value: L }, uWarp: { value: 0 }, uFade: { value: 1 } },
        vertexShader: `
            attribute float aEnd; uniform float uWarp; varying float vA;
            ${wrapGLSL}
            void main() {
                float z = wrapZ(position.z);
                vec3 p = vec3(position.xy, z + aEnd * uWarp * 90.0);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
                vA = depthFade(z) * (1.0 - aEnd * 0.9);
            }`,
        fragmentShader: `
            uniform float uWarp, uFade; varying float vA;
            void main() { gl_FragColor = vec4(0.75, 0.85, 1.0, vA * smoothstep(0.02, 0.5, uWarp) * 0.55 * uFade); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const streaks = new THREE.LineSegments(streakGeo, streakMat);
    streaks.frustumCulled = false;
    group.add(streaks);

    // ---------- planètes ----------
    const SUN_DIR = new THREE.Vector3(-0.6, 0.35, 0.72).normalize();
    // planètes réalistes (planet-shaders.js) éclairées par une lumière lointaine
    function planet({ r, type, color, glow, seed, clouds = false }) {
        const g = new THREE.Group();
        const look = { type, color, glow, seed, radius: r, light: SUN_DIR, point: false };
        const mat = makePlanetMaterial(Object.assign({ ambient: 0.02, exposure: 1.1 }, look));
        const seg = COARSE_POINTER ? 64 : 96;
        g.add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat));
        const mats = [mat];
        if (clouds) {
            const cm = makeCloudMaterial({ seed, light: SUN_DIR, point: false });
            const cl = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, seg, seg / 2), cm);
            g.add(cl); g.userData.clouds = cl;
            mats.push(cm);
        }
        const halo = makeAtmosphereShell(look);
        g.add(halo);
        mats.push(halo.material);
        g.userData.mats = mats;
        return g;
    }
    function rings(r, color, seed) {
        const inner = r * 1.4, outer = r * 2.4;
        const mat = makeRingMaterial({ inner, outer, color, seed, radius: r, light: SUN_DIR, point: false });
        const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 200, 1), mat);
        m.userData.mats = [mat];
        return m;
    }
    function glowSprite(color, scale, opacity) {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
        const col = new THREE.Color(color);
        const rgb = `${(col.r * 255) | 0},${(col.g * 255) | 0},${(col.b * 255) | 0}`;
        gr.addColorStop(0, `rgba(255,255,255,1)`); gr.addColorStop(0.08, `rgba(${rgb},0.9)`); gr.addColorStop(0.35, `rgba(${rgb},0.25)`); gr.addColorStop(1, `rgba(${rgb},0)`);
        x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
        sp.scale.set(scale, scale, 1);
        sp.userData.mats = [sp.material]; sp.userData.baseOpacity = opacity;
        return sp;
    }
    // galaxie spirale vue de biais : bulbe jaune pâle, bras bleutés, poussière sombre, régions rosées
    function galaxy() {
        const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
        const x = c.getContext('2d');
        x.translate(S / 2, S / 2);
        x.scale(1, 0.5); // inclinaison
        x.globalCompositeOperation = 'lighter';
        const arm = (t, k) => k * Math.PI + t * 4.6; // deux bras logarithmiques
        // halo diffus
        const halo = x.createRadialGradient(0, 0, 0, 0, 0, 470);
        halo.addColorStop(0, 'rgba(255,236,205,0.25)'); halo.addColorStop(0.35, 'rgba(170,185,215,0.07)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = halo; x.fillRect(-512, -1024, 1024, 2048);
        // étoiles des bras
        for (let i = 0; i < 26000; i++) {
            const k = i & 1, t = Math.pow(Math.random(), 0.8), spread = (Math.random() - 0.5) * (0.35 + t * 0.5) * (Math.random() < 0.7 ? 0.5 : 1.4);
            const a = arm(t, k) + spread, d = 40 + t * 430;
            const px = Math.cos(a) * d, py = Math.sin(a) * d;
            const young = Math.random() < 0.6 * t;
            x.fillStyle = young ? `rgba(175,195,255,${0.05 + Math.random() * 0.08})` : `rgba(255,232,200,${0.03 + Math.random() * 0.06})`;
            const r = Math.random() < 0.02 ? 2.2 : 1.1;
            x.fillRect(px, py, r, r);
        }
        // régions de formation d'étoiles (rosées) le long des bras
        for (let i = 0; i < 140; i++) {
            const k = i & 1, t = 0.25 + Math.random() * 0.7, a = arm(t, k) + (Math.random() - 0.5) * 0.15, d = 40 + t * 430;
            const px = Math.cos(a) * d, py = Math.sin(a) * d, r = 3 + Math.random() * 6;
            const g = x.createRadialGradient(px, py, 0, px, py, r);
            g.addColorStop(0, 'rgba(255,150,180,0.35)'); g.addColorStop(1, 'rgba(255,150,180,0)');
            x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
        }
        // bulbe
        const core = x.createRadialGradient(0, 0, 0, 0, 0, 150);
        core.addColorStop(0, 'rgba(255,250,235,1)'); core.addColorStop(0.15, 'rgba(255,232,190,0.75)'); core.addColorStop(0.5, 'rgba(240,200,150,0.18)'); core.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = core; x.fillRect(-160, -160, 320, 320);
        // bandes de poussière qui suivent le bord intérieur des bras
        x.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9000; i++) {
            const k = i & 1, t = Math.pow(Math.random(), 0.9), a = arm(t, k) - 0.22 + (Math.random() - 0.5) * 0.12, d = 50 + t * 420;
            x.fillStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.08})`;
            x.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2.5, 2.5);
        }
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
        sp.scale.set(460, 460, 1);
        sp.material.rotation = -0.35;
        sp.userData.mats = [sp.material]; sp.userData.baseOpacity = 0.85;
        return sp;
    }

    // une étape par section : objet, côté, hauteur
    const stops = [
        { id: 'about', side: -1, y: 40, make: () => planet({ r: 62, type: 'earth', seed: 'about', clouds: true }) },
        { id: 'experience', side: 1, y: -10, make: () => {
            const g = planet({ r: 70, type: 'gas', color: 0xc9a46a, glow: 0xffd9a0, seed: 'experience' });
            const ring = rings(70, 0xd8c6a2, 'experience'); ring.rotation.x = -1.2; ring.rotation.y = 0.35; g.add(ring); g.userData.mats.push(...ring.userData.mats);
            return g; } },
        { id: 'skills', side: -1, y: -40, make: () => planet({ r: 48, type: 'rock', color: 0xb5512f, glow: 0xff9a6a, seed: 'skills' }) },
        { id: 'projects', side: 1, y: 60, make: () => { const g = new THREE.Group(); const gx = galaxy(); g.add(gx); g.userData.mats = gx.userData.mats; g.userData.sprites = [gx]; return g; } },
        { id: 'contact', side: 0, y: 10, make: () => {
            const g = new THREE.Group(); const a = glowSprite(0xffd27a, 520, 0.9), b = glowSprite(0xffffff, 120, 1);
            g.add(a, b); g.userData.mats = [a.material, b.material]; g.userData.sprites = [a, b]; return g; } },
    ];
    stops.forEach(s => { s.obj = s.make(); group.add(s.obj); s.spin = 0.02 + Math.random() * 0.03; });

    // place chaque étape le long du trajet, d'après la position réelle de sa section dans la page
    function layout() {
        const vh = window.innerHeight, wide = window.innerWidth > 900;
        stops.forEach(s => {
            const el = document.getElementById(s.id);
            if (!el) { s.obj.visible = false; return; }
            const r = el.getBoundingClientRect(), top = r.top + window.scrollY;
            // l'objet est à côté de la caméra quand le milieu de la section passe au milieu de l'écran
            const center = top + r.height * 0.5 - vh * 0.5;
            const z = -center * JOURNEY_K - (s.side === 0 ? 900 : 230);
            const x = s.side * (wide ? 230 : 120);
            s.obj.position.set(x, s.y, z);
        });
    }
    layout();

    function update(t, camZ, warp, fade) {
        tunnelMat.uniforms.uCamZ.value = camZ; tunnelMat.uniforms.uTime.value = t; tunnelMat.uniforms.uFade.value = fade;
        streakMat.uniforms.uCamZ.value = camZ; streakMat.uniforms.uWarp.value = warp; streakMat.uniforms.uFade.value = fade;
        group.visible = fade > 0.01;
        stops.forEach(s => {
            const o = s.obj;
            // apparaît quand sa section approche (pas derrière le texte de l'accueil), disparaît après l'avoir
            // dépassée ; le soleil du contact, plus loin, apparaît plus tôt
            const ahead = camZ - o.position.z;
            const far = s.side === 0 ? 1500 : 820;
            const vis = smoothstepJS(far, far - 260, ahead) * smoothstepJS(-260, -80, ahead) * fade;
            o.visible = vis > 0.005;
            if (!o.visible) return;
            o.rotation.y = t * s.spin;
            if (o.userData.clouds) o.userData.clouds.rotation.y = t * 0.012; // les nuages glissent sur la surface
            o.userData.mats.forEach(m => {
                if (m.uniforms) { if (m.uniforms.uFade) m.uniforms.uFade.value = vis; if (m.uniforms.uTime) m.uniforms.uTime.value = t; }
                else m.opacity = (o.userData.sprites ? o.userData.sprites[0].userData.baseOpacity : 1) * vis;
            });
            if (o.userData.sprites) o.userData.sprites.forEach(sp => { sp.material.opacity = sp.userData.baseOpacity * vis; });
        });
    }
    return { group, update, layout };
}

function smoothstepJS(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
