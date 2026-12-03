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

// Sets <html data-theme="light"> or removes it (dark is the default in CSS)
export function applyTheme(resolvedTheme) {
    if (resolvedTheme === 'light') {
        document.documentElement.dataset.theme = 'light';
    } else {
        delete document.documentElement.dataset.theme;
    }
}
