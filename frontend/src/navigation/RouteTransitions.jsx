import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Route, Routes, useLocation, useNavigationType } from 'react-router';
import { startTypedTransition } from '../utils/viewTransition';
import { getNavDirection } from './navItems';

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/*
 * Animates page changes with the View Transitions API.
 *
 * The app renders `shownLocation` instead of the real location. When the real
 * location changes, the browser snapshots the old page, we swap shownLocation
 * inside the transition (flushSync), and the browser animates old -> new.
 * Works for every kind of navigation: links, navigate(), back/forward.
 *
 * Styles: styles/navigation/page-transition.css (only active with data-vt="nav").
 */
function RouteTransitions({ children }) {
    const location = useLocation();
    const navigationType = useNavigationType();
    const [shownLocation, setShownLocation] = useState(location);

    const hasChanged = location.key !== shownLocation.key;
    const shouldAnimate =
        hasChanged &&
        // Same page (e.g. #anchor links) - no animation
        location.pathname !== shownLocation.pathname &&
        // Redirects (<Navigate replace>) - no animation
        navigationType !== 'REPLACE' &&
        typeof document.startViewTransition === 'function' &&
        !prefersReducedMotion();

    // No animation needed: show the new location right away (adjusting state during render)
    if (hasChanged && !shouldAnimate) {
        setShownLocation(location);
    }

    // 'forward' | 'back' | 'fade' - based on the menu order in navItems.js
    const navDirection = shouldAnimate
        ? getNavDirection(shownLocation.pathname, location.pathname)
        : null;

    useLayoutEffect(() => {
        if (!shouldAnimate) return;

        startTypedTransition(
            'nav',
            () => {
                // flushSync: the new page must be in the DOM before the browser takes the "after" snapshot
                flushSync(() => setShownLocation(location));
            },
            // Becomes data-nav-dir on <html>, read by page-transition.css
            { navDir: navDirection }
        );
    }, [shouldAnimate, location, navDirection]);

    // Scroll to the top after clicking a link (PUSH). Back/forward (POP) keeps the browser's behavior.
    // Layout effect runs inside flushSync, so the "after" snapshot is already scrolled to the top.
    const lastPathnameRef = useRef(shownLocation.pathname);
    useLayoutEffect(() => {
        if (lastPathnameRef.current === shownLocation.pathname) return;
        lastPathnameRef.current = shownLocation.pathname;

        if (navigationType === 'PUSH') {
            window.scrollTo(0, 0);
        }
    }, [shownLocation.pathname, navigationType]);

    // Everything inside (Header, NavLink "active", App routes) sees shownLocation via useLocation().
    // Note: inside this tree useNavigationType() always returns "POP" - read it here, not in pages.
    return (
        <Routes location={shownLocation}>
            <Route path="*" element={children} />
        </Routes>
    );
}

export default RouteTransitions;
