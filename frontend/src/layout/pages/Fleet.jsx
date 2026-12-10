import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import BookingModal from '../booking/BookingModal';

const API_URL = '/api/vehicles';
const SEARCH_STORAGE_KEY = 'fleet_booking_search_state_v1';


const ITEMS_PER_PAGE = 6;
const BODY_TYPES = ['Hatchback', 'Sedan', 'Liftback'];
const PICKUP_LOCATIONS = [
    'Any',
    'Warsaw',
    'Krakow',
    'Gdansk',
    'Wroclaw',
];
const CITY_DISTRICTS = {
    Warsaw: [
        'City Center (Złota 44)',
        'Chopin Airport (WAW)',
    ],
    Krakow: [
        'City Center',
        'Balice Airport (KRK)',
    ],
    Gdansk: [
        'City Center',
        'Lech Walesa Airport (GDN)',
    ],
    Wroclaw: [
        'City Center',
        'Strachowice Airport (WRO)',
    ],
};

function readSavedSearchState() {
    try {
        const raw = sessionStorage.getItem(SEARCH_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.activeBookingSearch) return null;
        return parsed;
    } catch {
        return null;
    }
}

function Fleet() {
    const savedSearch = useMemo(() => readSavedSearchState(), []);

    const [sortBy, setSortBy] = useState('price-asc');
    const [searchQuery, setSearchQuery] = useState('');
    const [vehicles, setVehicles] = useState(() =>
        Array.isArray(savedSearch?.vehicles) ? savedSearch.vehicles : []
    );
    const [loading, setLoading] = useState(!savedSearch);
    const [error, setError] = useState('');
    const [bookingNotice, setBookingNotice] = useState(null);
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    // Stan wyszukiwarki w sekcji hero (miasto + dzielnica/rejon + daty)
    const [pickupLocation, setPickupLocation] = useState(
        savedSearch?.pickupLocation || PICKUP_LOCATIONS[0]
    );
    const [pickupDistrict, setPickupDistrict] = useState(
        savedSearch?.pickupDistrict || ''
    );
    const [pickupDate, setPickupDate] = useState(savedSearch?.pickupDate || '');
    const [returnDate, setReturnDate] = useState(savedSearch?.returnDate || '');
    const [searchError, setSearchError] = useState('');
    const [activeBookingSearch, setActiveBookingSearch] = useState(
        savedSearch?.activeBookingSearch || null
    );

    // Stan roboczy (to, co użytkownik aktualnie ustawia w panelu)
    const [draftBodyTypes, setDraftBodyTypes] = useState([]);
    const [draftDoors, setDraftDoors] = useState('');
    const [draftTransmission, setDraftTransmission] = useState('');
    const [draftFuelType, setDraftFuelType] = useState('');
    const [draftMaxPrice, setDraftMaxPrice] = useState(500);

    // Stan zatwierdzony (aktywny po kliknięciu "Apply filters")
    const [appliedFilters, setAppliedFilters] = useState({
        bodyTypes: [],
        doors: '',
        transmission: '',
        fuelType: '',
        maxPrice: 500,
    });

    const todayISO = useMemo(() => new Date().toISOString().split('T')[0], []);
    const availableDistricts = CITY_DISTRICTS[pickupLocation] || [];

    // Unikalne liczby drzwi występujące aktualnie w bazie (posortowane rosnąco)
    const availableDoors = useMemo(() => {
        const uniqueDoors = new Set(
            vehicles
                .map((v) => Number(v.doors))
                .filter((doors) => Number.isFinite(doors) && doors > 0)
        );
        return [...uniqueDoors].sort((a, b) => a - b);
    }, [vehicles]);

    // Wyliczamy maksymalną cenę na podstawie pobranych aut (domyślnie min. 500)
    const highestVehiclePrice = useMemo(() => {
        if (vehicles.length === 0) return 500;
        const max = Math.max(...vehicles.map((v) => Number(v.daily_rate) || 0));
        return Math.max(100, Math.ceil(max / 50) * 50);
    }, [vehicles]);

    const fetchAllVehicles = useCallback(async (signal) => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch(API_URL, { signal });
            if (!response.ok) {
                throw new Error('Failed to load vehicles');
            }
            const data = await response.json();
            const list = Array.isArray(data) ? data : [];
            setVehicles(list);
            setCurrentPage(1);

            if (list.length > 0) {
                const max = Math.max(...list.map((v) => Number(v.daily_rate) || 0));
                const roundedMax = Math.max(100, Math.ceil(max / 50) * 50);
                setDraftMaxPrice(roundedMax);
                setAppliedFilters((prev) => ({ ...prev, maxPrice: roundedMax }));
            }
        } catch (err) {
            if (err.name !== 'AbortError') {
                setError('Could not load vehicles from the server.');
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (savedSearch?.activeBookingSearch) {
            if (Array.isArray(savedSearch.vehicles) && savedSearch.vehicles.length > 0) {
                const max = Math.max(
                    ...savedSearch.vehicles.map((v) => Number(v.daily_rate) || 0)
                );
                const roundedMax = Math.max(100, Math.ceil(max / 50) * 50);
                setDraftMaxPrice(roundedMax);
                setAppliedFilters((prev) => ({ ...prev, maxPrice: roundedMax }));
            }
            return;
        }

        const controller = new AbortController();
        fetchAllVehicles(controller.signal);
        return () => controller.abort();
    }, [fetchAllVehicles, savedSearch]);

    const handleCityChange = (e) => {
        const nextCity = e.target.value;
        setPickupLocation(nextCity);
        setPickupDistrict('');
    };

    const handleHeroSearch = async (e) => {
        e.preventDefault();
        setSearchError('');

        if (pickupDate && returnDate && returnDate < pickupDate) {
            setSearchError('Return date cannot be earlier than pickup date.');
            return;
        }

        if ((pickupDate && !returnDate) || (!pickupDate && returnDate)) {
            setSearchError('Please select both pickup and return dates.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const params = new URLSearchParams();
            if (pickupLocation && pickupLocation !== 'Any') {
                params.set('city', pickupLocation);
            }
            if (pickupDistrict) {
                params.set('district', pickupDistrict);
            }
            if (pickupDate) {
                params.set('pickupDate', pickupDate);
            }
            if (returnDate) {
                params.set('returnDate', returnDate);
            }

            const queryString = params.toString();
            const searchUrl = queryString ? `${API_URL}/search?${queryString}` : API_URL;
            const response = await fetch(searchUrl);

            if (!response.ok) {
                throw new Error('Search failed');
            }

            const data = await response.json();
            const list = Array.isArray(data) ? data : [];
            setVehicles(list);

            let rentalDays = null;
            if (pickupDate && returnDate) {
                const diffMs = new Date(returnDate) - new Date(pickupDate);
                rentalDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
            }

            const nextSearch = {
                location: pickupLocation,
                district: pickupDistrict,
                pickupDate,
                returnDate,
                rentalDays,
            };

            setActiveBookingSearch(nextSearch);
            setCurrentPage(1);

            try {
                sessionStorage.setItem(
                    SEARCH_STORAGE_KEY,
                    JSON.stringify({
                        pickupLocation,
                        pickupDistrict,
                        pickupDate,
                        returnDate,
                        activeBookingSearch: nextSearch,
                        vehicles: list,
                    })
                );
            } catch {
                // Ignorujemy błąd zapisu w sessionStorage
            }

            document.getElementById('fleet-section')?.scrollIntoView({ behavior: 'smooth' });
        } catch (err) {
            console.error('Hero search error:', err);
            setError('Could not search available vehicles.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetSearchForm = async () => {
        setPickupLocation(PICKUP_LOCATIONS[0]);
        setPickupDistrict('');
        setPickupDate('');
        setReturnDate('');
        setSearchError('');

        try {
            sessionStorage.removeItem(SEARCH_STORAGE_KEY);
        } catch {
            // Ignorujemy błąd usuwania z sessionStorage
        }

        if (activeBookingSearch) {
            setActiveBookingSearch(null);
            await fetchAllVehicles();
        }
    };

    const handleClearBookingSearch = async () => {
        setActiveBookingSearch(null);
        try {
            sessionStorage.removeItem(SEARCH_STORAGE_KEY);
        } catch {
            // Ignorujemy błąd usuwania z sessionStorage
        }
        await fetchAllVehicles();
    };

    const handleBookVehicle = (vehicle) => {
        if (vehicle.is_rented) return;
        setBookingNotice(null);
        setSelectedVehicle(vehicle);
    };

    const handleVehicleBooked = (updatedVehicle, booking) => {
        const bookedId =
            updatedVehicle?._id ??
            updatedVehicle?.id ??
            selectedVehicle?._id ??
            selectedVehicle?.id;

        setVehicles((prev) => {
            const nextList = prev.map((item) => {
                const itemId = item._id ?? item.id;

                return itemId === bookedId
                    ? { ...item, ...(updatedVehicle || {}), is_rented: true }
                    : item;
            });

            if (activeBookingSearch) {
                try {
                    sessionStorage.setItem(
                        SEARCH_STORAGE_KEY,
                        JSON.stringify({
                            pickupLocation,
                            pickupDistrict,
                            pickupDate,
                            returnDate,
                            activeBookingSearch,
                            vehicles: nextList,
                        })
                    );
                } catch {
                    // Ignorujemy błąd zapisu w sessionStorage
                }
            }

            return nextList;
        });

        const carLabel =
            booking?.carName ||
            (selectedVehicle
                ? `${selectedVehicle.make} ${selectedVehicle.model}`
                : 'Vehicle');

        const dateRange =
            booking?.pickupDate && booking?.returnDate
                ? ` (${booking.pickupDate} – ${booking.returnDate})`
                : '';

        const emailNotice = updatedVehicle?.emailSent
            ? ' A confirmation has been sent to your email.'
            : '';

        setBookingNotice({
            type: 'success',
            text: `${carLabel} has been booked${dateRange}!${emailNotice}`,
        });
    };

    const handleBodyTypeToggle = (type) => {
        setDraftBodyTypes((prev) =>
            prev.includes(type)
                ? prev.filter((item) => item !== type)
                : [...prev, type]
        );
    };

    const handleApplyFilters = (e) => {
        e.preventDefault();
        setAppliedFilters({
            bodyTypes: draftBodyTypes,
            doors: draftDoors,
            transmission: draftTransmission,
            fuelType: draftFuelType,
            maxPrice: draftMaxPrice,
        });
        setCurrentPage(1);
    };

    const handleResetFilters = () => {
        setDraftBodyTypes([]);
        setDraftDoors('');
        setDraftTransmission('');
        setDraftFuelType('');
        setDraftMaxPrice(highestVehiclePrice);
        setAppliedFilters({
            bodyTypes: [],
            doors: '',
            transmission: '',
            fuelType: '',
            maxPrice: highestVehiclePrice,
        });
        setCurrentPage(1);
    };

    const filteredVehicles = useMemo(() => {
        const normalizedQuery = searchQuery.trim().toLowerCase();

        return vehicles.filter((vehicle) => {
            const searchableText = [
                vehicle.make,
                vehicle.model,
                vehicle.generation,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            const searchMatch =
                !normalizedQuery || searchableText.includes(normalizedQuery);

            const bodyTypeMatch =
                appliedFilters.bodyTypes.length === 0 ||
                appliedFilters.bodyTypes.some(
                    (type) => type.toLowerCase() === String(vehicle.body_type || '').toLowerCase()
                );

            const doorsMatch =
                !appliedFilters.doors ||
                Number(vehicle.doors) === Number(appliedFilters.doors);

            const transmissionMatch =
                !appliedFilters.transmission ||
                String(vehicle.transmission || '').toLowerCase() ===
                    appliedFilters.transmission.toLowerCase();

            const fuelTypeMatch =
                !appliedFilters.fuelType ||
                String(vehicle.fuel_type || '').toLowerCase() ===
                    appliedFilters.fuelType.toLowerCase();

            const priceMatch = Number(vehicle.daily_rate) <= appliedFilters.maxPrice;

            return (
                searchMatch &&
                bodyTypeMatch &&
                doorsMatch &&
                transmissionMatch &&
                fuelTypeMatch &&
                priceMatch
            );
        });
    }, [vehicles, searchQuery, appliedFilters]);

    const sortedVehicles = useMemo(() => {
        return [...filteredVehicles].sort((a, b) => {
            if (sortBy === 'price-asc') {
                return Number(a.daily_rate) - Number(b.daily_rate);
            }
            if (sortBy === 'price-desc') {
                return Number(b.daily_rate) - Number(a.daily_rate);
            }
            if (sortBy === 'name-asc') {
                const nameA = `${a.make} ${a.model}`.toLowerCase();
                const nameB = `${b.make} ${b.model}`.toLowerCase();
                return nameA.localeCompare(nameB);
            }
            return 0;
        });
    }, [filteredVehicles, sortBy]);

    const totalPages = Math.max(1, Math.ceil(sortedVehicles.length / ITEMS_PER_PAGE));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
    const paginatedVehicles = sortedVehicles.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    const handlePageChange = (page) => {
        setCurrentPage(page);
        document.getElementById('fleet-section')?.scrollIntoView({ behavior: 'smooth' });
    };

    // Colors come from design tokens (styles/theme/tokens.css), so the page works in both themes
    return (
        <main className="mx-auto max-w-6xl px-6 py-10 text-fg">
            <section className="grid grid-cols-1 items-center gap-10 pb-16 lg:grid-cols-2">
                <div className="space-y-5">
                    <span className="inline-block text-xs font-semibold tracking-[0.2em] text-link uppercase">
                        PREMIUM CAR RENTAL
                    </span>

                    <h1 className="text-4xl leading-tight font-bold tracking-tight text-fg sm:text-5xl">
                        Find the perfect car
                        <br />
                        for your journey
                    </h1>

                    <p className="max-w-lg text-base leading-relaxed text-fg-muted">
                        Browse our fleet and choose a vehicle tailored to
                        your travel needs.
                    </p>

                    <div className="flex flex-wrap gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() =>
                                document
                                    .getElementById('fleet-section')
                                    ?.scrollIntoView({ behavior: 'smooth' })
                            }
                            className="cursor-pointer rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
                        >
                            Book Now
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                document
                                    .getElementById('fleet-section')
                                    ?.scrollIntoView({ behavior: 'smooth' })
                            }
                            className="cursor-pointer rounded-xl border border-line-emphasis bg-header-solid/80 px-5 py-3 text-sm font-semibold text-fg transition hover:border-fg-subtle hover:bg-surface-hover"
                        >
                            View Fleet
                        </button>
                    </div>
                </div>

                {/* Formularz wyszukiwania pojazdu */}
                <form
                    onSubmit={handleHeroSearch}
                    className="rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-xl sm:p-7"
                >
                    <div className="mb-5 flex items-center justify-between">
                        <h2 className="text-xl font-bold text-white">
                            Find a car
                        </h2>
                        <button
                            type="button"
                            onClick={handleResetSearchForm}
                            className="cursor-pointer text-xs font-medium text-slate-400 transition hover:text-white"
                        >
                            Reset
                        </button>
                    </div>

                    <div>
                        <div>
                            <label
                                htmlFor="pickup-location"
                                className="mb-2 block text-xs font-semibold text-slate-300"
                            >
                                Select city
                            </label>
                            <select
                                id="pickup-location"
                                value={pickupLocation}
                                onChange={handleCityChange}
                                className="w-full cursor-pointer rounded-xl border border-slate-700 bg-[#0b1220] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-blue-500"
                            >
                                {PICKUP_LOCATIONS.map((loc) => (
                                    <option key={loc} value={loc}>
                                        {loc}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Płynnie rozwijane pole wyboru dzielnicy/rejonu */}
                        <div
                            className={`grid transition-all duration-300 ease-out ${
                                availableDistricts.length > 0
                                    ? 'mt-4 grid-rows-[1fr] opacity-100'
                                    : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                            }`}
                        >
                            <div className="overflow-hidden">
                                <label
                                    htmlFor="pickup-district"
                                    className="mb-2 block text-xs font-semibold text-slate-300"
                                >
                                    Select district
                                </label>
                                <select
                                    id="pickup-district"
                                    value={pickupDistrict}
                                    onChange={(e) => setPickupDistrict(e.target.value)}
                                    disabled={availableDistricts.length === 0}
                                    className="w-full cursor-pointer rounded-xl border border-slate-700 bg-[#0b1220] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-blue-500"
                                >
                                    <option value="">Any</option>
                                    {availableDistricts.map((district) => (
                                        <option key={district} value={district}>
                                            {district}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="pickup-date"
                                    className="mb-2 block text-xs font-semibold text-slate-300"
                                >
                                    Pickup date
                                </label>
                                <input
                                    id="pickup-date"
                                    type="date"
                                    min={todayISO}
                                    value={pickupDate}
                                    onChange={(e) => {
                                        const nextPickup = e.target.value;
                                        setPickupDate(nextPickup);
                                        if (returnDate && nextPickup && returnDate < nextPickup) {
                                            setReturnDate(nextPickup);
                                        }
                                    }}
                                    className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="return-date"
                                    className="mb-2 block text-xs font-semibold text-slate-300"
                                >
                                    Return date
                                </label>
                                <input
                                    id="return-date"
                                    type="date"
                                    min={pickupDate || todayISO}
                                    value={returnDate}
                                    onChange={(e) => setReturnDate(e.target.value)}
                                    className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-blue-500"
                                />
                            </div>
                        </div>

                        {searchError && (
                            <p className="mt-3 text-xs font-medium text-red-400">
                                {searchError}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="mt-5 w-full cursor-pointer rounded-xl bg-blue-500 py-3 text-sm font-semibold text-white transition hover:bg-blue-400"
                        >
                            Search available cars
                        </button>
                    </div>
                </form>
            </section>

            <section id="fleet-section" className="pt-4">
                <div className="mb-6">
                    <h2 className="text-2xl font-bold text-fg">Our Fleet</h2>
                    <p className="mt-1 text-sm text-fg-muted">
                        Browse our range of vehicles available for rental.
                    </p>
                </div>

                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#111827] px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium text-slate-300">
                            {loading
                                ? 'Loading vehicles...'
                                : `Found ${sortedVehicles.length} vehicles`}
                        </span>

                        {activeBookingSearch && (
                            <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-white">
                                Available in {activeBookingSearch.location}
                                {activeBookingSearch.district &&
                                    ` · ${activeBookingSearch.district}`}
                                {activeBookingSearch.rentalDays &&
                                    ` · ${activeBookingSearch.rentalDays} ${
                                        activeBookingSearch.rentalDays === 1 ? 'day' : 'days'
                                    }`}
                                <button
                                    type="button"
                                    onClick={handleClearBookingSearch}
                                    className="cursor-pointer font-semibold text-blue-400 hover:underline"
                                >
                                    Show all
                                </button>
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        <div className="relative">
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                                placeholder="Search make or model..."
                                aria-label="Search vehicle by make or model"
                                className="w-56 rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-1.5 pr-7 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-blue-500 sm:w-64"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery('');
                                        setCurrentPage(1);
                                    }}
                                    aria-label="Clear search"
                                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-xs text-slate-400 hover:text-white"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2.5">
                            <label
                                htmlFor="fleet-sort-select"
                                className="text-xs font-medium text-slate-400"
                            >
                                Sort by
                            </label>
                            <select
                                id="fleet-sort-select"
                                value={sortBy}
                                onChange={(e) => {
                                    setSortBy(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-1.5 text-sm text-white outline-none transition focus:border-blue-500"
                            >
                                <option value="price-asc">Price: low to high</option>
                                <option value="price-desc">Price: high to low</option>
                                <option value="name-asc">Name: A to Z</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[260px_1fr]">
                    <form
                        onSubmit={handleApplyFilters}
                        className="rounded-2xl border border-white/10 bg-[#111827] p-5"
                    >
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-white">
                                Filters
                            </h3>
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="cursor-pointer text-xs font-medium text-slate-400 transition hover:text-white"
                            >
                                Reset
                            </button>
                        </div>

                        {/* Body type - Checkboxy */}
                        <div className="mb-5">
                            <p className="mb-2.5 text-sm font-medium text-white">
                                Body type
                            </p>
                            <div className="space-y-2">
                                {BODY_TYPES.map((type) => {
                                    const checked = draftBodyTypes.includes(type);
                                    return (
                                        <label
                                            key={type}
                                            className="group flex cursor-pointer items-center gap-2.5 text-sm text-slate-300 transition hover:text-white"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => handleBodyTypeToggle(type)}
                                                className="peer sr-only"
                                            />
                                            <span
                                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                                    checked
                                                        ? 'border-blue-500 bg-blue-500 text-white'
                                                        : 'border-slate-600 bg-[#0b1220] group-hover:border-blue-400'
                                                }`}
                                            >
                                                {checked && (
                                                    <svg
                                                        viewBox="0 0 12 12"
                                                        className="h-3 w-3 fill-none stroke-current stroke-2"
                                                        aria-hidden="true"
                                                    >
                                                        <path
                                                            d="M2.5 6.2L4.8 8.5L9.5 3.5"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                )}
                                            </span>
                                            <span>{type}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Doors - Lista rozwijana tylko z liczb drzwi obecnych w bazie */}
                        <div className="mb-5">
                            <label
                                htmlFor="doors-filter"
                                className="mb-2 block text-sm font-medium text-white"
                            >
                                Doors
                            </label>

                            <select
                                id="doors-filter"
                                value={draftDoors}
                                onChange={(e) => setDraftDoors(e.target.value)}
                                className="w-full cursor-pointer rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 text-sm text-white outline-none transition focus:border-blue-500"
                            >
                                <option value="">Any</option>
                                {availableDoors.map((doorsCount) => (
                                    <option key={doorsCount} value={doorsCount}>
                                        {doorsCount} doors
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Transmission - Radio buttony */}
                        <div className="mb-5">
                            <p className="mb-2.5 text-sm font-medium text-white">
                                Transmission
                            </p>
                            <div className="space-y-2">
                                {[
                                    { label: 'Any', value: '' },
                                    { label: 'Automatic', value: 'Automatic' },
                                    { label: 'Manual', value: 'Manual' },
                                ].map((option) => {
                                    const selected = draftTransmission === option.value;
                                    return (
                                        <label
                                            key={option.label}
                                            className="group flex cursor-pointer items-center gap-2.5 text-sm text-slate-300 transition hover:text-white"
                                        >
                                            <input
                                                type="radio"
                                                name="transmission"
                                                value={option.value}
                                                checked={selected}
                                                onChange={(e) => setDraftTransmission(e.target.value)}
                                                className="peer sr-only"
                                            />
                                            <span
                                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                                                    selected
                                                        ? 'border-blue-500 bg-[#0b1220]'
                                                        : 'border-slate-600 bg-[#0b1220] group-hover:border-blue-400'
                                                }`}
                                            >
                                                {selected && (
                                                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                                                )}
                                            </span>
                                            <span>{option.label}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Fuel type - Select */}
                        <div className="mb-5">
                            <label
                                htmlFor="fuel-filter"
                                className="mb-2 block text-sm font-medium text-white"
                            >
                                Fuel type
                            </label>

                            <select
                                id="fuel-filter"
                                value={draftFuelType}
                                onChange={(e) => setDraftFuelType(e.target.value)}
                                className="w-full cursor-pointer rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 text-sm text-white outline-none transition focus:border-blue-500"
                            >
                                <option value="">All</option>
                                <option value="Petrol">Petrol</option>
                                <option value="Diesel">Diesel</option>
                                <option value="Hybrid">Hybrid</option>
                            </select>
                        </div>

                        {/* Max price - Suwak */}
                        <div className="mb-6">
                            <div className="mb-2 flex items-center justify-between text-sm">
                                <span className="font-medium text-white">
                                    Max price/day:
                                </span>
                                <span className="font-semibold text-white">
                                    {draftMaxPrice} PLN
                                </span>
                            </div>

                            <input
                                type="range"
                                min="20"
                                max={highestVehiclePrice}
                                step="10"
                                value={draftMaxPrice}
                                onChange={(e) => setDraftMaxPrice(Number(e.target.value))}
                                className="w-full cursor-pointer accent-blue-500"
                            />
                        </div>

                        {/* Przycisk Apply */}
                        <button
                            type="submit"
                            className="w-full cursor-pointer rounded-xl bg-blue-500 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-400"
                        >
                            Apply filters
                        </button>
                    </form>

                    <div className="min-w-0">
                        {bookingNotice && (
                            <div
                                role={bookingNotice.type === 'error' ? 'alert' : 'status'}
                                className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
                                    bookingNotice.type === 'error'
                                        ? 'border-danger/30 bg-danger/10 text-danger-fg'
                                        : 'border-success/30 bg-success/10 text-success-fg'
                                }`}
                            >
                                <span>
                                    {bookingNotice.text}
                                    {bookingNotice.type === 'success' && (
                                        <>
                                            {' '}
                                            <Link to="/my-bookings" className="font-semibold underline">
                                                See my bookings
                                            </Link>
                                        </>
                                    )}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setBookingNotice(null)}
                                    aria-label="Dismiss notification"
                                    className="cursor-pointer bg-transparent text-base leading-none text-current opacity-70 transition hover:opacity-100"
                                >
                                    ✕
                                </button>
                            </div>
                        )}

                        {error && (
                            <div className="rounded-2xl border border-danger/30 bg-danger/10 p-6 text-center text-sm text-danger-fg">
                                {error}
                            </div>
                        )}

                        {!loading && !error && sortedVehicles.length === 0 && (
                            <div className="rounded-2xl border border-white/10 bg-[#111827] p-8 text-center text-sm text-slate-400">
                                No vehicles match your filters.
                            </div>
                        )}

                        {!loading && !error && sortedVehicles.length > 0 && (
                            <>
                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                                    {paginatedVehicles.map((vehicle) => {
                                        const vehicleId = vehicle._id ?? vehicle.id;
                                        const isUnavailable = Boolean(vehicle.is_rented);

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
                                                            {vehicle.is_rented
                                                                ? 'Unavailable'
                                                                : 'Book'}
                                                        </button>
                                                    </div>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>

                                {totalPages > 1 && (
                                    <nav
                                        className="mt-8 flex flex-wrap items-center justify-center gap-2"
                                        aria-label="Fleet pagination"
                                    >
                                        <button
                                            type="button"
                                            disabled={safePage === 1}
                                            onClick={() => handlePageChange(safePage - 1)}
                                            className="cursor-pointer rounded-lg border border-line-emphasis bg-surface-alt px-3.5 py-2 text-xs font-semibold text-fg transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            Prev
                                        </button>

                                        {Array.from({ length: totalPages }, (_, index) => {
                                            const pageNumber = index + 1;
                                            return (
                                                <button
                                                    key={pageNumber}
                                                    type="button"
                                                    onClick={() => handlePageChange(pageNumber)}
                                                    className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                                                        safePage === pageNumber
                                                            ? 'bg-primary text-on-primary'
                                                            : 'border border-line-emphasis bg-surface-alt text-fg hover:bg-surface-hover'
                                                    }`}
                                                >
                                                    {pageNumber}
                                                </button>
                                            );
                                        })}

                                        <button
                                            type="button"
                                            disabled={safePage === totalPages}
                                            onClick={() => handlePageChange(safePage + 1)}
                                            className="cursor-pointer rounded-lg border border-line-emphasis bg-surface-alt px-3.5 py-2 text-xs font-semibold text-fg transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            Next
                                        </button>
                                    </nav>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </section>

            {selectedVehicle && (
                <BookingModal
                    key={selectedVehicle._id ?? selectedVehicle.id}
                    vehicle={selectedVehicle}
                    initialPickupDate={pickupDate}
                    initialReturnDate={returnDate}
                    initialLocation={
                        pickupLocation !== 'Any'
                            ? [pickupLocation, pickupDistrict].filter(Boolean).join(' ')
                            : ''
                    }
                    onClose={() => setSelectedVehicle(null)}
                    onBooked={handleVehicleBooked}
                />
            )}
        </main>
    );
}

export default Fleet;
