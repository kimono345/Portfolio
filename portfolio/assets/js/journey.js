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
    const noiseGLSL = `
        float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }`;
    function planet({ r, c1, c2, c3, bands = 6, turb = 2.0, atmo = 0x88aaff, atmoK = 1, ocean = false }) {
        const g = new THREE.Group();
        const mat = new THREE.ShaderMaterial({
            uniforms: { uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uC3: { value: new THREE.Color(c3) },
                uSun: { value: SUN_DIR }, uAtmo: { value: new THREE.Color(atmo) }, uFade: { value: 1 }, uTime: { value: 0 },
                uBands: { value: bands }, uTurb: { value: turb }, uOcean: { value: ocean ? 1 : 0 } },
            vertexShader: `
                varying vec3 vP; varying vec3 vN; varying vec3 vV;
                void main() {
                    vP = position;
                    vN = normalize(mat3(modelMatrix) * normal);
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vV = normalize(cameraPosition - wp.xyz);
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }`,
            fragmentShader: `
                uniform vec3 uC1, uC2, uC3, uSun, uAtmo; uniform float uFade, uTime, uBands, uTurb, uOcean;
                varying vec3 vP; varying vec3 vN; varying vec3 vV;
                ${noiseGLSL}
                void main() {
                    vec3 p = normalize(vP);
                    float n = fbm3(p * 3.0 + vec3(0.0, 0.0, uTime * 0.02));
                    vec3 col;
                    if (uOcean > 0.5) {
                        // planète océan : continents, océans, nuages
                        float land = smoothstep(0.52, 0.56, fbm3(p * 2.2 + 4.0));
                        col = mix(uC1, uC2, land);
                        float cloud = smoothstep(0.55, 0.75, fbm3(p * 3.5 + vec3(uTime * 0.01, 0.0, 0.0)));
                        col = mix(col, vec3(0.95), cloud * 0.85);
                    } else {
                        float b = sin(p.y * uBands * 3.14159 + n * uTurb * 3.0);
                        col = mix(uC1, uC2, smoothstep(-1.0, 1.0, b));
                        col = mix(col, uC3, smoothstep(0.55, 0.8, n));
                    }
                    vec3 N = normalize(vN);
                    float ndl = dot(N, uSun);
                    float light = smoothstep(-0.15, 0.6, ndl);
                    col *= 0.05 + 0.95 * light;
                    float fres = pow(1.0 - max(dot(N, vV), 0.0), 2.5);
                    col += uAtmo * fres * (0.25 + 0.9 * smoothstep(-0.3, 0.5, ndl));
                    gl_FragColor = vec4(col, uFade);
                }`,
            transparent: true
        });
        const seg = COARSE_POINTER ? 48 : 72;
        g.add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat));
        // halo d'atmosphère
        const halo = new THREE.Mesh(new THREE.SphereGeometry(r * 1.18, 48, 24), new THREE.ShaderMaterial({
            uniforms: { uAtmo: mat.uniforms.uAtmo, uSun: mat.uniforms.uSun, uFade: mat.uniforms.uFade, uK: { value: atmoK } },
            // halo classique : faces arrière, intensité forte contre la planète, nulle au bord extérieur
            vertexShader: `varying vec3 vNV; varying vec3 vNW;
                void main() { vNV = normalize(normalMatrix * normal); vNW = normalize(mat3(modelMatrix) * normal);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform vec3 uAtmo, uSun; uniform float uFade, uK; varying vec3 vNV; varying vec3 vNW;
                void main() { float f = pow(max(0.0, 0.62 - dot(normalize(vNV), vec3(0.0, 0.0, 1.0))), 3.0);
                    float lit = 0.3 + 0.7 * smoothstep(-0.5, 0.5, dot(normalize(vNW), uSun));
                    gl_FragColor = vec4(uAtmo, min(1.0, f) * 0.8 * uK * lit * uFade); }`,
            side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        }));
        g.add(halo);
        g.userData.mats = [mat, halo.material];
        return g;
    }
    function rings(r, color) {
        const geo = new THREE.RingGeometry(r * 1.45, r * 2.4, 160, 1);
        const mat = new THREE.ShaderMaterial({
            uniforms: { uC: { value: new THREE.Color(color) }, uR0: { value: r * 1.45 }, uR1: { value: r * 2.4 }, uFade: { value: 1 } },
            vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform vec3 uC; uniform float uR0, uR1, uFade; varying vec3 vP;
                void main() { float t = (length(vP.xy) - uR0) / (uR1 - uR0);
                    float bands = 0.55 + 0.45 * sin(t * 60.0) * sin(t * 13.0 + 1.3);
                    float a = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.85, t) * bands * (t > 0.42 && t < 0.47 ? 0.15 : 1.0);
                    gl_FragColor = vec4(uC * (0.7 + 0.5 * t), a * 0.75 * uFade); }`,
            side: THREE.DoubleSide, transparent: true, depthWrite: false
        });
        const m = new THREE.Mesh(geo, mat);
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
    function galaxy() {
        const c = document.createElement('canvas'); c.width = c.height = 512;
        const x = c.getContext('2d');
        x.translate(256, 256);
        for (let i = 0; i < 9000; i++) {
            const arm = i % 3, t = Math.random() ** 0.7, a = arm * 2.094 + t * 5.2 + (Math.random() - 0.5) * 0.5 * (1 - t * 0.5), d = t * 235;
            const px = Math.cos(a) * d + (Math.random() - 0.5) * 14, py = Math.sin(a) * d * 0.55 + (Math.random() - 0.5) * 10;
            const hue = 250 + t * 60 + Math.random() * 30, l = 60 + (1 - t) * 30;
            x.fillStyle = `hsla(${hue},80%,${l}%,${0.35 * (1 - t * 0.6)})`;
            x.fillRect(px, py, 1.6, 1.6);
        }
        const core = x.createRadialGradient(0, 0, 0, 0, 0, 70); core.addColorStop(0, 'rgba(255,240,220,0.95)'); core.addColorStop(1, 'rgba(255,200,160,0)');
        x.fillStyle = core; x.fillRect(-80, -80, 160, 160);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
        sp.scale.set(420, 420, 1);
        sp.userData.mats = [sp.material]; sp.userData.baseOpacity = 0.9;
        return sp;
    }

    // une étape par section : objet, côté, hauteur
    const stops = [
        { id: 'about', side: -1, y: 40, make: () => planet({ r: 62, c1: 0x0b3a6e, c2: 0x3d7a3a, c3: 0x000000, atmo: 0x6fb6ff, ocean: true }) },
        { id: 'experience', side: 1, y: -10, make: () => {
            const g = planet({ r: 70, c1: 0xc9a46a, c2: 0x8a5a32, c3: 0xf2dfb6, bands: 7, turb: 1.4, atmo: 0xffd9a0, atmoK: 0.6 });
            const ring = rings(70, 0xe8d3a8); ring.rotation.x = -1.2; ring.rotation.y = 0.35; g.add(ring); g.userData.mats.push(...ring.userData.mats);
            return g; } },
        { id: 'skills', side: -1, y: -40, make: () => planet({ r: 48, c1: 0x7a2416, c2: 0xc0583a, c3: 0xf0b08a, bands: 3, turb: 3.2, atmo: 0xff8a5a, atmoK: 0.8 }) },
        { id: 'projects', side: 1, y: 60, make: () => { const g = new THREE.Group(); const gx = galaxy(); g.add(gx); g.userData.mats = gx.userData.mats; g.userData.sprites = [gx]; return g; } },
        { id: 'contact', side: 0, y: 10, make: () => {
            const g = new THREE.Group(); const a = glowSprite(0xffd27a, 520, 0.9), b = glowSprite(0xffffff, 120, 1);
            g.add(a, b); g.userData.mats = [a.material, b.material]; g.userData.sprites = [a, b]; return g; } },
    ];
    stops.forEach(s => { s.obj = s.make(); group.add(s.obj); s.spin = 0.02 + Math.random() * 0.03; });

    // rayon « de visite » de chaque étape (la galaxie, plate, se regarde de plus loin ; pas d'orbite au soleil)
    const R = { about: 62, experience: 70, skills: 48, projects: 120 };
    stops.forEach(s => { s.r = R[s.id] || 0; });
    let aspect = 1, offA = 0.4, distK = 1;

    // place chaque étape le long du trajet, d'après la position réelle de sa section dans la page
    function layout() {
        const vh = window.innerHeight;
        aspect = window.innerWidth / vh;
        // angle où la planète se tient à l'écran : vers le bord, pour laisser le texte lisible
        offA = Math.atan(Math.tan(30 * Math.PI / 180) * aspect * (aspect < 1 ? 0.85 : 0.62));
        distK = aspect < 1 ? 1.5 : 1;
        stops.forEach(s => {
            const el = document.getElementById(s.id);
            if (!el) { s.obj.visible = false; s.h = 0; return; }
            const r = el.getBoundingClientRect(), top = r.top + window.scrollY;
            s.top = top; s.h = r.height;
            // l'objet est à côté de la caméra quand le milieu de la section passe au milieu de l'écran
            const center = top + r.height * 0.5 - vh * 0.5;
            const z = -center * JOURNEY_K - (s.side === 0 ? 900 : 230);
            // décalé pour qu'au milieu de l'orbite la caméra soit sur l'axe du trajet
            const x = s.side === 0 ? 0 : s.side * Math.sin(offA) * s.r * 3.4 * distK;
            s.obj.position.set(x, s.y, z);
        });
    }
    layout();

    // Pose de la caméra pour un défilement donné : le trajet droit, et pendant la lecture d'une section une
    // orbite autour de sa planète (elle grossit, reste sur le côté de l'écran, le ciel tourne derrière).
    const straight = sc => {
        const z = -sc * JOURNEY_K;
        return { x: Math.sin(z * 0.0013) * 18, y: Math.cos(z * 0.0009) * 10 - 10, z, yaw: 0 };
    };
    function pose(sc, amount) {
        const out = straight(sc);
        if (amount <= 0.001) return out;
        const vh = window.innerHeight;
        let dx = 0, dy = 0, dz = 0, dyaw = 0;
        stops.forEach(s => {
            if (!s.r || !s.h) return;
            // q : -1 quand le haut de la section passe au milieu de l'écran, +1 quand c'est le bas
            const q = ((sc + vh * 0.5 - s.top) / s.h) * 2 - 1;
            const w = (1 - smoothstepJS(0.45, 0.95, Math.abs(q))) * amount;
            if (w <= 0.001) return;
            const yaw = q * 0.6, a = -s.side * offA, dist = s.r * (3.4 + 2.2 * q * q) * distK;
            const C = s.obj.position;
            const ox = C.x + dist * Math.sin(yaw + a), oz = C.z + dist * Math.cos(yaw + a), oy = C.y - s.r * 0.12;
            dx += (ox - out.x) * w; dy += (oy - out.y) * w; dz += (oz - out.z) * w; dyaw += yaw * w;
        });
        out.x += dx; out.y += dy; out.z += dz; out.yaw = dyaw;
        return out;
    }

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
            o.userData.mats.forEach(m => {
                if (m.uniforms) { if (m.uniforms.uFade) m.uniforms.uFade.value = vis; if (m.uniforms.uTime) m.uniforms.uTime.value = t; }
                else m.opacity = (o.userData.sprites ? o.userData.sprites[0].userData.baseOpacity : 1) * vis;
            });
            if (o.userData.sprites) o.userData.sprites.forEach(sp => { sp.material.opacity = sp.userData.baseOpacity * vis; });
        });
    }
    return { group, update, layout, pose };
}

function smoothstepJS(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
