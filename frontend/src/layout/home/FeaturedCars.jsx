import { useState, useEffect } from 'react';
import { Link } from 'react-router';

// "Featured cars" section on the home page.
// Admins choose the cars and can hide the whole section in the admin panel.
function FeaturedCars() {
    const [cars, setCars] = useState([]);

    useEffect(() => {
        fetch('/api/featured')
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => setCars(data && data.enabled ? data.cars : []))
            .catch(() => setCars([]));
    }, []);

    // Nothing to show: the section is off, no car is featured, or the server did not answer
    if (cars.length === 0) {
        return null;
    }

    return (
        <section className="mx-auto w-full max-w-6xl px-6 pb-16">
            <h2 className="mb-6 text-2xl font-bold text-fg">Featured cars</h2>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {cars.map((car) => (
                    <article
                        key={car._id}
                        className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-alt transition hover:border-primary/40"
                    >
                        <div className="flex h-32 items-start justify-between bg-gradient-to-br from-surface-hover to-header-solid p-4">
                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                    car.is_rented
                                        ? 'bg-warning/15 text-warning-fg'
                                        : 'bg-success/15 text-success-fg'
                                }`}
                            >
                                {car.is_rented ? 'Rented' : 'Available'}
                            </span>
                            <span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
                                {car.fuel_type}
                            </span>
                        </div>

                        <div className="flex flex-1 flex-col p-5">
                            <h3 className="text-lg font-bold text-fg">
                                {car.make} {car.model}
                            </h3>

                            <p className="mt-1.5 text-xs text-fg-muted">
                                {car.fuel_type} · {car.doors} doors · {car.avg_fuel_consumption} L/100km
                            </p>

                            <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                                <span className="text-lg font-bold text-fg">
                                    {car.daily_rate} PLN{' '}
                                    <span className="text-xs font-normal text-fg-muted">/ day</span>
                                </span>

                                <Link
                                    to="/fleet"
                                    className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary no-underline transition hover:bg-primary-hover"
                                >
                                    See in fleet
                                </Link>
                            </div>
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
}

export default FeaturedCars;
