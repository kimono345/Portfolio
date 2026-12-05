// Démarrage : icônes Lucide + fond 3D (le système solaire est lancé par projects-view.js à la demande)
window.addEventListener('DOMContentLoaded', () => {
    // sur téléphone : fond étoilé en CSS, plus léger pour la batterie (voir .phone #canvas-container)
    if (!document.documentElement.classList.contains('phone')) initSpaceBackground();
    if (window.lucide) lucide.createIcons();
});
