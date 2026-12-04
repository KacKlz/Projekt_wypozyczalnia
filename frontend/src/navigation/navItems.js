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
