// ====================================================
// LANGUE DU SITE : français (texte du HTML) ou anglais (dictionnaire ci-dessous)
// La langue est choisie dans le <head> (?lang=…, puis choix mémorisé, puis langue du navigateur)
// et posée sur <html lang>. Ce script est chargé SANS defer, avant les autres :
// il traduit la page avant le premier affichage et fournit tr() aux scripts suivants.
//
// Dans le HTML :
//   data-i18n="clé"                     → remplace le contenu (HTML autorisé) par EN[clé]
//   data-i18n-attr="title:clé;aria-label:clé" → remplace ces attributs
// Dans le JS : tr('texte FR', 'texte EN')
// ====================================================
const LANG = document.documentElement.lang === 'en' ? 'en' : 'fr';
const tr = (fr, en) => (LANG === 'en' ? en : fr);

const I18N_EN = {
    // Méta
    'meta.title': 'Killian Roche Rodriguez | Full-stack developer',
    'meta.desc': 'Portfolio of Killian Roche Rodriguez, full-stack developer in a work-study program (Computer Science degree, Anglet, France). Web apps, 3D and video games.',

    // En-tête
    'role': 'Full-stack developer',
    'nav.about': 'About',
    'nav.experience': 'Background',
    'nav.skills': 'Skills',
    'nav.projects': 'Projects',
    'nav.sections': 'Sections',
    'proj.closeUniverse': 'Close the universe',
    'proj.openCard': 'Open',
    'contact.mail': 'Send me an email',
    'contact.save': 'Save my contact',
    'mode.label': 'Theme',
    'mode.group': 'Site theme',
    'mode.space': 'Space',
    'mode.spaceTitle': 'Space mode',
    'mode.proTitle': 'Pro mode',
    'lang.label': 'Language',
    'status.open': 'Open to freelance work',
    'menu.open': 'Open menu',

    // Hero
    'hero.badge': 'Full-stack developer · Work-study · Computer Science degree',
    'hero.title': 'Turning my ideas <br class="hidden sm:inline">\n<span class="text-gradient-gold">into real projects.</span>',
    'hero.intro': "I'm Killian, a full-stack developer in a work-study program in the French Basque Country. I love starting from an idea, puzzling over it and turning it into a working application, from the backend all the way to 3D interfaces.",
    'hero.cta': 'Explore my projects',
    'hero.contact': 'Get in touch',

    // À propos
    'about.role': 'Full-stack developer (work-study)',
    'about.school': 'Computer Science degree (BUT) · 3rd year',
    'about.kicker': 'About',
    'about.title': 'Ideas, code, and the urge to figure things out.',
    'about.p1': "I'm a third-year student in a Computer Science degree (BUT Informatique) in Anglet, working part-time at <strong>Burographic</strong> as part of a work-study program. I build internal tools there, such as a document archiving module with OCR, and I also help install IT equipment at client sites.",
    'about.p2': "What I enjoy about development is taking an idea and making it real, figuring out how along the way. I'm especially into <strong>3D</strong> and <strong>game development</strong>: this portfolio, its solar system and several of my projects came out of that.",
    'about.chip1': 'Industry experience',
    'about.chip2': '3D interfaces',
    'about.chip3': 'Video games & game dev',

    // Parcours
    'exp.kicker': 'Background',
    'exp.title': 'Experience & Education',
    'exp.now': '2026 — Present',
    'exp.job.title': 'Full-stack developer (work-study)',
    'exp.job.desc': 'Development of an internal document archiving module with OCR (MySQL database, Microsoft Outlook add-in). Helping install IT equipment at client sites: servers and copiers.',
    'exp.intern.date': 'Apr. — Jun. 2026',
    'exp.intern.title': 'Development internship · 2 months',
    'exp.intern.desc': 'My first time at the company: I started the OCR archiving module and went on site to install servers and copiers for clients. The internship led to the work-study position.',
    'exp.but.title': 'Computer Science degree (BUT Informatique)',
    'exp.but.desc': 'Third year, as a work-study student. Web and software development, databases, and group projects such as GreenScore Web, a plugin that measures the carbon footprint of the websites you visit.',
    'exp.bac.title': 'French Baccalauréat (high school diploma)',

    // Compétences
    'skills.kicker': 'Skills',
    'skills.title': 'What I work with',
    'skills.lang': 'Languages',
    'skills.3d': '3D & Games',
    'skills.tools': 'Tools & Field work',
    'skills.jwt': 'JWT authentication',
    'skills.rest': 'REST API',
    'skills.install': 'Server & copier installation',
    'langs.title': 'Languages',
    'langs.fr': 'French <span class="text-brand-muted font-normal">· native</span>',
    'langs.en': 'English <span class="text-brand-muted font-normal">· B1</span>',
    'langs.es': 'Spanish <span class="text-brand-muted font-normal">· A2</span>',

    // Projets
    'proj.kicker': 'Projects',
    'proj.title': "What I've built",
    'proj.gridText': 'Filter by type or technology, or switch to the Universe view to explore them in 3D.',
    'proj.universeText': 'Each planet is a project. Fly the ship, get close to a planet and open it to explore.',
    'proj.viewGroup': 'Project view',
    'proj.grid': 'Grid',
    'proj.universe': '3D Universe',
    'solar.label': 'Interactive solar system of projects',
    'solar.start': 'Click to take the controls',
    'solar.release': 'Esc to let go',
    'solar.startTouch': 'Tap to take the controls',
    'solar.touchHelp': 'Drag to turn · pinch to move forward · tap a planet',
    'solar.keyUp': 'W',
    'solar.keyLeft': 'A',
    'solar.mouse': '<span class="kbd">Mouse</span> drag to look around',
    'solar.vertical': '<span class="kbd">Space</span> up · <span class="kbd">Shift</span> down',
    'solar.open': '<span class="kbd">E</span> or click: open the project',
    'solar.reset': 'Overview',
    'solar.pause': 'Freeze orbits',
    'solar.proxOpen': '<span class="kbd">E</span> or click to open',
    'solar.proxTouch': 'Tap the planet to open',
    'solar.live': 'playable demo',

    // Contact
    'contact.title': 'Have a project in mind?',
    'contact.text': "I'm open to freelance work: website, application, custom tool or 3D project. Write to me and I'll reply by email.",
    'contact.location': 'Location',
    'contact.place': "Saint-Pierre-d'Irube, French Basque Country",
    'form.name': 'Name',
    'form.namePh': 'Your name',
    'form.subject': 'Subject',
    'form.subjectPh': 'Freelance project, question…',
    'form.messagePh': 'Tell me about your project…',
    'form.send': 'Write the message',
    'form.note': 'Opens your email app with the message pre-filled.',

    // Modale
    'modal.close': 'Close',
    'modal.live': 'Live demo, usable right here',
    'modal.fullscreen': 'Full screen',
    'modal.loading': 'Loading demo…',
    'modal.iframe': 'Project demo',
    'modal.stack': 'Tech stack',
    'modal.download': 'Download for Windows',
    'modal.view': 'View project',
    'modal.source': 'Source code',

    // Pied de page
    'footer.role': "Full-stack developer · Saint-Pierre-d'Irube, France",
    'footer.links': 'Links',
    'footer.contact': 'Contact me',
    'footer.made': '© <span id="year"></span> · Handcrafted with Three.js',
    'footer.top': 'Back to top',
};

