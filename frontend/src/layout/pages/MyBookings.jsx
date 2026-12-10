import { useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import ModifyDatesModal from '../booking/ModifyDatesModal';

const getBookingId = (item) => String(item.id ?? item._id);

const SHORT_MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

const STATUS_SORT_ORDER = {
    upcoming: 0,
    active: 1,
    completed: 2,
    cancelled: 3
};

function parseBookingTimestamp(dateStr, defaultHour = 0, defaultMinute = 0) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const trimmed = dateStr.trim();

    const displayMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:,\s*(\d{2}):(\d{2}))?$/);
    if (displayMatch) {
        const day = Number(displayMatch[1]);
        const monthIndex = SHORT_MONTHS.findIndex(
            (m) => m.toLowerCase() === displayMatch[2].toLowerCase()
        );
        const year = Number(displayMatch[3]);
        const hour = displayMatch[4] !== undefined ? Number(displayMatch[4]) : defaultHour;
        const minute = displayMatch[5] !== undefined ? Number(displayMatch[5]) : defaultMinute;
        if (monthIndex !== -1) {
            return new Date(year, monthIndex, day, hour, minute, 0, 0).getTime();
        }
    }

    const parsedMs = Date.parse(trimmed);
    return Number.isNaN(parsedMs) ? null : parsedMs;
}

// SVG Icons
const Icons = {
    Calendar: () => (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline-block align-middle mr-1.5">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
    ),
    MapPin: () => (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline-block align-middle mr-1.5">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
        </svg>
    ),
    Search: () => (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
    ),
    Chevron: ({ open }) => (
        <span className={`inline-block transition-transform duration-200 text-[0.85rem] ${open ? 'rotate-180' : ''}`}>
            ▾
        </span>
    ),
    Car: () => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C1.4 11.2 1 11.9 1 12.7V16c0 .6.4 1 1 1h2" />
            <circle cx="7" cy="17" r="2" />
            <path d="M9 17h6" />
            <circle cx="17" cy="17" r="2" />
        </svg>
    ),
    Key: () => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m21 2-2 2m-1.5 1.5L16 7l-1.5-1.5-3 3 2 2-1.5 1.5-2-2-4 4a5 5 0 1 1-1.5-1.5l4-4-2-2 1.5-1.5 2 2 3-3-1.5-1.5L17.5 4 19 2.5z" />
        </svg>
    ),
    Clock: () => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
        </svg>
    ),
    Check: () => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
        </svg>
    )
};

// Status badge color helper (colors from design tokens, so badges work in both themes)
const getBadgeClasses = (status) => {
    switch (status) {
        case 'active':
            return 'bg-success/15 text-success-fg border border-success/30';
        case 'upcoming':
            return 'bg-primary/15 text-link border border-primary/30';
        case 'completed':
            return 'bg-fg-subtle/15 text-fg-muted border border-fg-subtle/30';
        case 'cancelled':
            return 'bg-danger/15 text-danger-fg border border-danger/30';
        default:
            return 'bg-fg-subtle/15 text-fg-muted border border-fg-subtle/30';
    }
};

const getDotClasses = (status) => {
    switch (status) {
        case 'active':
            return 'bg-success';
        case 'upcoming':
            return 'bg-primary';
        case 'completed':
            return 'bg-fg-muted';
        case 'cancelled':
            return 'bg-danger';
        default:
            return 'bg-fg-muted';
    }
};

// Stat cards config
const statCards = [
    { key: 'total', label: 'Total Orders', Icon: Icons.Car },
    { key: 'active', label: 'Active Now', Icon: Icons.Key },
    { key: 'upcoming', label: 'Upcoming', Icon: Icons.Clock },
    { key: 'completed', label: 'Completed', Icon: Icons.Check }
];

// Tab config
const tabs = [
    { key: 'all', label: 'All', stat: 'total' },
    { key: 'active', label: 'Active', stat: 'active' },
    { key: 'upcoming', label: 'Upcoming', stat: 'upcoming' },
    { key: 'completed', label: 'Completed', stat: 'completed' }
];

