import { useEffect, useState } from 'react';
import { ThemeContext } from './ThemeContext';
import { THEMES, readStoredTheme, storeTheme, applyTheme } from './themeStorage';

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

    // The theme actually shown on screen
    const resolvedTheme = theme === 'system' ? systemTheme : theme;

    useEffect(() => {
        applyTheme(resolvedTheme);
    }, [resolvedTheme]);

    function setTheme(nextTheme) {
        if (!THEMES.includes(nextTheme)) return;
        setThemeState(nextTheme);
        storeTheme(nextTheme);
    }

    return (
        <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export default ThemeProvider;
