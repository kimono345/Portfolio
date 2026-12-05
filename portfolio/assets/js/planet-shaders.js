// =====================================================================================================
// PLANÈTES RÉALISTES : shaders procéduraux partagés (système solaire, voyage du fond, visite d'une planète)
// Tout est calculé dans le GPU, sans image : la surface reste nette quelle que soit la distance.
//   - makePlanetMaterial(opts) : surface éclairée (relief, cratères, bandes nuageuses, glace, lave, océans)
//   - makeAtmosphereShell(opts) : halo d'atmosphère diffusé côté jour
//   - makeCloudMaterial(opts)   : couche de nuages (planète océan)
//   - makeRingMaterial(opts)    : anneaux en bandes fines, avec l'ombre de la planète
//   - makeSunMaterial()         : granulation, taches et assombrissement du bord
//   - makeMilkyWay(opts)        : bande de la Voie lactée avec ses nuages de poussière, sur une sphère de fond
// Éclairage : soit une source ponctuelle (uPoint = 1, uLight = position monde, ex. le Soleil au centre),
// soit une direction (uPoint = 0, uLight = direction vers la lumière).
// =====================================================================================================

// Les boucles de bruit à nombre d'octaves variable sont très lentes à compiler (le pilote les déroule toutes,
// jusqu'au maximum, à chaque appel). On génère donc une version par nombre d'octaves : fbm3(), fbm5()…, et
// specializeNoise() réécrit chaque appel « fbm(p, 5) » en « fbm5(p) ».
const PLANET_OCTAVE_FUNCS = [1, 2, 3, 4, 5, 6, 7].map(n => `
    float fbm${n}(vec3 p) {
        float s = 0.0, a = 0.5, t = 0.0;
        for (int i = 0; i < ${n}; i++) { s += a * snoise(p); t += a; p = p * 2.02 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
        return s / t;
    }
    float ridged${n}(vec3 p) {
        float s = 0.0, a = 0.5, t = 0.0;
        for (int i = 0; i < ${n}; i++) { float r = 1.0 - abs(snoise(p)); s += a * r * r; t += a; p = p * 2.07 + vec3(4.3, 1.1, 7.7); a *= 0.5; }
        return s / t;
    }`).join('');

