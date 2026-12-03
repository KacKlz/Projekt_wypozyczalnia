/*
 * Theme helpers without React.
 * Must stay in sync with the bootstrap script in index.html
 * (same localStorage key, same values, same default).
 */
export const THEME_STORAGE_KEY = 'theme';
export const THEMES = ['light', 'dark', 'system'];
// Default stays 'dark' until the theme feature is finished
export const DEFAULT_THEME = 'dark';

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
