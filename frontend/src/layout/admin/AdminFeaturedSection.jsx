import { useState, useEffect } from 'react';

// Controls the "Featured cars" section on the home page:
// the whole section can be turned on or off, and each car can be marked as featured.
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
        <section className="!mb-8 !p-7 bg-surface border border-line rounded-xl shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-4 !mb-5">
                <div>
                    <h3 className="!mb-1 text-[1.15rem] font-bold text-fg">Featured cars on the home page</h3>
                    <p className="text-[0.875rem] text-fg-muted">
                        {featuredCount === 1 ? '1 car is featured' : `${featuredCount} cars are featured`}
                        {!isEnabled && ' (the section is hidden)'}
                    </p>
                </div>

                <button
                    type="button"
                    role="switch"
                    aria-checked={isEnabled}
                    disabled={isSaving}
                    onClick={handleToggleSection}
                    className={`!px-5 !py-2 border rounded-lg text-[0.875rem] font-semibold cursor-pointer transition-colors duration-200 disabled:cursor-wait disabled:opacity-60 ${
                        isEnabled
                            ? 'bg-success/15 border-success text-success-fg hover:bg-success/30'
                            : 'bg-overlay border-line-emphasis text-fg-muted hover:text-fg'
                    }`}
                >
                    {isEnabled ? 'Section: On' : 'Section: Off'}
                </button>
            </div>

            {error && <div className="message-error">{error}</div>}

            {cars.length === 0 ? (
                <p className="text-[0.875rem] text-fg-muted">No cars in the fleet yet.</p>
            ) : (
                <div className={`grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-5 gap-y-1 ${isEnabled ? '' : 'opacity-60'}`}>
                    {cars.map((car) => (
                        <label
                            key={car._id}
                            className="flex items-center gap-[0.6rem] !py-2 text-[0.875rem] font-semibold text-fg-secondary cursor-pointer"
                        >
                            <input
                                type="checkbox"
                                checked={Boolean(car.is_featured)}
                                onChange={() => onToggleCar(car)}
                                className="w-[1.1rem] h-[1.1rem] accent-primary cursor-pointer"
                            />
                            {car.make} {car.model}
                        </label>
                    ))}
                </div>
            )}
        </section>
    );
}

export default AdminFeaturedSection;