function specializeNoise(src) {
    let out = '', i = 0;
    const re = /\b(fbm|ridged)\(/g;
    let m;
    while ((m = re.exec(src))) {
        // dernière virgule au premier niveau de parenthèses : c'est le nombre d'octaves
        let depth = 1, j = re.lastIndex, lastComma = -1;
        for (; j < src.length && depth > 0; j++) {
            const c = src[j];
            if (c === '(') depth++;
            else if (c === ')') depth--;
            else if (c === ',' && depth === 1) lastComma = j;
        }
        const oct = lastComma > 0 ? src.slice(lastComma + 1, j - 1).trim() : '';
        if (!/^\d$/.test(oct)) continue; // pas un appel (ou nombre d'octaves non constant) : inchangé
        out += src.slice(i, m.index) + m[1] + oct + '(' + specializeNoise(src.slice(re.lastIndex, lastComma)) + ')'; // appels imbriqués aussi
        i = j; re.lastIndex = j;
    }
    return out + src.slice(i);
}

const PLANET_NOISE_GLSL = `
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    // bruit simplex 3D (Ashima Arts, licence MIT)
    float snoise(vec3 v) {
        const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 0.142857142857;
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }
    ${PLANET_OCTAVE_FUNCS}
    vec3 hash33(vec3 p) {
        p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
        return fract(sin(p) * 43758.5453123);
    }
    // cratères : creux en cuvette, rebord surélevé, une partie des cellules seulement
    float craters(vec3 p, float density) {
        vec3 i = floor(p), f = fract(p);
        float bowlMin = 0.0, rimMax = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
            vec3 o = vec3(float(x), float(y), float(z));
            vec3 rnd = hash33(i + o);
            if (rnd.z > density) continue;
            float r = 0.18 + 0.3 * rnd.x;
            float d = length(o + rnd - f) / r;
            if (d > 1.6) continue;
            bowlMin = min(bowlMin, d < 1.0 ? (d * d - 1.0) : 0.0);
            rimMax = max(rimMax, exp(-pow((d - 1.0) * 4.0, 2.0)) * 0.35);
        }
        return bowlMin + rimMax * (1.0 - smoothstep(0.0, 0.6, -bowlMin));
    }
    // cellules de Voronoï : x = distance au plus proche, y = au deuxième (fissures de la lave)
    vec2 voronoi(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
            vec3 o = vec3(float(x), float(y), float(z));
            float d = length(o + hash33(i + o) - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        return vec2(d1, d2);
    }`;

// rendu final : couleurs linéaires → courbe filmique (ACES) → écran
const PLANET_TONE_GLSL = `
    vec3 toLinear(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 toScreen(vec3 lin) { return pow(aces(lin), vec3(1.0 / 2.2)); }`;

const PLANET_TYPES = { rock: 0, earth: 1, gas: 2, ink: 3, ice: 4, lava: 5 };

// Couleurs réalistes dérivées de la teinte du projet : on garde son identité, mais désaturée et naturelle
function planetPalette(type, color, glow) {
    const base = new THREE.Color(color), g = new THREE.Color(glow || color);
    const C = (hex) => new THREE.Color(hex);
    switch (type) {
        case 'earth': return [C(0x08224d), C(0x3f5a2c), C(0xa88c5c), C(0x9cc8ff)];
        case 'gas': return [base.clone().lerp(C(0xe6d8c0), 0.45), base.clone().multiplyScalar(0.55).lerp(C(0x6b4a32), 0.3), C(0xf2e8d6).lerp(g, 0.15), g.clone().lerp(C(0xffffff), 0.35)];
        case 'ink': return [base.clone().multiplyScalar(0.85).lerp(C(0x2a3f8f), 0.25), base.clone().multiplyScalar(0.4), g.clone().lerp(C(0xffffff), 0.6), g.clone().lerp(C(0x8fb4ff), 0.4)];
        case 'ice': return [C(0xe9eff3), base.clone().lerp(C(0xffffff), 0.55), C(0x8a5a3c).lerp(base, 0.2), g.clone().lerp(C(0xffffff), 0.5)];
        case 'lava': return [C(0x1d1714), C(0x3b2c25), C(0xff5a14).lerp(g, 0.15), C(0xff7a3a)];
        default: return [base.clone().multiplyScalar(0.3).lerp(C(0x3a3530), 0.55), base.clone().lerp(C(0xb3a693), 0.6), base.clone().lerp(C(0xd8d0c4), 0.7), g.clone().lerp(C(0xffffff), 0.3)];
    }
}

function seedVec(id) {
    let s = 7;
    for (const ch of String(id || 'x')) s = (s * 31 + ch.charCodeAt(0)) % 100003;
    return new THREE.Vector3((s % 97) * 1.37, ((s >> 3) % 89) * 1.91, ((s >> 6) % 83) * 2.53);
}

// commun aux shaders : position monde, normale monde, position objet (sur la sphère unité)
const PLANET_VERT = `
    varying vec3 vObj; varying vec3 vWorld; varying vec3 vNW;
    void main() {
        vObj = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
    }`;

const LIGHT_GLSL = `
    uniform vec3 uLight; uniform float uPoint;
    vec3 lightDir(vec3 wp) { return uPoint > 0.5 ? normalize(uLight - wp) : normalize(uLight); }`;

function makePlanetMaterial({ type = 'rock', color = 0x888888, glow, seed = 'x', radius = 1, light = new THREE.Vector3(0, 0, 0), point = true, ambient = 0.03, exposure = 1.0 } = {}) {
    const [c1, c2, c3, atmo] = planetPalette(type, color, glow);
    return new THREE.ShaderMaterial({
        uniforms: {
            uC1: { value: c1 }, uC2: { value: c2 }, uC3: { value: c3 }, uAtmo: { value: atmo },
            uSeed: { value: seedVec(seed) }, uRadius: { value: radius },
            uLight: { value: light }, uPoint: { value: point ? 1 : 0 },
            uAmbient: { value: ambient }, uExposure: { value: exposure },
            uTime: { value: 0 }, uFade: { value: 1 },
        },
        // un programme par type de planète : chacun ne contient que son propre code (compilation bien plus rapide)
        defines: { PT: PLANET_TYPES[type] !== undefined ? PLANET_TYPES[type] : 0 },
        vertexShader: PLANET_VERT,
        fragmentShader: specializeNoise(`
            uniform float uRadius, uAmbient, uExposure, uTime, uFade;
            uniform vec3 uC1, uC2, uC3, uAtmo, uSeed;
            varying vec3 vObj; varying vec3 vWorld; varying vec3 vNW;
            ${LIGHT_GLSL}
            ${PLANET_NOISE_GLSL}
            ${PLANET_TONE_GLSL}
            // relief appliqué à l'éclairage à partir des variations de hauteur entre pixels voisins
            vec3 bump(vec3 pos, vec3 n, float h, float k) {
                vec3 sx = dFdx(pos), sy = dFdy(pos);
                vec3 r1 = cross(sy, n), r2 = cross(n, sx);
                float det = dot(sx, r1);
                vec3 grad = sign(det) * (dFdx(h) * k * r1 + dFdy(h) * k * r2);
                return normalize(abs(det) * n - grad);
            }
            void main() {
                vec3 p = normalize(vObj);
                vec3 q = p + uSeed * 0.01;
                vec3 albedo; float h = 0.0, spec = 0.0, bumpK = 0.0, atmoK = 0.0;
                vec3 emit = vec3(0.0);
                float lat = p.y;
#if PT == 0
                {
                    // ROCHE : continents de régolithe, mers sombres, cratères à deux échelles
                    float large = fbm(q * 1.6 + uSeed, 5);
                    float maria = smoothstep(0.05, -0.25, fbm(q * 1.1 + uSeed * 1.3, 4));
                    float cr = craters(q * 5.0 + uSeed, 0.55) + 0.5 * craters(q * 13.0 + uSeed.yzx, 0.7) + 0.25 * craters(q * 31.0 + uSeed.zxy, 0.8);
                    float fine = fbm(q * 24.0, 3);
                    h = large * 0.5 + cr * 0.6 + fine * 0.08 - maria * 0.15;
                    albedo = mix(uC2, uC1, maria * 0.85);
                    albedo = mix(albedo, uC3, smoothstep(0.1, 0.45, large) * 0.35);
                    albedo *= 0.85 + 0.25 * fbm(q * 9.0, 3) + 0.25 * smoothstep(-0.2, 0.25, cr);
                    bumpK = 0.05; atmoK = 0.15;
                }
#elif PT == 1
                {
                    // OCÉAN : continents, plateaux, déserts, montagnes enneigées, calottes
                    vec3 w = q * 1.4 + 0.35 * vec3(fbm(q * 2.0 + 3.1, 4), fbm(q * 2.0 + 7.3, 4), fbm(q * 2.0 + 1.9, 4));
                    float cont = fbm(w + uSeed, 7);
                    float land = smoothstep(0.0, 0.025, cont);
                    float mount = ridged(q * 4.0 + uSeed, 5) * smoothstep(0.05, 0.35, cont);
                    h = land * (0.15 + cont * 0.6 + mount * 0.6);
                    vec3 ocean = mix(uC1 * 0.55, uC1 * 1.4 + vec3(0.0, 0.05, 0.06), smoothstep(-0.12, 0.0, cont));
                    float dry = smoothstep(0.1, 0.5, fbm(q * 2.5 + 11.0, 4) + 0.5 - abs(lat) * 1.2);
                    vec3 ground = mix(uC2, uC3, dry);
                    ground = mix(ground, vec3(0.42, 0.38, 0.34), smoothstep(0.35, 0.7, mount));
                    ground *= 0.85 + 0.3 * fbm(q * 18.0, 3);
                    albedo = mix(ocean, ground, land);
                    float snow = smoothstep(0.72, 0.8, abs(lat) + fbm(q * 6.0, 3) * 0.08) + smoothstep(0.6, 0.85, mount) * land;
                    albedo = mix(albedo, vec3(0.92, 0.95, 0.98), clamp(snow, 0.0, 1.0));
                    spec = (1.0 - land) * (1.0 - snow);
                    bumpK = 0.03 * land; atmoK = 1.0;
                }
#elif PT == 2 || PT == 3
                {
                    // GÉANTE GAZEUSE (2) / GÉANTE DE GLACE (3) : bandes en rotation différentielle, tourbillons
                    float ice = PT == 3 ? 1.0 : 0.0;
                    float lon = atan(p.z, p.x) + uTime * 0.02 * sin(lat * 9.0 + uSeed.x);
                    float r = sqrt(max(0.0, 1.0 - lat * lat));
                    vec3 pr = vec3(cos(lon) * r, lat, sin(lon) * r);
                    vec3 warp = vec3(fbm(pr * vec3(2.0, 6.0, 2.0) + uSeed, 4), fbm(pr * vec3(2.0, 6.0, 2.0) + uSeed + 5.2, 4), 0.0);
                    float y = lat + warp.x * mix(0.06, 0.025, ice) + fbm(pr * vec3(5.0, 22.0, 5.0) + uSeed, 3) * mix(0.025, 0.01, ice);
                    float band = fbm(vec3(y * mix(9.0, 5.0, ice), uSeed.x, uSeed.y), 5);
                    float band2 = fbm(vec3(y * 31.0, uSeed.z, 2.0), 3);
                    albedo = mix(uC1, uC2, smoothstep(-0.35, 0.35, band));
                    albedo = mix(albedo, uC3, smoothstep(0.15, 0.6, band2) * mix(0.55, 0.15, ice));
                    // stries fines
                    albedo *= 0.9 + 0.2 * fbm(pr * vec3(3.0, 60.0, 3.0) + uSeed, 3);
                    // grande tempête ovale
                    vec2 sc = vec2(lon - (uSeed.x * 0.37 + uTime * 0.01), lat + mix(0.32, -0.25, ice));
                    sc.x = mod(sc.x + 3.14159, 6.28318) - 3.14159;
                    float sd = length(sc * vec2(1.0, 2.6));
                    float storm = smoothstep(0.24, 0.12, sd);
                    float swirl = fbm(vec3(sc * 9.0 + vec2(sin(sd * 25.0 - uTime * 0.3), cos(sd * 25.0)) * 0.25, uSeed.z), 3);
                    vec3 stormCol = mix(mix(uC2 * 0.8 + vec3(0.18, 0.06, 0.02), uC3, 0.25), uC2 * 0.35, ice);
                    albedo = mix(albedo, stormCol * (0.9 + 0.3 * swirl), storm);
                    // nuages clairs d'altitude (géante de glace)
                    float streak = smoothstep(0.55, 0.85, fbm(pr * vec3(2.5, 14.0, 2.5) + uSeed.yzx + vec3(uTime * 0.01, 0.0, 0.0), 4));
                    albedo = mix(albedo, vec3(0.95), streak * ice * 0.8);
                    h = 0.0; atmoK = mix(0.7, 1.0, ice);
                }
#elif PT == 4
                {
                    // LUNE DE GLACE : banquise claire, longues fissures teintées, zones chaotiques
                    float base = fbm(q * 3.0 + uSeed, 5);
                    float chaos = smoothstep(0.2, 0.5, fbm(q * 2.0 + uSeed * 1.7, 4));
                    // longues fissures : crêtes d'un bruit étiré, légèrement déformées
                    vec3 lq = q + 0.08 * vec3(fbm(q * 4.0 + uSeed, 3), fbm(q * 4.0 + uSeed + 2.0, 3), 0.0);
                    float lines = 0.0;
                    for (int k = 0; k < 3; k++) {
                        float fk = float(k);
                        float rr = 1.0 - abs(snoise(lq * (1.6 + fk * 1.7) + uSeed + fk * 13.1));
                        lines = max(lines, smoothstep(0.93 - fk * 0.01, 0.995, rr) * (1.0 - fk * 0.3));
                    }
                    albedo = mix(uC1, uC2, smoothstep(-0.4, 0.5, base));
                    albedo = mix(albedo, uC3 * 1.3, chaos * 0.3 * (0.6 + 0.4 * fbm(q * 14.0, 3)));
                    albedo = mix(albedo, mix(uC3, uC2, 0.35), clamp(lines * 0.6, 0.0, 1.0));
                    albedo *= 0.82;
                    h = base * 0.2 + lines * 0.08 - chaos * 0.1 + fbm(q * 30.0, 3) * 0.04;
                    spec = 0.2 * (1.0 - chaos);
                    bumpK = 0.015; atmoK = 0.1;
                }
#else
                {
                    // LAVE : croûte de basalte en plaques, fissures et lacs incandescents
                    // cellules déformées par du bruit : pas de polygones réguliers
                    vec3 wq = q + 0.18 * vec3(fbm(q * 3.0 + uSeed, 3), fbm(q * 3.0 + uSeed + 7.7, 3), fbm(q * 3.0 + uSeed + 3.3, 3));
                    vec2 v = voronoi(wq * 4.0 + uSeed);
                    float crack = 1.0 - smoothstep(0.0, 0.035, v.y - v.x);
                    // les fissures ne sont actives que par endroits (le reste est refroidi)
                    crack *= smoothstep(-0.1, 0.35, fbm(q * 2.2 + uSeed.zxy, 4));
                    vec2 v2 = voronoi(wq * 13.0 + uSeed.yzx);
                    float crack2 = (1.0 - smoothstep(0.0, 0.03, v2.y - v2.x)) * smoothstep(0.1, 0.5, fbm(q * 3.0 + uSeed.yxz, 3));
                    float lakes = smoothstep(-0.38, -0.52, fbm(q * 1.5 + uSeed, 5));
                    float crust = fbm(q * 8.0 + uSeed, 5);
                    albedo = mix(uC1, uC2, smoothstep(-0.4, 0.6, crust)) * (0.75 + 0.35 * fbm(q * 40.0, 2));
                    float heat = clamp(crack * 0.85 + crack2 * 0.35 + lakes, 0.0, 1.0);
                    float pulse = 0.85 + 0.15 * sin(uTime * 1.1 + fbm(q * 4.0, 2) * 6.0);
                    emit = toLinear(mix(uC3, vec3(1.0, 0.8, 0.4), heat * heat * 0.5)) * heat * 1.5 * pulse;
                    // lueur diffuse autour des zones chaudes
                    emit += toLinear(uC3) * 0.08 * smoothstep(0.0, 0.5, fbm(q * 2.2 + uSeed.zxy, 4));
                    albedo = mix(albedo, uC3 * 0.35, heat);
                    h = crust * 0.25 - crack * 0.25 - lakes * 0.4;
                    bumpK = 0.05; atmoK = 0.35;
                }
#endif

                vec3 Ng = normalize(vNW);
                vec3 V = normalize(cameraPosition - vWorld);
                vec3 L = lightDir(vWorld);
                vec3 N = bumpK > 0.0 ? bump(vWorld, Ng, h, bumpK * uRadius) : Ng;
                float ndlG = dot(Ng, L);
                // terminateur doux (diffusion de l'atmosphère), relief seulement côté jour
                float day = smoothstep(-0.08, 0.12, ndlG);
                float diff = max(dot(N, L), 0.0) * day;
                vec3 lin = toLinear(albedo);
                vec3 col = lin * (diff * 2.2 * uExposure + uAmbient);
                // reflet du soleil sur l'eau / la glace
                vec3 H = normalize(L + V);
                col += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, H), 0.0), 90.0) * spec * 1.6 * day;
                // diffusion atmosphérique sur le disque : bleuit le bord éclairé
                float mu = max(dot(Ng, V), 0.0);
                float rim = pow(1.0 - mu, 3.0);
                vec3 atmoLin = toLinear(uAtmo);
                col = mix(col, atmoLin * (0.6 * smoothstep(-0.25, 0.6, ndlG)), clamp(rim * atmoK * 0.9, 0.0, 1.0));
                col += atmoLin * 0.06 * atmoK * smoothstep(-0.1, 0.8, ndlG);
                col += emit;
                gl_FragColor = vec4(toScreen(col), uFade);
            }`),
        extensions: { derivatives: true },
        transparent: true,
    });
}

// Halo d'atmosphère (faces arrière d'une sphère un peu plus grande) : lumineux côté jour, fin côté nuit
function makeAtmosphereShell({ type = 'rock', color, glow, radius = 1, light = new THREE.Vector3(), point = true, strength = 1 } = {}) {
    const atmo = planetPalette(type, color, glow)[3];
    const k = { earth: 1.15, gas: 0.85, ink: 1.0, ice: 0.3, lava: 0.55, rock: 0.25 }[type] || 0.4;
    const S = 1.06; // épaisseur de l'atmosphère (rayon du halo / rayon de la planète)
    const mat = new THREE.ShaderMaterial({
        uniforms: { uAtmo: { value: atmo }, uLight: { value: light }, uPoint: { value: point ? 1 : 0 }, uK: { value: k * strength }, uFade: { value: 1 }, uS: { value: S } },
        vertexShader: `
            varying vec3 vNV; varying vec3 vNW; varying vec3 vWorld;
            void main() {
                vNV = normalize(normalMatrix * normal);
                vNW = normalize(mat3(modelMatrix) * normal);
                vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
        fragmentShader: `
            uniform vec3 uAtmo; uniform float uK, uFade, uS;
            varying vec3 vNV; varying vec3 vNW; varying vec3 vWorld;
            ${LIGHT_GLSL}
            void main() {
                // altitude du rayon de vue au plus près de la planète (0 = au ras du sol, 1 = haut de l'atmosphère)
                float x = clamp(-dot(normalize(vNV), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
                float alt = clamp((uS * sqrt(1.0 - x * x) - 1.0) / (uS - 1.0), 0.0, 1.0);
                float f = exp(-alt * 4.5) * smoothstep(1.0, 0.85, alt);
                float lit = smoothstep(-0.45, 0.55, dot(normalize(vNW), lightDir(vWorld)));
                // coucher de soleil : le bord du terminateur tire vers l'orange
                vec3 c = mix(vec3(1.0, 0.55, 0.3), uAtmo, smoothstep(-0.1, 0.4, dot(normalize(vNW), lightDir(vWorld))));
                gl_FragColor = vec4(c, clamp(f * lit * uK, 0.0, 1.0) * uFade);
            }`,
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * S, 64, 32), mat);
    return mesh;
}

// Couche de nuages (planète océan) : légèrement au-dessus de la surface, éclairée, tourne doucement
function makeCloudMaterial({ seed = 'x', light = new THREE.Vector3(), point = true } = {}) {
    return new THREE.ShaderMaterial({
        uniforms: { uSeed: { value: seedVec(seed) }, uLight: { value: light }, uPoint: { value: point ? 1 : 0 }, uTime: { value: 0 }, uFade: { value: 1 } },
        vertexShader: PLANET_VERT,
        fragmentShader: specializeNoise(`
            uniform vec3 uSeed; uniform float uTime, uFade;
            varying vec3 vObj; varying vec3 vWorld; varying vec3 vNW;
            ${LIGHT_GLSL}
            ${PLANET_NOISE_GLSL}
            ${PLANET_TONE_GLSL}
            void main() {
                vec3 p = normalize(vObj);
                vec3 w = p * 2.2 + 0.5 * vec3(fbm(p * 3.0 + uSeed + uTime * 0.004, 4), fbm(p * 3.0 + uSeed + 4.1, 4), 0.0);
                float c = fbm(w + uSeed, 6);
                // bandes de nuages aux latitudes moyennes, ciel plus dégagé sous les tropiques
                c += 0.15 * cos(p.y * 7.0);
                float a = smoothstep(0.02, 0.45, c);
                vec3 L = lightDir(vWorld);
                float ndl = dot(normalize(vNW), L);
                float day = smoothstep(-0.1, 0.25, ndl);
                vec3 col = vec3(0.92, 0.94, 0.97) * (max(ndl, 0.0) * 2.0 + 0.02) * day;
                gl_FragColor = vec4(toScreen(col), a * 0.9 * uFade);
            }`),
        transparent: true, depthWrite: false,
    });
}

// Anneaux : bandes fines et divisions, éclairage, ombre portée de la planète
function makeRingMaterial({ inner, outer, color = 0xd8c8a8, seed = 'x', radius = 1, light = new THREE.Vector3(), point = true } = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uC: { value: new THREE.Color(color) }, uR0: { value: inner }, uR1: { value: outer }, uR: { value: radius },
            uSeed: { value: seedVec(seed) }, uLight: { value: light }, uPoint: { value: point ? 1 : 0 }, uFade: { value: 1 },
        },
        vertexShader: `
            varying vec3 vP; varying vec3 vWorld; varying vec3 vCenter; varying vec3 vNW;
            void main() {
                vP = position;
                vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
                vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
                vNW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
                gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
        fragmentShader: specializeNoise(`
            uniform vec3 uC, uSeed; uniform float uR0, uR1, uR, uFade;
            varying vec3 vP; varying vec3 vWorld; varying vec3 vCenter; varying vec3 vNW;
            ${LIGHT_GLSL}
            ${PLANET_NOISE_GLSL}
            ${PLANET_TONE_GLSL}
            void main() {
                float t = (length(vP.xy) - uR0) / (uR1 - uR0);
                float d = 0.5 + 0.5 * fbm(vec3(t * 18.0, uSeed.x, 0.0), 5);
                d *= 0.6 + 0.4 * (0.5 + 0.5 * snoise(vec3(t * 140.0, uSeed.y, 1.0)));
                // divisions sombres (comme la division de Cassini)
                d *= 1.0 - 0.9 * (smoothstep(0.55, 0.57, t) * smoothstep(0.63, 0.61, t));
                d *= 1.0 - 0.6 * (smoothstep(0.86, 0.87, t) * smoothstep(0.89, 0.88, t));
                float a = d * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.93, t);
                vec3 col = mix(uC * 0.55, uC * 1.1, fbm(vec3(t * 9.0, uSeed.z, 3.0), 3) * 0.5 + 0.5);
                // ombre de la planète sur l'anneau
                vec3 L = lightDir(vWorld);
                vec3 oc = vWorld - vCenter;
                float b = dot(oc, L), c = dot(oc, oc) - uR * uR;
                float shadow = (b < 0.0 && b * b - c > 0.0) ? 0.08 : 1.0;
                float lit = 0.35 + 0.65 * abs(dot(normalize(vNW), L));
                vec3 lin = toLinear(col) * (lit * 1.9 * shadow + 0.02);
                gl_FragColor = vec4(toScreen(lin), clamp(a, 0.0, 1.0) * 0.95 * uFade);
            }`),
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
    });
}

// Soleil : granulation animée, taches, bord assombri, très lumineux
function makeSunMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
            varying vec3 vObj; varying vec3 vNV;
            void main() { vObj = normalize(position); vNV = normalize(normalMatrix * normal);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: specializeNoise(`
            uniform float uTime; varying vec3 vObj; varying vec3 vNV;
            ${PLANET_NOISE_GLSL}
            ${PLANET_TONE_GLSL}
            void main() {
                vec3 p = normalize(vObj);
                float gran = fbm(p * 28.0 + vec3(0.0, uTime * 0.05, uTime * 0.03), 4);
                float cells = voronoi(p * 40.0 + vec3(uTime * 0.02)).x;
                float big = fbm(p * 4.0 + uTime * 0.01, 4);
                float spots = smoothstep(0.42, 0.55, fbm(p * 3.0 + 17.0, 4));
                float mu = max(dot(normalize(vNV), vec3(0.0, 0.0, 1.0)), 0.0);
                vec3 hot = vec3(1.0, 0.86, 0.6), warm = vec3(1.0, 0.5, 0.12);
                vec3 col = mix(warm, hot, clamp(0.55 + gran * 0.6 + big * 0.3 - cells * 0.35, 0.0, 1.0));
                col *= 1.0 - spots * 0.75;
                // assombrissement centre-bord (le bord est plus rouge et plus sombre)
                col *= mix(vec3(0.55, 0.3, 0.12), vec3(1.0), pow(mu, 0.45));
                gl_FragColor = vec4(toScreen(toLinear(col) * 4.0), 1.0);
            }`),
    });
}

// Voie lactée : bande diffuse avec un bulbe plus chaud et des nuages de poussière sombres
function makeMilkyWay({ radius = 1500, intensity = 1 } = {}) {
    const mat = new THREE.ShaderMaterial({
        uniforms: { uFade: { value: 1 }, uK: { value: intensity } },
        vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: specializeNoise(`
            uniform float uFade, uK; varying vec3 vDir;
            ${PLANET_NOISE_GLSL}
            void main() {
                vec3 d = normalize(vDir);
                vec3 nrm = normalize(vec3(0.25, 1.0, 0.35));
                vec3 core = normalize(vec3(-0.75, -0.1, -0.65));
                float b = dot(d, nrm);
                float band = exp(-b * b * 22.0);
                float bulge = exp(-pow(acos(clamp(dot(d, core), -1.0, 1.0)), 2.0) * 2.2) * exp(-b * b * 9.0);
                float n = fbm(d * 5.0, 5) * 0.5 + 0.5;
                float clumps = fbm(d * 14.0 + 3.0, 4) * 0.5 + 0.5;
                vec3 col = vec3(0.55, 0.62, 0.8) * band * (0.25 + 0.75 * n) * (0.6 + 0.6 * clumps);
                col += vec3(1.0, 0.78, 0.55) * bulge * (0.5 + 0.6 * n);
                // poussière : lanes sombres le long du plan
                float dust = smoothstep(0.05, 0.4, fbm(d * 8.0 + 11.0, 5)) * exp(-b * b * 120.0);
                col *= 1.0 - dust * 0.85;
                // nébuleuses d'émission rares (rougeâtres) dans la bande
                float neb = smoothstep(0.55, 0.85, fbm(d * 9.0 + 27.0, 4) * 0.5 + 0.5) * band;
                col += vec3(0.7, 0.2, 0.25) * neb * 0.25;
                gl_FragColor = vec4(col * 0.16 * uK, uFade);
            }`),
        side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    });
    return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
}

// Astéroïdes : rochers irréguliers (une géométrie déformée, réutilisée en instances)
function makeAsteroidGeometry(detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position, v = new THREE.Vector3();
    const k = [Math.random() * 10, Math.random() * 10, Math.random() * 10];
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const n = 1 + 0.22 * Math.sin(v.x * 3.1 + k[0]) * Math.cos(v.y * 2.7 + k[1]) + 0.12 * Math.sin(v.z * 5.3 + k[2]) + 0.06 * Math.sin((v.x + v.y) * 9.0);
        v.multiplyScalar(n);
        p.setXYZ(i, v.x, v.y * 0.8, v.z);
    }
    g.computeVertexNormals();
    return g;
}

// ---------- Outils côté JavaScript (relief du sol, textures de détail, nuages) ----------
// Bruit de valeur 2D lissé et répétable (même graine = même relief)
function makeNoise2D(seed = 1) {
    let s = (seed * 2654435761) >>> 0;
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const P = new Uint8Array(512), V = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; V[i] = rnd() * 2 - 1; }
    for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    function noise(x, y) {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const X = xi & 255, Y = yi & 255;
        const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]], c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]];
        const u = fade(xf), v = fade(yf);
        return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    }
    function fbm(x, y, oct = 5) {
        let sum = 0, amp = 0.5, n = 0;
        for (let i = 0; i < oct; i++) { sum += amp * noise(x, y); n += amp; x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; amp *= 0.5; }
        return sum / n;
    }
    function ridged(x, y, oct = 5) {
        let sum = 0, amp = 0.5, n = 0;
        for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise(x, y)); sum += amp * r * r; n += amp; x = x * 2.07 + 5.3; y = y * 2.07 + 9.1; amp *= 0.5; }
        return sum / n;
    }
    return { noise, fbm, ridged };
}

