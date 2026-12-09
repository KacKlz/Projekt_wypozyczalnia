import { createContext } from 'react';

// Kept in its own file so ThemeProvider.jsx exports only a component
// (required by Vite Fast Refresh / ESLint react-refresh rule)
export const ThemeContext = createContext(null);
