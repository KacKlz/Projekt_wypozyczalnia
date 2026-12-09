// Full class names are required: Tailwind only generates classes it can find
// in the source, so dynamic names like `bg-${color}/15` would not work.
// Colors come from design tokens, so the badges work in both themes.
const colorClasses = {
    blue: { badge: 'bg-primary/15', icon: 'text-link' },
    purple: { badge: 'bg-accent/15', icon: 'text-accent-fg' },
    emerald: { badge: 'bg-success/15', icon: 'text-success-fg' },
    red: { badge: 'bg-danger/15', icon: 'text-danger-fg' },
};

// Shared layout for settings sections: icon badge, title, description and content
function SettingsCard({ id, icon: Icon, color = 'blue', title, description, danger = false, children }) {
    // Fall back to blue if an unknown color is passed, instead of crashing
    const colors = colorClasses[color] ?? colorClasses.blue;

    return (
        // scroll-mt-24 keeps the title visible below the sticky header when jumping to #id
        <section
            id={id}
            className={`scroll-mt-24 rounded-xl border p-5 md:p-8 ${danger ? 'border-danger/40 bg-danger/5' : 'border-line bg-surface shadow-card'}`}
        >
            <div className="flex items-center gap-4">
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${colors.badge}`}>
                    <Icon className={`size-5 ${colors.icon}`} aria-hidden="true" />
                </span>
                <div>
                    <h2 className={`text-lg font-semibold md:text-xl ${danger ? 'text-danger-fg' : 'text-fg'}`}>
                        {title}
                    </h2>
                    <p className="text-sm text-fg-muted">{description}</p>
                </div>
            </div>

            {children}
        </section>
    );
}

export default SettingsCard;
