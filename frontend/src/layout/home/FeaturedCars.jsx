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

    // Books the car right away, the same way as the Book button on the fleet page.
    // Named like in Fleet.jsx, because the copied card calls handleBookVehicle(vehicle).
    const handleBookVehicle = async (car) => {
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

            {/* Card markup copied 1:1 from the fleet page (Fleet.jsx, Mateusz) so both pages show the same tiles */}
            {/* 4 tiles per row on desktop, each 16rem wide like a fleet tile, so the car image fills the tile */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[repeat(4,16rem)]">
                {cars.map((vehicle) => {
                    const vehicleId = vehicle._id ?? vehicle.id;
                    const isBookingThis = bookingId === vehicleId;
                    const isUnavailable = Boolean(vehicle.is_rented) || isBookingThis;

                    return (
                        <article
                            key={vehicleId}
                            className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-alt transition hover:border-primary/40"
                        >
                            <div className="overflow-hidden">
                                <div className="flex items-center justify-between bg-gradient-to-r from-slate-800 to-slate-700 px-4 py-2">
                                    <span
                                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            vehicle.is_rented
                                                ? 'bg-amber-600/80 text-white'
                                                : 'bg-emerald-600/80 text-white'
                                        }`}
                                    >
                                        {vehicle.is_rented ? 'Rented' : 'Available'}
                                    </span>

                                    <span className="rounded-full bg-black/40 px-2.5 py-1 text-xs font-semibold text-white uppercase">
                                        {vehicle.fuel_type}
                                    </span>
                                </div>

                                <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
                                    {vehicle.image_url && (
                                        <img
                                            src={vehicle.image_url}
                                            alt={`${vehicle.make} ${vehicle.model}`}
                                            loading="lazy"
                                            onError={(e) => {
                                                e.currentTarget.style.display = 'none';
                                            }}
                                            className="h-full w-full scale-110 object-contain"
                                        />
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-1 flex-col p-5">
                                <h3 className="text-lg font-bold text-fg">
                                    {vehicle.make} {vehicle.model}
                                    {vehicle.generation && (
                                        <span className="ml-2 text-sm font-medium text-slate-400">
                                            ({vehicle.generation})
                                        </span>
                                    )}
                                </h3>

                                <p className="mt-1.5 text-xs text-slate-400">
                                    {vehicle.transmission} · {vehicle.fuel_type} · {vehicle.body_type}
                                    <br />
                                    {vehicle.year} · {vehicle.doors} doors · {vehicle.avg_fuel_consumption} L/100km
                                </p>

                                <p className="mt-2 text-xs text-fg-muted">
                                    Mileage: {vehicle.mileage?.toLocaleString()} km
                                </p>

                                <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                                    <span className="text-lg font-bold text-fg">
                                        {vehicle.daily_rate} PLN{' '}
                                        <span className="text-xs font-normal text-fg-muted">
                                            / day
                                        </span>
                                    </span>

                                    <button
                                        type="button"
                                        disabled={isUnavailable}
                                        onClick={() => handleBookVehicle(vehicle)}
                                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                            isUnavailable
                                                ? 'cursor-not-allowed bg-surface-hover text-fg-subtle'
                                                : 'cursor-pointer bg-primary text-on-primary hover:bg-primary-hover'
                                        }`}
                                    >
                                        {isBookingThis
                                            ? 'Booking...'
                                            : vehicle.is_rented
                                                ? 'Unavailable'
                                                : 'Book'}
                                    </button>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}

export default FeaturedCars;
