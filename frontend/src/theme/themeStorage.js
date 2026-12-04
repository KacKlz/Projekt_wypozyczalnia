/*
 * Theme helpers without React.
 * Must stay in sync with the bootstrap script in index.html
 * (same localStorage key, same values, same default).
 */
import { startTypedTransition } from '../utils/viewTransition';

export const THEME_STORAGE_KEY = 'theme';
export const THEMES = ['light', 'dark', 'system'];
// No saved choice = follow the operating system
export const DEFAULT_THEME = 'system';
export function readStoredTheme() {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return THEMES.includes(stored) ? stored : DEFAULT_THEME;
    } catch {
        // localStorage can be blocked (e.g. strict privacy mode)
        return DEFAULT_THEME;
    }
}

export function storeTheme(theme) {
    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // Not saved - the theme still works until the page is reloaded
    }
}

// Always sets <html data-theme="light|dark">, so the active theme is easy to see
// in DevTools and to target in CSS. Dark styles live on :root, so "dark" changes nothing visually.
export function applyTheme(resolvedTheme) {
    document.documentElement.dataset.theme = resolvedTheme;
}

// Theme currently being applied by a running view transition (null when idle).
// Needed because the transition callback runs asynchronously: until it runs,
// <html data-theme> still shows the old theme.
let pendingTheme = null;

// Same as applyTheme, but animated with the View Transitions API (styles in theme-transition.css).
// Falls back to an instant switch when the browser has no support or the user prefers reduced motion.
export function applyThemeWithTransition(resolvedTheme) {
    const root = document.documentElement;

    // Compare with the theme on its way (if any), not only with the DOM.
    // Nothing changes (first render after the index.html script, StrictMode re-run) - no animation.
    if ((pendingTheme ?? root.dataset.theme) === resolvedTheme) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!document.startViewTransition || prefersReducedMotion) {
        pendingTheme = null;
        applyTheme(resolvedTheme);
        return;
    }

    pendingTheme = resolvedTheme;
    // Typed as "theme", so only theme-transition.css styles this transition
    const transition = startTypedTransition('theme', () => applyTheme(resolvedTheme));

    // A newer transition skips this one, but its callback still runs first,
    // so the last requested theme always wins
    const clearPending = () => {
        if (pendingTheme === resolvedTheme) pendingTheme = null;
    };
    transition.updateCallbackDone.then(clearPending, clearPending);
}
