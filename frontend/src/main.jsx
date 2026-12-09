import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import ThemeProvider from './theme/ThemeProvider.jsx';
import RouteTransitions from './navigation/RouteTransitions.jsx';
import './tailwind.css';
import './App.css';
import './styles/responsive/responsive.css';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        {/* ThemeProvider wraps everything, so any component can call useTheme() */}
        <ThemeProvider>
            <BrowserRouter>
                {/* Animates page changes; must be inside the router (uses useLocation) */}
                <RouteTransitions>
                    <App />
                </RouteTransitions>
            </BrowserRouter>
        </ThemeProvider>
    </React.StrictMode>
);
