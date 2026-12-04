/*
 * Shared wrapper for the View Transitions API.
 * Marks <html> with data-vt="<kind>" (plus optional extra data attributes)
 * for the duration of the transition, so CSS can style theme and page
 * transitions separately (e.g. :root[data-vt="theme"]::view-transition-old(root)).
 */

// Each call gets a new id, so a finished older transition
// never removes the attributes of a newer one
let currentId = 0;
let currentAttrNames = [];

function clearAttributes(root) {
    delete root.dataset.vt;
    for (const name of currentAttrNames) {
        delete root.dataset[name];
    }
    currentAttrNames = [];
}

// attrs uses camelCase keys: { navDir: 'forward' } -> data-nav-dir="forward"
export function startTypedTransition(kind, update, attrs = {}) {
    const root = document.documentElement;
    const id = ++currentId;

    // A new transition skips the previous one - drop its attributes first
    clearAttributes(root);

    root.dataset.vt = kind;
    for (const [name, value] of Object.entries(attrs)) {
        root.dataset[name] = value;
    }
    currentAttrNames = Object.keys(attrs);

    const transition = document.startViewTransition(update);

    // then(cleanup, cleanup) instead of finally(): finally() returns a new promise that would
    // re-throw an error from the update callback as "Uncaught (in promise)"
    const cleanup = () => {
        if (id === currentId) clearAttributes(root);
    };
    transition.finished.then(cleanup, cleanup);

    return transition;
}