function MyBookings() {
    const [bookings, setBookings] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState(null);

    const [activeTab, setActiveTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedIds, setExpandedIds] = useState(new Set());
    const [notice, setNotice] = useState(null);
    const [cancellingId, setCancellingId] = useState(null);
    const [returningId, setReturningId] = useState(null);
    const [modifyingBooking, setModifyingBooking] = useState(null);

    const loadBookings = useCallback(async () => {
        try {
            const response = await fetch('/api/bookings/my', { credentials: 'include' });
            if (response.status === 401) {
                throw new Error('Please sign in to view your bookings.');
            }
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Failed to load bookings.');
            }
            const data = await response.json();
            if (!Array.isArray(data) || data.length === 0) {
                setBookings(null);
                return;
            }

            // Ukryj tylko anulowane ('cancelled') przy ładowaniu/odświeżeniu strony; zakończone ('completed') zostają widoczne do posortowania
            const visibleBookings = data.filter(
                (item) => item.status !== 'cancelled'
            );

            setBookings(visibleBookings.length > 0 ? visibleBookings : null);
        } catch (err) {
            setFetchError(err.message || 'Error connecting to the server.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const fetchBookings = useCallback(async () => {
        setIsLoading(true);
        setFetchError(null);
        await loadBookings();
    }, [loadBookings]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            await loadBookings();
            if (cancelled) return;
        })();
        return () => {
            cancelled = true;
        };
    }, [loadBookings]);

    const handleReturnBooking = async (bookingId) => {
        if (!window.confirm(`Are you sure you want to return the vehicle for reservation #${bookingId}?`)) {
            return;
        }
        setReturningId(bookingId);
        setNotice(null);
        try {
            const response = await fetch(`/api/bookings/${bookingId}/return`, {
                method: 'PATCH',
                credentials: 'include'
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Failed to return vehicle.');
            }
            // Zaktualizuj status na 'completed'
            setBookings((prev) => {
                if (!prev) return null;
                return prev.map((b) =>
                    getBookingId(b) === String(bookingId)
                        ? (data.booking || { ...b, status: 'completed', statusLabel: 'Completed' })
                        : b
                );
            });
            setNotice({ type: 'success', text: `Vehicle for reservation #${bookingId} has been successfully returned.` });
        } catch (err) {
            setNotice({ type: 'error', text: err.message || 'Failed to return vehicle.' });
        } finally {
            setReturningId(null);
        }
    };

    const handleCancelBooking = async (bookingId) => {
        if (!window.confirm(`Are you sure you want to cancel reservation #${bookingId}?`)) {
            return;
        }
        setCancellingId(bookingId);
        setNotice(null);
        try {
            const response = await fetch(`/api/bookings/${bookingId}/cancel`, {
                method: 'PATCH',
                credentials: 'include'
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Failed to cancel reservation.');
            }

            // Zostaw pozycję na ekranie — zniknie dopiero po odświeżeniu strony
            setBookings((prev) => {
                if (!prev) return null;
                return prev.map((b) =>
                    getBookingId(b) === String(bookingId)
                        ? { ...b, status: 'cancelled', statusLabel: 'Cancelled', paymentStatus: 'Refunded' }
                        : b
                );
            });
            setNotice({ type: 'success', text: `Reservation #${bookingId} has been cancelled. It will disappear after refreshing the page.` });
        } catch (err) {
            setNotice({ type: 'error', text: err.message || 'Failed to cancel reservation.' });
        } finally {
            setCancellingId(null);
        }
    };

    const handleToggleExpand = (id) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const stats = useMemo(() => {
        if (!bookings || !Array.isArray(bookings)) {
            return { total: 0, active: 0, upcoming: 0, completed: 0 };
        }
        return {
            total: bookings.filter((b) => b.status !== 'completed').length,
            active: bookings.filter((b) => b.status === 'active').length,
            upcoming: bookings.filter((b) => b.status === 'upcoming').length,
            completed: bookings.filter((b) => b.status === 'completed').length
        };
    }, [bookings]);

    const filteredBookings = useMemo(() => {
        if (!bookings || !Array.isArray(bookings)) {
            return [];
        }
        const query = searchQuery.trim().toLowerCase();
        return bookings
            .filter((b) => {
                const matchesTab = activeTab === 'all' ? b.status !== 'completed' : b.status === activeTab;
                const matchesSearch =
                    query === '' ||
                    (b.carName && b.carName.toLowerCase().includes(query)) ||
                    (b.id && String(b.id).toLowerCase().includes(query)) ||
                    (b.plate && b.plate.toLowerCase().includes(query)) ||
                    (b.pickupLocation && b.pickupLocation.toLowerCase().includes(query)) ||
                    (b.returnLocation && b.returnLocation.toLowerCase().includes(query));
                return matchesTab && matchesSearch;
            })
            .sort((a, b) => {
                const rankA = STATUS_SORT_ORDER[a.status] ?? 99;
                const rankB = STATUS_SORT_ORDER[b.status] ?? 99;
                if (rankA !== rankB) return rankA - rankB;

                const pickupA = parseBookingTimestamp(a.pickupDate, 0, 0);
                const pickupB = parseBookingTimestamp(b.pickupDate, 0, 0);

                if (a.status === 'completed' || a.status === 'cancelled') {
                    const endA = parseBookingTimestamp(a.returnDate, 23, 59) ?? pickupA ?? 0;
                    const endB = parseBookingTimestamp(b.returnDate, 23, 59) ?? pickupB ?? 0;
                    return endB - endA;
                }

                if (pickupA === null && pickupB === null) return 0;
                if (pickupA === null) return 1;
                if (pickupB === null) return -1;
                return pickupA - pickupB;
            });
    }, [bookings, activeTab, searchQuery]);

    const handleDatesUpdated = (updatedBooking) => {
        if (!updatedBooking) return;
        const updatedId = getBookingId(updatedBooking);
        setBookings((prev) => {
            if (!prev) return [updatedBooking];
            return prev.map((b) => (getBookingId(b) === updatedId ? updatedBooking : b));
        });
        setNotice({
            type: 'success',
            text: updatedBooking.status === 'active'
                ? `Rental period for #${updatedId} has been extended.`
                : `Reservation #${updatedId} dates have been updated.`
        });
    };

    const handleActionClick = (message) => {
        setNotice({ type: 'info', text: message });
    };

    return (
        <main className="w-full max-w-[1200px] mx-auto px-6 md:px-10 py-12">
            {/* Header */}
            <div className="mb-8">
                <div>
                    <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-fg">
                        My <span className="text-primary">Bookings</span>
                    </h1>
                    <p className="mt-2 text-fg-muted text-base max-w-xl">
                        Manage your active vehicle rentals, review past orders, and view documents.
                    </p>
                </div>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {statCards.map(({ key, label, Icon }) => (
                    <div key={key} className="flex items-center gap-3 bg-surface border border-line-soft rounded-xl px-5 py-4">
                        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-link shrink-0">
                            <Icon />
                        </div>
                        <div>
                            <div className="text-xl font-bold text-fg">{stats[key]}</div>
                            <div className="text-xs text-fg-muted uppercase tracking-wider">{label}</div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Notice alert */}
            {notice && (
                <div className={`flex items-center justify-between gap-3 mb-6 px-5 py-3 rounded-xl text-sm font-medium ${
                    notice.type === 'error'
                        ? 'bg-danger/10 border border-danger/30 text-danger-fg'
                        : 'bg-success/10 border border-success/30 text-success-fg'
                }`}>
                    <span>{typeof notice === 'string' ? notice : notice.text}</span>
                    <button
                        type="button"
                        className="text-current opacity-60 hover:opacity-100 transition-opacity text-lg leading-none cursor-pointer bg-transparent border-none"
                        onClick={() => setNotice(null)}
                    >
                        ✕
                    </button>
                </div>
            )}

            {/* Toolbar: Tabs & Search */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8 pb-5 border-b border-line-soft">
                <div className="flex flex-wrap gap-1.5">
                    {tabs.map(({ key, label, stat }) => (
                        <button
                            key={key}
                            type="button"
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer border-none ${
                                activeTab === key
                                    ? 'bg-primary text-on-primary shadow-md shadow-primary/25'
                                    : 'bg-fg/[0.04] text-fg-muted hover:bg-fg/[0.08] hover:text-fg'
                            }`}
                            onClick={() => setActiveTab(key)}
                        >
                            <span>{label}</span>
                            <span className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md text-xs font-bold ${
                                activeTab === key
                                    ? 'bg-on-primary/20 text-on-primary'
                                    : 'bg-fg/[0.06] text-fg-muted'
                            }`}>
                                {stats[stat]}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none">
                        <Icons.Search />
                    </span>
                    <input
                        type="text"
                        className="w-full md:w-64 pl-9 pr-9 py-2.5 rounded-lg bg-fg/[0.04] border border-line-soft text-sm text-fg placeholder:text-fg-subtle outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-colors"
                        placeholder="Search by car, city or ID..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-secondary bg-transparent border-none cursor-pointer text-sm"
                            onClick={() => setSearchQuery('')}
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* Content: Loading / Error / Cards / Empty */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-10 h-10 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
                    <p className="text-fg-muted text-sm">Loading your reservations...</p>
                </div>
            ) : fetchError ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
                    <p className="text-danger-fg text-sm">{fetchError}</p>
                    <button
                        type="button"
                        className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-hover transition-colors cursor-pointer border-none"
                        onClick={fetchBookings}
                    >
                        Retry
                    </button>
                </div>
            ) : bookings && filteredBookings.length > 0 ? (
                <div className="flex flex-col gap-5">
                    {filteredBookings.map((item) => {
                        const bookingKey = getBookingId(item);
                        const isExpanded = expandedIds.has(bookingKey);
                        const hasDetails = item.details && (
                            item.details.insurance ||
                            item.details.deposit ||
                            item.details.mileage ||
                            (Array.isArray(item.details.extras) && item.details.extras.length > 0) ||
                            item.details.support
                        );

                        return (
                            <div key={bookingKey} className="group bg-surface border border-line-soft rounded-xl shadow-sm overflow-hidden transition-all duration-200 hover:shadow-card hover:border-line">
                                {/* Card header */}
                                <div className="flex items-center justify-between px-5 py-3.5 border-b border-fg/[0.06] bg-fg/[0.02]">
                                    <div className="flex items-center gap-3">
                                        <span className="text-sm font-bold text-fg font-mono">#{item.id ?? item._id}</span>
                                        {item.createdAt && (
                                            <span className="text-xs text-fg-subtle">Booked on {item.createdAt}</span>
                                        )}
                                    </div>
                                    {item.status && (
                                        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${getBadgeClasses(item.status)}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${getDotClasses(item.status)}`} />
                                            <span>{item.statusLabel || item.status}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Main card content */}
                                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] lg:grid-cols-[280px_1fr_200px] gap-6 p-5 items-center">
                                    {/* Vehicle info */}
                                    <div className="flex flex-col gap-3">
                                        <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-xl border border-line-soft bg-gradient-to-br from-slate-800 to-slate-900">
                                            <div className="flex items-center justify-center text-slate-500/60">
                                                <Icons.Car />
                                            </div>
                                            {item.image && (
                                                <img
                                                    src={item.image}
                                                    alt={item.carName || 'Vehicle'}
                                                    loading="lazy"
                                                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                                />
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <h3 className="text-base font-bold text-fg leading-tight">{item.carName || 'Vehicle'}</h3>
                                            {(item.category || item.plate) && (
                                                <span className="text-xs text-fg-muted capitalize">
                                                    {[item.category, item.plate].filter(Boolean).join(' • ')}
                                                </span>
                                            )}
                                            {Array.isArray(item.specs) && item.specs.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 mt-1">
                                                    {item.specs.map((spec, idx) => (
                                                        <span
                                                            key={idx}
                                                            className="inline-block px-2 py-0.5 rounded-md bg-fg/[0.05] text-[0.7rem] text-fg-muted border border-fg/[0.06]"
                                                        >
                                                            {spec}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Itinerary */}
                                    {item.status !== 'completed' ? (
                                        <div className="flex flex-col gap-3 justify-center">
                                            {(item.pickupDate || item.pickupLocation) && (
                                                <div className="flex flex-col gap-0.5">
                                                    <span className="text-[0.65rem] uppercase tracking-widest text-fg-subtle font-semibold">Pick-up</span>
                                                    {item.pickupDate && (
                                                        <span className="flex items-center text-sm text-fg-secondary">
                                                            <Icons.Calendar />
                                                            {item.pickupDate}
                                                        </span>
                                                    )}
                                                    {item.pickupLocation && (
                                                        <span className="flex items-center text-xs text-fg-muted">
                                                            <Icons.MapPin />
                                                            {item.pickupLocation}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {item.duration && (
                                                <div className="self-start px-2.5 py-1 rounded-md bg-primary/10 text-link text-xs font-semibold">
                                                    Rental duration: {item.duration}
                                                </div>
                                            )}

                                            {(item.returnDate || item.returnLocation) && (
                                                <div className="flex flex-col gap-0.5">
                                                    <span className="text-[0.65rem] uppercase tracking-widest text-fg-subtle font-semibold">Drop-off</span>
                                                    {item.returnDate && (
                                                        <span className="flex items-center text-sm text-fg-secondary">
                                                            <Icons.Calendar />
                                                            {item.returnDate}
                                                        </span>
                                                    )}
                                                    {item.returnLocation && (
                                                        <span className="flex items-center text-xs text-fg-muted">
                                                            <Icons.MapPin />
                                                            {item.returnLocation}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-2 justify-center">
                                            {item.duration && (
                                                <div className="self-start px-2.5 py-1 rounded-md bg-primary/10 text-link text-xs font-semibold">
                                                    Rental duration: {item.duration}
                                                </div>
                                            )}
                                            <span className="text-xs text-fg-muted">
                                                This reservation has been completed.
                                            </span>
                                        </div>
                                    )}

                                    {/* Pricing */}
                                    <div className="flex flex-row items-center gap-3 md:col-span-2 lg:col-span-1 lg:flex-col lg:items-end lg:justify-center">
                                        {item.dailyRate && (
                                            <span className="text-xs text-fg-muted">{item.dailyRate} / day</span>
                                        )}
                                        {item.totalPrice && (
                                            <div className="text-xl font-extrabold text-fg">{item.totalPrice}</div>
                                        )}
                                        {item.paymentStatus && (
                                            <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold ${
                                                item.status === 'cancelled'
                                                    ? 'bg-warning/10 text-warning-fg'
                                                    : 'bg-success/10 text-success-fg'
                                            }`}>
                                                {item.paymentStatus}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-fg/[0.06] bg-fg/[0.015]">
                                    {hasDetails ? (
                                        <button
                                            type="button"
                                            className="flex items-center gap-1.5 text-sm text-fg-muted hover:text-link transition-colors bg-transparent border-none cursor-pointer font-medium"
                                            onClick={() => handleToggleExpand(bookingKey)}
                                        >
                                            <span>{isExpanded ? 'Hide details' : 'View details'}</span>
                                            <Icons.Chevron open={isExpanded} />
                                        </button>
                                    ) : <div />}

                                    <div className="flex items-center gap-2 flex-wrap justify-end">
                                        {item.status === 'active' && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-hover transition-colors cursor-pointer border-none disabled:opacity-50 disabled:cursor-not-allowed"
                                                    disabled={returningId === bookingKey}
                                                    onClick={() => handleReturnBooking(bookingKey)}
                                                >
                                                    {returningId === bookingKey ? 'Returning...' : 'Return vehicle'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="px-4 py-2 rounded-lg bg-fg/[0.06] text-fg-secondary text-sm font-semibold hover:bg-fg/[0.1] transition-colors cursor-pointer border border-line-soft"
                                                    onClick={() => setModifyingBooking(item)}
                                                >
                                                    Extend rental
                                                </button>
                                            </>
                                        )}

                                        {item.status === 'upcoming' && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="px-4 py-2 rounded-lg bg-danger/15 text-danger-fg text-sm font-semibold hover:bg-danger/25 transition-colors cursor-pointer border border-danger/30 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    disabled={cancellingId === bookingKey}
                                                    onClick={() => handleCancelBooking(bookingKey)}
                                                >
                                                    {cancellingId === bookingKey ? 'Cancelling...' : 'Cancel'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-hover transition-colors cursor-pointer border-none"
                                                    onClick={() => setModifyingBooking(item)}
                                                >
                                                    Modify dates
                                                </button>
                                            </>
                                        )}

                                        {item.status === 'cancelled' && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="px-4 py-2 rounded-lg bg-fg/[0.06] text-fg-secondary text-sm font-semibold hover:bg-fg/[0.1] transition-colors cursor-pointer border border-line-soft"
                                                    onClick={() => handleActionClick(`Refund receipt for #${bookingKey} downloaded.`)}
                                                >
                                                    Receipt
                                                </button>
                                                <Link
                                                    to="/fleet"
                                                    className="inline-block px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-hover transition-colors no-underline"
                                                >
                                                    Browse fleet
                                                </Link>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Expandable details */}
                                {isExpanded && hasDetails && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 px-5 py-5 border-t border-fg/[0.06] bg-canvas">
                                        {(item.details.insurance || item.details.deposit) && (
                                            <div>
                                                <h4 className="text-xs uppercase tracking-widest text-fg-subtle font-semibold mb-2">Insurance</h4>
                                                {item.details.insurance && <p className="text-sm text-fg-secondary">{item.details.insurance}</p>}
                                                {item.details.deposit && (
                                                    <p className="text-xs text-fg-subtle mt-1">
                                                        Deposit: <strong className="text-fg-muted">{item.details.deposit}</strong>
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        {item.details.mileage && (
                                            <div>
                                                <h4 className="text-xs uppercase tracking-widest text-fg-subtle font-semibold mb-2">Mileage policy</h4>
                                                <p className="text-sm text-fg-secondary">{item.details.mileage}</p>
                                            </div>
                                        )}

                                        {Array.isArray(item.details.extras) && item.details.extras.length > 0 && (
                                            <div>
                                                <h4 className="text-xs uppercase tracking-widest text-fg-subtle font-semibold mb-2">Included options</h4>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {item.details.extras.map((extra, idx) => (
                                                        <span key={idx} className="px-2 py-0.5 rounded-md bg-fg/[0.05] text-xs text-fg-muted border border-fg/[0.06]">
                                                            {extra}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {item.details.support && (
                                            <div>
                                                <h4 className="text-xs uppercase tracking-widest text-fg-subtle font-semibold mb-2">Emergency contact</h4>
                                                <p className="text-sm text-fg-secondary">{item.details.support}</p>
                                                <p className="text-xs text-fg-subtle mt-1">
                                                    Questions?{' '}
                                                    <Link to="/contact" className="text-primary hover:text-link transition-colors">
                                                        Contact support
                                                    </Link>
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* Empty state */
                <div className="flex flex-col items-center justify-center py-20 gap-5 text-center">
                    <div className="flex items-center justify-center w-16 h-16 rounded-full bg-fg/[0.04] border border-line-soft text-fg-subtle">
                        <Icons.Car />
                    </div>
                    <h3 className="text-lg font-bold text-fg">No bookings yet</h3>
                    <p className="text-sm text-fg-muted max-w-md">
                        {searchQuery
                            ? `No reservation matches your search "${searchQuery}".`
                            : "You don't have any bookings in our database yet. Choose a car from our fleet and hit the road!"}
                    </p>
                    <div>
                        <Link
                            to="/fleet"
                            className="inline-block px-6 py-3 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-hover transition-colors no-underline shadow-lg shadow-primary/25"
                        >
                            Book a car now
                        </Link>
                    </div>
                </div>
            )}

            {modifyingBooking && (
                <ModifyDatesModal
                    booking={modifyingBooking}
                    onClose={() => setModifyingBooking(null)}
                    onUpdated={handleDatesUpdated}
                />
            )}
        </main>
    );
}

export default MyBookings;