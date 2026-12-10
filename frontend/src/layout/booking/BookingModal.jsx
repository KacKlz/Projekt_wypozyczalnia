import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Calendar, ChevronLeft, ChevronRight, Clock, MapPin, X } from 'lucide-react';
import BookingCustomerForm from './BookingCustomerForm';
import {
    sanitizeBookingInput,
    validateBookingCustomerForm,
    validateBookingField,
} from './bookingValidation';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const TIME_SLOTS = [
    '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];
const LOCATION_OPTIONS = [
    'Warsaw City Center (Złota 44)',
    'Warsaw Chopin Airport (WAW)',
    'Krakow City Center',
    'Krakow Balice Airport (KRK)',
    'Gdansk City Center',
    'Gdansk Lech Walesa Airport (GDN)',
    'Wroclaw City Center',
    'Wroclaw Strachowice Airport (WRO)',
];
const MS_PER_DAY = 1000 * 60 * 60 * 24;

function toISODate(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
}

function getTodayLocalISO() {
    const now = new Date();
    return toISODate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseISODate(iso) {
    if (!iso || typeof iso !== 'string') return null;
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const [year, month, day] = parts;
    return {
        year,
        monthIndex: month - 1,
        day,
        utcMs: Date.UTC(year, month - 1, day),
    };
}

function formatDisplayDate(iso) {
    const parsed = parseISODate(iso);
    if (!parsed) return null;
    return `${String(parsed.day).padStart(2, '0')} ${SHORT_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

function resolveInitialLocation(locationHint) {
    if (!locationHint) return LOCATION_OPTIONS[0];
    const normalized = locationHint.toLowerCase();
    const matched = LOCATION_OPTIONS.find((opt) => opt.toLowerCase().includes(normalized));
    return matched || LOCATION_OPTIONS[0];
}

function BookingModal({
    vehicle,
    initialPickupDate = '',
    initialReturnDate = '',
    initialLocation = '',
    onClose,
    onBooked,
}) {
    const todayISO = useMemo(() => getTodayLocalISO(), []);
    const todayParsed = useMemo(() => parseISODate(todayISO), [todayISO]);

    const validInitialStart =
        initialPickupDate && initialPickupDate >= todayISO ? initialPickupDate : '';
    const validInitialEnd =
        validInitialStart && initialReturnDate && initialReturnDate >= validInitialStart
            ? initialReturnDate
            : '';

    const initialViewDate = parseISODate(validInitialStart) || todayParsed;

    const [viewYear, setViewYear] = useState(initialViewDate.year);
    const [viewMonth, setViewMonth] = useState(initialViewDate.monthIndex);
    const [startDate, setStartDate] = useState(validInitialStart);
    const [endDate, setEndDate] = useState(validInitialEnd);
    const [hoveredDate, setHoveredDate] = useState('');

    const [pickupTime, setPickupTime] = useState('10:00');
    const [returnTime, setReturnTime] = useState('18:00');

    const defaultLoc = resolveInitialLocation(initialLocation);
    const [pickupLocation, setPickupLocation] = useState(defaultLoc);
    const [returnLocation, setReturnLocation] = useState(defaultLoc);

    const [customerDetails, setCustomerDetails] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        driverLicenseNumber: '',
        dateOfBirth: '',
        streetAddress: '',
        city: '',
        postalCode: '',
        notes: '',
    });

    const [customerErrors, setCustomerErrors] = useState({});
    const [touchedFields, setTouchedFields] = useState({});

    const handleCustomerDetailChange = (field, value) => {
        const sanitized = sanitizeBookingInput(value);
        setCustomerDetails((prev) => ({ ...prev, [field]: sanitized }));
        setError('');

        if (touchedFields[field] || customerErrors[field]) {
            const fieldError = validateBookingField(field, sanitized);
            setCustomerErrors((prev) => {
                if (!fieldError) {
                    const next = { ...prev };
                    delete next[field];
                    return next;
                }
                return { ...prev, [field]: fieldError };
            });
        }
    };

    const handleCustomerDetailBlur = (field) => {
        setTouchedFields((prev) => ({ ...prev, [field]: true }));
        const fieldError = validateBookingField(field, customerDetails[field]);
        setCustomerErrors((prev) => {
            if (!fieldError) {
                const next = { ...prev };
                delete next[field];
                return next;
            }
            return { ...prev, [field]: fieldError };
        });
    };

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [requiresAuth, setRequiresAuth] = useState(false);

    // Lock body scroll and listen for Escape key while modal is open
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !isSubmitting) {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isSubmitting, onClose]);

    const canGoPrevMonth =
        viewYear > todayParsed.year ||
        (viewYear === todayParsed.year && viewMonth > todayParsed.monthIndex);

    const handlePrevMonth = () => {
        if (!canGoPrevMonth) return;
        if (viewMonth === 0) {
            setViewYear((y) => y - 1);
            setViewMonth(11);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const handleNextMonth = () => {
        if (viewMonth === 11) {
            setViewYear((y) => y + 1);
            setViewMonth(0);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    // Build calendar cells for current month (Monday-first grid)
    const calendarCells = useMemo(() => {
        const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
        // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
        const leadingBlanks = (firstDayOfMonth.getDay() + 6) % 7;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

        const cells = [];
        for (let i = 0; i < leadingBlanks; i++) {
            cells.push(null);
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const iso = toISODate(viewYear, viewMonth, day);
            cells.push({
                day,
                iso,
                isPast: iso < todayISO,
                isToday: iso === todayISO,
            });
        }
        return cells;
    }, [viewYear, viewMonth, todayISO]);

    const handleDayClick = (iso) => {
        if (iso < todayISO || isSubmitting) return;
        setError('');
        setRequiresAuth(false);

        if (!startDate || (startDate && endDate)) {
            setStartDate(iso);
            setEndDate('');
            return;
        }

        if (iso < startDate) {
            setStartDate(iso);
            setEndDate('');
            return;
        }

        setEndDate(iso);
    };

    const rentalSummary = useMemo(() => {
        if (!startDate || !endDate) return null;
        const parsedStart = parseISODate(startDate);
        const parsedEnd = parseISODate(endDate);
        if (!parsedStart || !parsedEnd) return null;

        const diffDays = Math.round((parsedEnd.utcMs - parsedStart.utcMs) / MS_PER_DAY);
        const days = Math.max(1, diffDays);
        const dailyRate = Number(vehicle.daily_rate) || 0;
        return {
            days,
            totalPrice: days * dailyRate,
        };
    }, [startDate, endDate, vehicle.daily_rate]);

    const isSameDayInvalidTime =
        Boolean(startDate && endDate && startDate === endDate && returnTime <= pickupTime);

    const handleConfirm = async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        if (!startDate || !endDate) {
            setError('Please select both pick-up and return dates on the calendar.');
            return;
        }

        if (isSameDayInvalidTime) {
            setError('Return time must be later than pick-up time for a same-day rental.');
            return;
        }

        const { isValid, errors } = validateBookingCustomerForm(customerDetails);
        if (!isValid) {
            setCustomerErrors(errors);
            setTouchedFields(
                Object.keys(customerDetails).reduce((acc, key) => ({ ...acc, [key]: true }), {})
            );
            setError('Please fix the highlighted driver & contact details before confirming.');
            return;
        }

        const vehicleId = vehicle._id ?? vehicle.id;
        setIsSubmitting(true);
        setError('');
        setRequiresAuth(false);

        try {
            const response = await fetch(`/api/vehicles/${vehicleId}`, {
                method: 'PATCH',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pickupDate: startDate,
                    returnDate: endDate,
                    pickupTime,
                    returnTime,
                    pickupLocation,
                    returnLocation,
                    customerDetails,
                }),
            });

            const data = await response.json().catch(() => null);

            if (response.status === 401) {
                setRequiresAuth(true);
                setError('Please sign in to complete your booking.');
                return;
            }

            if (!response.ok) {
                setError(data?.message || 'Could not reserve the vehicle.');
                return;
            }

            onBooked(data, data?.booking || null);
            onClose();
        } catch {
            setError('No connection to the server. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const previewEnd = !endDate && startDate && hoveredDate && hoveredDate >= startDate ? hoveredDate : endDate;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-modal-title"
            onClick={(e) => {
                if (e.target === e.currentTarget && !isSubmitting) {
                    onClose();
                }
            }}
        >
            <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-line-soft bg-surface-alt px-6 py-4">
                    <div className="flex items-center gap-4 min-w-0">
                        {vehicle.image_url && (
                            <div className="hidden h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line-soft bg-gradient-to-br from-slate-800 to-slate-900 sm:flex">
                                <img
                                    src={vehicle.image_url}
                                    alt={`${vehicle.make} ${vehicle.model}`}
                                    className="h-full w-full object-contain p-1"
                                    onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                    }}
                                />
                            </div>
                        )}
                        <div className="min-w-0">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-link uppercase">
                                <Calendar className="h-3.5 w-3.5" />
                                Select rental dates
                            </span>
                            <h2
                                id="booking-modal-title"
                                className="truncate text-lg font-bold text-fg sm:text-xl"
                            >
                                {vehicle.make} {vehicle.model}
                                {vehicle.generation && (
                                    <span className="ml-1.5 text-sm font-medium text-fg-muted">
                                        ({vehicle.generation})
                                    </span>
                                )}
                            </h2>
                            <p className="text-xs text-fg-muted">
                                {[vehicle.transmission, vehicle.fuel_type, `${vehicle.daily_rate} PLN / day`]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label="Close booking dialog"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line-soft bg-overlay text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Scrollable Body */}
                <form onSubmit={handleConfirm} className="flex flex-1 flex-col overflow-y-auto">
                    <div className="space-y-5 p-6">
                        {/* Selected Date Range Preview */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div
                                className={`rounded-xl border px-4 py-3 transition ${
                                    !startDate
                                        ? 'border-primary/50 bg-primary/5'
                                        : 'border-line-soft bg-field'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-[0.7rem] font-semibold tracking-wider text-fg-subtle uppercase">
                                        Pick-up date
                                    </span>
                                    {startDate && (
                                        <span className="text-[0.7rem] font-medium text-link">
                                            Selected
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <span
                                        className={`text-sm font-semibold ${
                                            startDate ? 'text-fg' : 'text-fg-subtle'
                                        }`}
                                    >
                                        {formatDisplayDate(startDate) || 'Choose on calendar'}
                                    </span>
                                    <label className="flex items-center gap-1 text-xs text-fg-muted">
                                        <Clock className="h-3.5 w-3.5 text-fg-subtle" />
                                        <select
                                            aria-label="Pick-up time"
                                            value={pickupTime}
                                            onChange={(e) => {
                                                setPickupTime(e.target.value);
                                                setError('');
                                            }}
                                            className="cursor-pointer rounded-md border border-line-soft bg-surface px-1.5 py-0.5 text-xs font-medium text-fg outline-none focus:border-primary"
                                        >
                                            {TIME_SLOTS.map((slot) => (
                                                <option key={slot} value={slot}>
                                                    {slot}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                            </div>

                            <div
                                className={`rounded-xl border px-4 py-3 transition ${
                                    startDate && !endDate
                                        ? 'border-primary/50 bg-primary/5'
                                        : 'border-line-soft bg-field'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-[0.7rem] font-semibold tracking-wider text-fg-subtle uppercase">
                                        Return date
                                    </span>
                                    {endDate && (
                                        <span className="text-[0.7rem] font-medium text-link">
                                            Selected
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <span
                                        className={`text-sm font-semibold ${
                                            endDate ? 'text-fg' : 'text-fg-subtle'
                                        }`}
                                    >
                                        {formatDisplayDate(endDate) || 'Choose on calendar'}
                                    </span>
                                    <label className="flex items-center gap-1 text-xs text-fg-muted">
                                        <Clock className="h-3.5 w-3.5 text-fg-subtle" />
                                        <select
                                            aria-label="Return time"
                                            value={returnTime}
                                            onChange={(e) => {
                                                setReturnTime(e.target.value);
                                                setError('');
                                            }}
                                            className="cursor-pointer rounded-md border border-line-soft bg-surface px-1.5 py-0.5 text-xs font-medium text-fg outline-none focus:border-primary"
                                        >
                                            {TIME_SLOTS.map((slot) => (
                                                <option key={slot} value={slot}>
                                                    {slot}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                            </div>
                        </div>

                        {/* Interactive Calendar */}
                        <div className="rounded-2xl border border-line-soft bg-field p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={handlePrevMonth}
                                    disabled={!canGoPrevMonth}
                                    aria-label="Previous month"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line-soft bg-surface text-fg transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>

                                <div className="text-sm font-bold text-fg">
                                    {MONTH_NAMES[viewMonth]} {viewYear}
                                </div>

                                <button
                                    type="button"
                                    onClick={handleNextMonth}
                                    aria-label="Next month"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line-soft bg-surface text-fg transition hover:bg-surface-hover"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Weekday headers */}
                            <div className="mb-1.5 grid grid-cols-7 text-center">
                                {WEEKDAYS.map((weekday) => (
                                    <span
                                        key={weekday}
                                        className="py-1 text-[0.7rem] font-semibold tracking-wider text-fg-subtle uppercase"
                                    >
                                        {weekday}
                                    </span>
                                ))}
                            </div>

                            {/* Day cells */}
                            <div
                                className="grid grid-cols-7 gap-y-1"
                                onMouseLeave={() => setHoveredDate('')}
                            >
                                {calendarCells.map((cell, index) => {
                                    if (!cell) {
                                        return <div key={`blank-${index}`} className="h-10" />;
                                    }

                                    const isStart = cell.iso === startDate;
                                    const isEnd = cell.iso === endDate;
                                    const isSingleDay = isStart && isEnd;
                                    const isHoverEnd =
                                        !endDate &&
                                        Boolean(startDate) &&
                                        cell.iso === previewEnd &&
                                        cell.iso > startDate;
                                    const isInRange =
                                        Boolean(startDate && previewEnd) &&
                                        cell.iso > startDate &&
                                        cell.iso < previewEnd;

                                    let cellClasses =
                                        'text-fg hover:bg-surface-hover rounded-lg cursor-pointer';

                                    if (cell.isPast) {
                                        cellClasses =
                                            'text-fg-subtle/35 cursor-not-allowed rounded-lg';
                                    } else if (isSingleDay) {
                                        cellClasses =
                                            'bg-primary text-on-primary font-bold rounded-lg shadow-sm shadow-primary/30 cursor-pointer';
                                    } else if (isStart) {
                                        cellClasses = `bg-primary text-on-primary font-bold shadow-sm shadow-primary/30 cursor-pointer ${
                                            previewEnd && previewEnd > startDate
                                                ? 'rounded-l-lg rounded-r-none'
                                                : 'rounded-lg'
                                        }`;
                                    } else if (isEnd) {
                                        cellClasses =
                                            'bg-primary text-on-primary font-bold rounded-r-lg rounded-l-none shadow-sm shadow-primary/30 cursor-pointer';
                                    } else if (isHoverEnd) {
                                        cellClasses =
                                            'bg-primary/30 text-fg font-semibold rounded-r-lg rounded-l-none cursor-pointer';
                                    } else if (isInRange) {
                                        cellClasses =
                                            'bg-primary/15 text-link font-medium rounded-none cursor-pointer';
                                    } else if (cell.isToday) {
                                        cellClasses =
                                            'text-link font-bold ring-1 ring-inset ring-primary/50 hover:bg-surface-hover rounded-lg cursor-pointer';
                                    }

                                    return (
                                        <button
                                            key={cell.iso}
                                            type="button"
                                            disabled={cell.isPast || isSubmitting}
                                            onClick={() => handleDayClick(cell.iso)}
                                            onMouseEnter={() => {
                                                if (!cell.isPast) setHoveredDate(cell.iso);
                                            }}
                                            aria-label={formatDisplayDate(cell.iso)}
                                            aria-pressed={isStart || isEnd}
                                            className={`flex h-10 w-full items-center justify-center text-sm transition ${cellClasses}`}
                                        >
                                            {cell.day}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3 text-xs text-fg-muted">
                                <span>
                                    {!startDate
                                        ? 'Click a start date for pick-up.'
                                        : !endDate
                                            ? 'Now click an end date for return.'
                                            : `${formatDisplayDate(startDate)} → ${formatDisplayDate(endDate)}`}
                                </span>

                                {(startDate || endDate) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setStartDate('');
                                            setEndDate('');
                                            setError('');
                                        }}
                                        className="cursor-pointer font-semibold text-link transition hover:underline"
                                    >
                                        Clear dates
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Pickup & Return Locations */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="modal-pickup-location"
                                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-fg-secondary"
                                >
                                    <MapPin className="h-3.5 w-3.5 text-link" />
                                    Pick-up location
                                </label>
                                <select
                                    id="modal-pickup-location"
                                    value={pickupLocation}
                                    onChange={(e) => setPickupLocation(e.target.value)}
                                    className="w-full cursor-pointer rounded-xl border border-line-strong bg-field px-3 py-2 text-xs font-medium text-fg outline-none transition focus:border-primary"
                                >
                                    {LOCATION_OPTIONS.map((loc) => (
                                        <option key={loc} value={loc}>
                                            {loc}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="modal-return-location"
                                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-fg-secondary"
                                >
                                    <MapPin className="h-3.5 w-3.5 text-link" />
                                    Return location
                                </label>
                                <select
                                    id="modal-return-location"
                                    value={returnLocation}
                                    onChange={(e) => setReturnLocation(e.target.value)}
                                    className="w-full cursor-pointer rounded-xl border border-line-strong bg-field px-3 py-2 text-xs font-medium text-fg outline-none transition focus:border-primary"
                                >
                                    {LOCATION_OPTIONS.map((loc) => (
                                        <option key={loc} value={loc}>
                                            {loc}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Driver & Contact Details */}
                        <BookingCustomerForm
                            details={customerDetails}
                            errors={customerErrors}
                            onChange={handleCustomerDetailChange}
                            onBlur={handleCustomerDetailBlur}
                            disabled={isSubmitting}
                        />

                        {/* Summary & Price Breakdown */}
                        <div className="rounded-xl border border-line-soft bg-surface-alt px-4 py-3.5">
                            {rentalSummary ? (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-0.5 text-xs text-fg-muted">
                                        <div>
                                            Period:{' '}
                                            <span className="font-semibold text-fg">
                                                {formatDisplayDate(startDate)} ({pickupTime}) →{' '}
                                                {formatDisplayDate(endDate)} ({returnTime})
                                            </span>
                                        </div>
                                        <div>
                                            Duration:{' '}
                                            <span className="font-semibold text-fg">
                                                {rentalSummary.days}{' '}
                                                {rentalSummary.days === 1 ? 'day' : 'days'}
                                            </span>
                                        </div>
                                        <div>
                                            Rate:{' '}
                                            <span className="font-medium text-fg-secondary">
                                                {vehicle.daily_rate} PLN / day
                                            </span>
                                        </div>
                                        {customerDetails.email && (
                                            <div>
                                                Confirmation email:{' '}
                                                <span className="font-medium text-link">
                                                    {customerDetails.email}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[0.7rem] font-semibold tracking-wider text-fg-subtle uppercase">
                                            Total price
                                        </div>
                                        <div className="text-xl font-extrabold text-fg">
                                            {rentalSummary.totalPrice} PLN
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-center text-xs text-fg-muted">
                                    Select pick-up and return dates to see the total rental price.
                                </p>
                            )}
                        </div>

                        {/* Error banner */}
                        {(error || isSameDayInvalidTime) && (
                            <div
                                role="alert"
                                className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-center text-xs font-medium text-danger-fg"
                            >
                                {error || 'Return time must be later than pick-up time for a same-day rental.'}
                                {requiresAuth && (
                                    <>
                                        {' '}
                                        <Link
                                            to="/login"
                                            onClick={onClose}
                                            className="font-semibold underline"
                                        >
                                            Sign in
                                        </Link>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Footer actions */}
                    <div className="flex items-center justify-end gap-3 border-t border-line-soft bg-surface-alt px-6 py-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="cursor-pointer rounded-xl border border-line-emphasis bg-surface px-4 py-2.5 text-sm font-semibold text-fg-secondary transition hover:bg-surface-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!startDate || !endDate || isSubmitting || isSameDayInvalidTime}
                            className="cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-md shadow-primary/25 transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSubmitting ? 'Booking...' : 'Confirm booking'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default BookingModal;
