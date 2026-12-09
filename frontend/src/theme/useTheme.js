import { useContext } from 'react';
import { ThemeContext } from './ThemeContext';

// Usage: const { theme, resolvedTheme, setTheme } = useTheme();
export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used inside <ThemeProvider>');
    }
    return context;
}
