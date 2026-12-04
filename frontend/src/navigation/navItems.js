/*
 * Main navigation links, in the order shown in the header.
 * Single source of truth: Header renders these links, and page transitions
 * use the same order to decide the slide direction (left/right).
 */
export const NAV_ITEMS = [
    { to: '/', label: 'Home', end: true },
    { to: '/fleet', label: 'Our fleet' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
    { to: '/admin', label: 'Admin panel', adminOnly: true },
    { to: '/login', label: 'Sign In', guestOnly: true },
    { to: '/register', label: 'Sign Up', guestOnly: true },
];

// Admin panel only for admins, Sign In / Sign Up only for logged-out visitors
export function isNavItemVisible(item, user) {
    if (item.adminOnly) return user?.role === 'admin';
    if (item.guestOnly) return !user;
    return true;
}

// Position of a path in the menu order, or -1 for pages outside the menu (Settings, My bookings...)
function getNavIndex(pathname) {
    return NAV_ITEMS.findIndex((item) => item.to === pathname);
}

// Slide direction for page transitions:
// 'forward' = further right in the menu, 'back' = further left, 'fade' = page outside the menu
export function getNavDirection(fromPathname, toPathname) {
    const from = getNavIndex(fromPathname);
    const to = getNavIndex(toPathname);

    if (from === -1 || to === -1) return 'fade';
    return to > from ? 'forward' : 'back';
}
