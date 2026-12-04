import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import logoImage from './assets/CarLogo.png';
import UserMenu from './layout/header/UserMenu';
import { NAV_ITEMS, isNavItemVisible } from './navigation/navItems';

function Header({ user, onLogout }) {
    const { pathname } = useLocation();

    // Path on which the mobile menu was opened.
    // The menu is open only on that path, so it closes automatically after navigation.
    const [openedAt, setOpenedAt] = useState(null);
    const isNavOpen = openedAt === pathname;
    // Forget the stale path after navigating away, so the menu won't reopen on return
    if (openedAt !== null && !isNavOpen) {
        setOpenedAt(null);
    }

    const navRef = useRef(null);
    const toggleRef = useRef(null);
    const indicatorRef = useRef(null);

    const closeNav = () => setOpenedAt(null);
    const toggleNav = () =>
        setOpenedAt((path) => (path === pathname ? null : pathname));

    // Close the menu on outside click or Escape key
    useEffect(() => {
        if (!isNavOpen) return;

        const handleClickOutside = (event) => {
            const clickedToggle = toggleRef.current?.contains(event.target);
            const clickedNav = navRef.current?.contains(event.target);

            if (!clickedToggle && !clickedNav) {
                setOpenedAt(null);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setOpenedAt(null);
                toggleRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isNavOpen]);

    // Close the menu when any link inside it is clicked (also the current route)
    const handleNavClick = (event) => {
        if (event.target.closest('a')) {
            closeNav();
        }
    };

    // Desktop: one sliding underline under the menu, moved to the active link.
    // Moving one small element with a CSS transition is smooth in every browser (also Safari).
    useLayoutEffect(() => {
        const nav = navRef.current;
        const indicator = indicatorRef.current;
        if (!nav || !indicator) return;

        const moveIndicator = () => {
            const activeLink = nav.querySelector('.nav-link.active');

            // Page outside the menu (e.g. Settings), or mobile layout where the underline is display: none.
            // Marking it hidden makes it reappear in place (no slide-in) when the desktop layout returns.
            if (!activeLink || getComputedStyle(indicator).display === 'none') {
                indicator.style.opacity = '0';
                return;
            }

            // Hidden before (first load, back from Settings, links changed after login):
            // jump straight under the link and only fade in, instead of sliding in from the side
            const wasHidden = indicator.style.opacity !== '1';
            if (wasHidden) {
                indicator.classList.remove('is-ready');
            }

            indicator.style.width = `${activeLink.offsetWidth}px`;
            indicator.style.transform = `translateX(${activeLink.offsetLeft}px)`;

            if (wasHidden) {
                // Make the browser apply the new position before transitions are turned back on
                indicator.getBoundingClientRect();
                indicator.classList.add('is-ready');
            }

            indicator.style.opacity = '1';
        };

        moveIndicator();

        // Recalculate when the menu size changes (window resize, fonts loaded, links shown/hidden)
        const observer = new ResizeObserver(moveIndicator);
        observer.observe(nav);

        return () => observer.disconnect();
    }, [pathname, user]);

    // Links visible for the current user, in menu order (see navigation/navItems.js)
    const visibleNavItems = NAV_ITEMS.filter((item) => isNavItemVisible(item, user));

    return (
        <header className="header-bar">
            <div className="logo-container">
                <Link to="/" onClick={closeNav}>
                    <img
                        src={logoImage}
                        alt="Car Rental Logo"
                        className="logo-image"
                    />
                </Link>
                <h1 className="title-text">Cars-rent.pl</h1>
            </div>

            <button
                type="button"
                ref={toggleRef}
                className={`nav-toggle${isNavOpen ? ' open' : ''}`}
                onClick={toggleNav}
                aria-label="Menu"
                aria-expanded={isNavOpen}
                aria-controls="main-nav"
            >
                <span className="nav-toggle-bar"></span>
                <span className="nav-toggle-bar"></span>
                <span className="nav-toggle-bar"></span>
            </button>

            <nav
                id="main-nav"
                ref={navRef}
                className={`nav-menu${isNavOpen ? ' open' : ''}`}
                onClick={handleNavClick}
            >
                {visibleNavItems.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.end} className="nav-link">
                        {item.label}
                    </NavLink>
                ))}

                {/* Sliding underline (desktop), positioned by the effect above */}
                <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
            </nav>

            {user && (
                <div className="header-actions">
                    <Link to="/fleet" className="btn-header" onClick={closeNav}>
                        Book now
                    </Link>
                    <UserMenu user={user} onLogout={onLogout} />
                </div>
            )}
        </header>
    );
}

export default Header;
