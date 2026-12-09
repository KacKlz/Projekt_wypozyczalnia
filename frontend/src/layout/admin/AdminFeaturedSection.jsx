import { useState, useEffect } from 'react';
import { Star } from 'lucide-react';

// Controls the "Featured cars" section on the home page:
// the whole section can be turned on or off, and each car can be marked as featured.
// Styled like the Settings cards; colors come from design tokens, so it works in both themes.
function AdminFeaturedSection({ cars, onToggleCar }) {
    const [isEnabled, setIsEnabled] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    // Load the current on/off state once, when the panel opens
    useEffect(() => {
        fetch('/api/featured')
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => {
                if (data) {
                    setIsEnabled(data.enabled);
                }
            })
            .catch(() => setError('No connection to the server!'));
    }, []);

    const handleToggleSection = async () => {
        setError('');
        setIsSaving(true);

        try {
            const response = await fetch('/api/featured', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled: !isEnabled })
            });
            const data = await response.json();

            if (!response.ok) {
                setError(data.message);
                return;
            }

            setIsEnabled(data.enabled);
        } catch {
            setError('No connection to the server!');
        } finally {
            setIsSaving(false);
        }
    };

    const featuredCount = cars.filter((car) => car.is_featured).length;

    return (
        <section className="mt-8 rounded-xl border border-line bg-surface p-5 shadow-card md:p-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-warning/15">
                        <Star className="size-5 text-warning-fg" aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-fg md:text-xl">
                            Featured cars
                            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-link">
                                {featuredCount} selected
                            </span>
                        </h3>
                        <p className="text-sm text-fg-muted">Pick the cars shown on the home page.</p>
                    </div>
                </div>

                {/* Switch for the whole section */}
                <button
                    type="button"
                    role="switch"
                    aria-checked={isEnabled}
                    disabled={isSaving}
                    onClick={handleToggleSection}
                    className="flex cursor-pointer items-center gap-3 self-start rounded-full border border-line bg-surface-alt py-2 pr-2 pl-4 text-sm font-medium text-fg-secondary transition hover:border-fg/20 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60 md:self-auto"
                >
                    {isEnabled ? 'Shown on home page' : 'Hidden on home page'}
                    <span
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${isEnabled ? 'bg-primary' : 'bg-line-emphasis'}`}
                    >
                        <span
                            className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${isEnabled ? 'translate-x-5' : ''}`}
                        ></span>
                    </span>
                </button>
            </div>

            {error && <div className="message-error mt-6">{error}</div>}

            {!isEnabled && (
                <p className="mt-6 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-fg">
                    The section is turned off, so the home page does not show it. Your selection below is kept.
                </p>
            )}

            {cars.length === 0 ? (
                <p className="mt-6 text-sm text-fg-muted">No cars in the fleet yet.</p>
            ) : (
                <div className={`mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isEnabled ? '' : 'opacity-60'}`}>
                    {cars.map((car) => (
                        // The checkbox is visually hidden (sr-only), the label is styled with has-checked
                        <label
                            key={car._id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-surface-alt p-4 transition hover:border-fg/20 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-primary"
                        >
                            <input
                                type="checkbox"
                                checked={Boolean(car.is_featured)}
                                onChange={() => onToggleCar(car)}
                                className="sr-only"
                            />
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-hover">
                                <Star
                                    className={`size-4 ${car.is_featured ? 'fill-warning text-warning' : 'text-fg-subtle'}`}
                                    aria-hidden="true"
                                />
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-fg">
                                    {car.make} {car.model}
                                </span>
                                <span className="block text-xs text-fg-muted">
                                    {car.fuel_type} · {car.daily_rate} PLN / day
                                </span>
                            </span>
                        </label>
                    ))}
                </div>
            )}
        </section>
    );
}

export default AdminFeaturedSection;