(() => {
    if (LANG === 'en') {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const v = I18N_EN[el.dataset.i18n];
            if (v !== undefined) el.innerHTML = v;
        });
        document.querySelectorAll('[data-i18n-attr]').forEach(el => {
            el.dataset.i18nAttr.split(';').forEach(pair => {
                const [attr, key] = pair.split(':').map(s => s.trim());
                if (attr && I18N_EN[key] !== undefined) el.setAttribute(attr, I18N_EN[key]);
            });
        });
        document.title = I18N_EN['meta.title'];
        document.querySelector('meta[name="description"]')?.setAttribute('content', I18N_EN['meta.desc']);
    }

    // Sélecteur FR / EN : on recharge la page, plus simple et plus sûr que de tout régénérer
    // (grille, planètes, fiches). Le navigateur conserve la position de défilement.
    document.querySelectorAll('[data-lang-set]').forEach(b => {
        b.setAttribute('aria-pressed', String(b.dataset.langSet === LANG));
        b.addEventListener('click', () => {
            if (b.dataset.langSet === LANG) return;
            const url = new URL(location.href);
            url.searchParams.delete('lang');
            // sans localStorage (navigation privée stricte…), la langue passe par l'URL
            try { localStorage.setItem('portfolio-lang', b.dataset.langSet); } catch (e) { url.searchParams.set('lang', b.dataset.langSet); }
            // même adresse (cas d'une ancre #about…) : replace() ne ferait que défiler jusqu'à l'ancre, sans recharger
            if (url.href === location.href) location.reload();
            else location.replace(url.href);
        });
    });
})();
