import { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeContext } from './ThemeContext';
import {
    THEMES,
    THEME_STORAGE_KEY,
    readStoredTheme,
    storeTheme,
    applyThemeWithTransition
} from './themeStorage';

const LIGHT_QUERY = '(prefers-color-scheme: light)';

function getSystemTheme() {
    return window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
}

function ThemeProvider({ children }) {
    // What the user picked: 'light' | 'dark' | 'system'
    const [theme, setThemeState] = useState(readStoredTheme);
    // What the operating system currently uses: 'light' | 'dark'
    const [systemTheme, setSystemTheme] = useState(getSystemTheme);

    // Follow OS changes live (e.g. macOS switching to dark in the evening)
    useEffect(() => {
        const mediaQuery = window.matchMedia(LIGHT_QUERY);
        const handleChange = (event) => setSystemTheme(event.matches ? 'light' : 'dark');

        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, []);

    // Sync between browser tabs: the 'storage' event fires in OTHER tabs
    // when one tab changes localStorage (key === null means storage was cleared)
    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key === THEME_STORAGE_KEY || event.key === null) {
                setThemeState(readStoredTheme());
            }
        };

        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    // The theme actually shown on screen
    const resolvedTheme = theme === 'system' ? systemTheme : theme;

    // Animated switch; skipped automatically when the theme on <html> is already correct
    useEffect(() => {
        applyThemeWithTransition(resolvedTheme);
    }, [resolvedTheme]);

    // Stable function, so components can safely use it in effect dependencies
    const setTheme = useCallback((nextTheme) => {
        if (!THEMES.includes(nextTheme)) return;
        setThemeState(nextTheme);
        storeTheme(nextTheme);
    }, []);

    // New object only when something actually changes, so consumers don't re-render for nothing
    const value = useMemo(
        () => ({ theme, resolvedTheme, setTheme }),
        [theme, resolvedTheme, setTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export default ThemeProvider;
