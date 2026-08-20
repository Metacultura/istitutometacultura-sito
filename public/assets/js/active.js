const currentPath = window.location.pathname.replace(/\/$/, '');

// Placeholder links must never count as "you are here". `item.href` is the
// RESOLVED url, so the browser turns href="#" (and href="") into the current
// page — every not-yet-linked item then matched currentPath and lit up, taking
// its parent and top-level items with it. The raw attribute is what tells them
// apart, so read that, not the property.
// Deliberately ONLY these two exact forms: everything else — relative
// ("chi-siamo", "../about"), root-relative, absolute, and real in-page anchors
// like "#contatti" — is left to the original comparison below, which resolves it
// through `new URL()` exactly as before.
const isPlaceholder = (link) => {
    const raw = (link.getAttribute('href') || '').trim();
    return raw === '' || raw === '#';
};

const subMenuItems = document.querySelectorAll('.sub-menu-item');
subMenuItems.forEach((item) => {
    if (isPlaceholder(item)) return;

    const itemPath = new URL(item.href).pathname.replace(/\/$/, '');

    if (itemPath === currentPath) {
        item.classList.add('active');

        // Highlight all parent menus recursively
        let parentMenu = item.closest('.parent-menu-item');
        while (parentMenu && !parentMenu.classList.contains('processed')) {
            const parentLink = parentMenu.querySelector('a');
            if (parentLink) {
                parentLink.classList.add('active');
            }
            parentMenu.classList.add('processed');
            parentMenu = parentMenu.closest('.parent-parent-menu-item');
        }

        // Highlight the top-level parent menu
        const topLevelMenu = item.closest('.parent-parent-menu-item');
        if (topLevelMenu) {
            const topLevelLink = topLevelMenu.querySelector('.home-link');
            if (topLevelLink) {
                topLevelLink.classList.add('active');
            }
        }
    }
});