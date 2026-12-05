// Outils 3D partagés (fond spatial + système solaire)
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Écran tactile (téléphone, tablette) : 3D allégée et contrôles adaptés
const COARSE_POINTER = window.matchMedia('(pointer: coarse)').matches;

// Étoiles rondes, scintillantes, couleurs variées
function createStarField(count, radius, opts = {}) {
    const { minR = radius * 0.3, sizeMin = 0.6, sizeMax = 2.4, pixelRatio = 1 } = opts;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const palette = [
        new THREE.Color(0xffffff), new THREE.Color(0xcfe0ff), new THREE.Color(0xa9c4ff),
        new THREE.Color(0xfff1c9), new THREE.Color(0xffd9a0), new THREE.Color(0xe7d6ff)
    ];
    for (let i = 0; i < count; i++) {
        const u = Math.random(), v = Math.random();
        const theta = 2 * Math.PI * u, phi = Math.acos(2 * v - 1);
        const r = minR + Math.random() * (radius - minR);
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.75;
        pos[i * 3 + 2] = r * Math.cos(phi);
        const c = palette[(Math.random() * palette.length) | 0];
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        const big = Math.random() < 0.04;
        size[i] = big ? sizeMax * (1.4 + Math.random()) : sizeMin + Math.random() * (sizeMax - sizeMin);
        phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
        // uGold : 0 = couleurs naturelles (mode espace), 1 = nuances d'or (mode pro)
        // uFade : opacité globale (0 = étoiles masquées)
        uniforms: { uTime: { value: 0 }, uPR: { value: pixelRatio }, uGold: { value: 0 }, uFade: { value: 1 } },
        vertexShader: `
            attribute vec3 aColor; attribute float aSize; attribute float aPhase;
            uniform float uTime; uniform float uPR; uniform float uGold;
            varying vec3 vColor; varying float vAlpha;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = aSize * uPR * (300.0 / -mv.z);
                gl_Position = projectionMatrix * mv;
                vec3 gold = mix(vec3(0.80, 0.58, 0.20), vec3(1.0, 0.91, 0.64), fract(aPhase * 3.7));
                vColor = mix(aColor, gold, uGold);
                vAlpha = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aPhase) * 1.8) + aPhase);
            }`,
        fragmentShader: `
            uniform float uFade;
            varying vec3 vColor; varying float vAlpha;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float core = smoothstep(0.5, 0.0, d);
                float glow = pow(core, 3.0);
                gl_FragColor = vec4(vColor, (core * 0.35 + glow) * vAlpha * uFade);
            }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    return new THREE.Points(geo, mat);
}

// Texture de nuage pour les nébuleuses
function makeNebulaTexture(hex) {
    const s = 256, c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const col = new THREE.Color(hex);
    const rgb = `${(col.r * 255) | 0},${(col.g * 255) | 0},${(col.b * 255) | 0}`;
    for (let i = 0; i < 26; i++) {
        const x = s / 2 + (Math.random() - 0.5) * s * 0.55;
        const y = s / 2 + (Math.random() - 0.5) * s * 0.55;
        const r = s * (0.12 + Math.random() * 0.3);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${0.08 + Math.random() * 0.1})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
    }
    // masque radial pour éviter les bords
    ctx.globalCompositeOperation = 'destination-in';
    const m = ctx.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s / 2);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = m; ctx.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
}

function makeGlowTexture(inner, outer) {
    const s = 256, c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.25, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
}

// Petite fusée (nez vers +Y, environ 1 unité de haut, base à y = 0).
// Renvoie { group, flame } : la flamme est un cône additif à animer (échelle / opacité).
function makeRocket() {
    const group = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xeef0f6, metalness: 0.35, roughness: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.3, emissive: 0x2a1d04 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1e2a, metalness: 0.6, roughness: 0.4 });
    // fuselage (profil tourné) : jupe, corps, ogive
    const prof = [[0, 0], [0.13, 0], [0.16, 0.06], [0.17, 0.2], [0.17, 0.55], [0.15, 0.72], [0.1, 0.86], [0.04, 0.96], [0, 1]]
        .map(([x, y]) => new THREE.Vector2(x, y));
    group.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28), white));
    // bague dorée et hublot
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.05, 28, 1, true), gold);
    band.position.y = 0.5; group.add(band);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x3a7bd5, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.1 }));
    win.position.set(0, 0.66, 0.158); win.rotation.x = -0.12; group.add(win);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 8, 24), gold);
    rim.position.copy(win.position); rim.rotation.x = -0.12; group.add(rim);
    // ailerons
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0); finShape.lineTo(0.17, -0.06); finShape.lineTo(0.15, 0.12); finShape.lineTo(0, 0.3);
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.025, bevelEnabled: false });
    finGeo.translate(0.14, 0.06, -0.0125);
    for (let i = 0; i < 3; i++) {
        const fin = new THREE.Mesh(finGeo, i === 0 ? gold : dark);
        fin.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
        group.add(fin);
    }
    // tuyère
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.08, 20, 1, true), dark);
    nozzle.position.y = -0.03; group.add(nozzle);
    // flamme : deux cônes additifs (cœur clair, enveloppe dorée)
    const flame = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    outer.rotation.x = inner.rotation.x = Math.PI; // pointe vers le bas
    outer.position.y = -0.3; inner.position.y = -0.19;
    flame.add(outer, inner);
    flame.position.y = -0.06;
    group.add(flame);
    return { group, flame };
}

// Compile à l'avance tous les shaders d'une scène (y compris les objets encore masqués), puis attend la fin de la
// compilation. Avec l'extension KHR_parallel_shader_compile (Chrome, Edge…), le navigateur compile sur d'autres
// fils : la page ne se fige pas et l'écran de chargement reste fluide. Sans elle, la compilation se fait d'un bloc,
// derrière l'écran de chargement. À la fin, une image est rendue hors écran pour envoyer aussi les textures au GPU.
function precompileScene(renderer, scene, camera) {
    const hidden = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    const gl = renderer.getContext();
    const ext = gl.getExtension('KHR_parallel_shader_compile');
    const check = renderer.debug.checkShaderErrors;
    const before = new Set(renderer.info.programs);
    // la vérification des erreurs interroge le pilote tout de suite, ce qui bloquerait : on la reporte
    if (ext) renderer.debug.checkShaderErrors = false;
    try { renderer.compile(scene, camera); } finally { renderer.debug.checkShaderErrors = check; }
    const programs = renderer.info.programs.filter(p => !before.has(p)).map(p => p.program);
    const restore = () => hidden.forEach(o => { o.visible = false; });
    return new Promise(resolve => {
        const ready = () => !ext || programs.every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));
        const finish = () => {
            // première image (invisible : l'écran de chargement la recouvre) : textures et tampons envoyés au GPU
            try { renderer.render(scene, camera); } catch (e) { console.warn(e); }
            restore();
            resolve();
        };
        const tick = () => { if (ready()) finish(); else setTimeout(tick, 40); };
        tick();
    });
}
