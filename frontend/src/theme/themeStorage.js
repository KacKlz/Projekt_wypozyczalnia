/*
 * Theme helpers without React.
 * Must stay in sync with the bootstrap script in index.html
 * (same localStorage key, same values, same default).
 */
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

// Same as applyTheme, but animated with the View Transitions API (styles in theme-transition.css).
// Falls back to an instant switch when the browser has no support or the user prefers reduced motion.
export function applyThemeWithTransition(resolvedTheme) {
    const root = document.documentElement;

    // Nothing changes (first render after the index.html script, StrictMode re-run) - no animation
    if (root.dataset.theme === resolvedTheme) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!document.startViewTransition || prefersReducedMotion) {
        applyTheme(resolvedTheme);
        return;
    }

    document.startViewTransition(() => applyTheme(resolvedTheme));
}
