import { useState, useEffect } from 'react';
import { Link } from 'react-router';

// "Featured cars" section on the home page.
// Admins choose the cars and can hide the whole section in the admin panel.
function FeaturedCars() {
    const [cars, setCars] = useState([]);
    // Id of the car being booked right now, to show "Booking..." on its button
    const [bookingId, setBookingId] = useState(null);
    // { type: 'success' | 'error', text: string } or null
    const [notice, setNotice] = useState(null);

    useEffect(() => {
        fetch('/api/featured')
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => setCars(data && data.enabled ? data.cars : []))
            .catch(() => setCars([]));
    }, []);

    // Books the car right away, the same way as the Book button on the fleet page
    const handleBook = async (car) => {
        if (car.is_rented || bookingId) {
            return;
        }

        setBookingId(car._id);
        setNotice(null);

        try {
            const response = await fetch(`/api/vehicles/${car._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_rented: true })
            });
            const data = await response.json().catch(() => null);

            if (!response.ok) {
                setNotice({ type: 'error', text: data?.message || 'Could not book the car.' });
                return;
            }

            setCars((currentCars) => currentCars.map((item) => (
                item._id === car._id ? { ...item, is_rented: true } : item
            )));
            setNotice({ type: 'success', text: `${car.make} ${car.model} is booked!` });
        } catch {
            setNotice({ type: 'error', text: 'No connection to the server!' });
        } finally {
            setBookingId(null);
        }
    };

    // Nothing to show: the section is off, no car is featured, or the server did not answer
    if (cars.length === 0) {
        return null;
    }

    return (
        // Same column and side padding as the header (--content-width), so the edges line up
        <section className="mx-auto w-full max-w-(--content-width) px-4 pb-16 md:px-6 lg:px-10">
            <h2 className="mb-6 text-2xl font-bold text-fg">Featured cars</h2>

            {notice && (
                <div
                    role={notice.type === 'error' ? 'alert' : 'status'}
                    className={`mb-6 rounded-2xl border p-4 text-center text-sm ${
                        notice.type === 'error'
                            ? 'border-danger/30 bg-danger/10 text-danger-fg'
                            : 'border-success/30 bg-success/10 text-success-fg'
                    }`}
                >
                    {notice.text}
                    {notice.type === 'success' && (
                        <>
                            {' '}
                            <Link to="/my-bookings" className="font-semibold underline">
                                See my bookings
                            </Link>
                        </>
                    )}
                </div>
            )}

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

                                <button
                                    type="button"
                                    disabled={car.is_rented || bookingId !== null}
                                    onClick={() => handleBook(car)}
                                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                        car.is_rented
                                            ? 'cursor-not-allowed bg-surface-hover text-fg-subtle'
                                            : 'cursor-pointer bg-primary text-on-primary hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60'
                                    }`}
                                >
                                    {bookingId === car._id
                                        ? 'Booking...'
                                        : car.is_rented
                                            ? 'Unavailable'
                                            : 'Book now'}
                                </button>
                            </div>
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
}

export default FeaturedCars;
