import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import ThemeProvider from './theme/ThemeProvider.jsx';
import './tailwind.css';
import './App.css';
import './styles/responsive/responsive.css';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        {/* ThemeProvider wraps everything, so any component can call useTheme() */}
        <ThemeProvider>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </ThemeProvider>
    </React.StrictMode>
);