// Texture de détail en niveaux de gris, raccordable (grain du sol, de la roche)
function makeDetailTexture(size = 512, seed = 3, base = 222, amp = 95) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'), img = ctx.createImageData(size, size), N = makeNoise2D(seed);
    const per = 8; // période du bruit (en cellules) : la texture se répète sans couture
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        // raccord : mélange de quatre échantillons décalés d'une période
        const u = x / size, v = y / size, f = (px, py) => N.fbm(px * per, py * per, 5);
        const s = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
        const g = Math.max(0, Math.min(255, base + s * amp + (Math.random() - 0.5) * 14)); // par défaut clair : nuance la couleur sans l'assombrir
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
}

// Nuage cotonneux (sprite) : bruit découpé par un masque doux, bord plus dense en bas
function makeCloudPuffTexture(seed = 5) {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d'), img = ctx.createImageData(S, S), N = makeNoise2D(seed);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S - 0.5, v = y / S - 0.5;
        const d = Math.sqrt(u * u * 1.1 + v * v * 2.2) * 2;
        const n = N.fbm(x / 40, y / 40, 5) * 0.5 + 0.5;
        const a = Math.max(0, Math.min(1, (n * 1.4 - d * 1.05) * 2.2));
        const shade = 0.78 + 0.22 * (1 - (v + 0.5)); // dessus plus clair
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * shade; img.data[i + 3] = 255 * a;
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
}

// Change l'aspect d'une planète déjà créée (même type) sans recréer son shader
function setPlanetLook(mat, { type = 'rock', color = 0x888888, glow, seed = 'x' } = {}) {
    const [c1, c2, c3, atmo] = planetPalette(type, color, glow);
    const u = mat.uniforms;
    u.uC1.value.copy(c1); u.uC2.value.copy(c2); u.uC3.value.copy(c3); u.uAtmo.value.copy(atmo);
    u.uSeed.value.copy(seedVec(seed));
}
