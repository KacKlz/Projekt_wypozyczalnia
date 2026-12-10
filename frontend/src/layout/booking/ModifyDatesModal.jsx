import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';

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

function getTomorrowLocalISO() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return toISODate(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());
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

function parseBookingDisplayDate(str, defaultTime) {
    if (!str || typeof str !== 'string') {
        return { iso: '', time: defaultTime };
    }
    const trimmed = str.trim();
    const displayMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:,\s*(\d{2}:\d{2}))?$/);
    if (displayMatch) {
        const day = Number(displayMatch[1]);
        const monthIndex = SHORT_MONTHS.findIndex(
            (m) => m.toLowerCase() === displayMatch[2].toLowerCase()
        );
        const year = Number(displayMatch[3]);
        if (monthIndex !== -1) {
            return {
                iso: toISODate(year, monthIndex, day),
                time: displayMatch[4] && TIME_SLOTS.includes(displayMatch[4]) ? displayMatch[4] : defaultTime,
            };
        }
    }

    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:[T,\s]+(\d{2}:\d{2}))?/);
    if (isoMatch) {
        return {
            iso: isoMatch[1],
            time: isoMatch[2] && TIME_SLOTS.includes(isoMatch[2]) ? isoMatch[2] : defaultTime,
        };
    }

    return { iso: '', time: defaultTime };
}

function formatDisplayDate(iso) {
    const parsed = parseISODate(iso);
    if (!parsed) return null;
    return `${String(parsed.day).padStart(2, '0')} ${SHORT_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

function ModifyDatesModal({ booking, onClose, onUpdated }) {
    const isExtendMode = booking.status === 'active';
    const todayISO = useMemo(() => getTodayLocalISO(), []);
    const tomorrowISO = useMemo(() => getTomorrowLocalISO(), []);
    const tomorrowParsed = useMemo(() => parseISODate(tomorrowISO), [tomorrowISO]);

    const initialPickup = useMemo(() => parseBookingDisplayDate(booking.pickupDate, '10:00'), [booking.pickupDate]);
    const initialReturn = useMemo(() => parseBookingDisplayDate(booking.returnDate, '18:00'), [booking.returnDate]);

    const validInitialStart = isExtendMode
        ? initialPickup.iso
        : (initialPickup.iso && initialPickup.iso >= tomorrowISO ? initialPickup.iso : '');
    const validInitialEnd =
        initialReturn.iso && initialReturn.iso >= tomorrowISO && (!validInitialStart || initialReturn.iso >= validInitialStart)
            ? initialReturn.iso
            : '';

    const initialViewDate = parseISODate(validInitialEnd || (isExtendMode ? '' : validInitialStart)) || tomorrowParsed;

    const [viewYear, setViewYear] = useState(initialViewDate.year);
    const [viewMonth, setViewMonth] = useState(initialViewDate.monthIndex);
    const [startDate, setStartDate] = useState(validInitialStart);
    const [endDate, setEndDate] = useState(validInitialEnd);
    const [hoveredDate, setHoveredDate] = useState('');

    const [pickupTime, setPickupTime] = useState(initialPickup.time);
    const [returnTime, setReturnTime] = useState(initialReturn.time);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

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
        viewYear > tomorrowParsed.year ||
        (viewYear === tomorrowParsed.year && viewMonth > tomorrowParsed.monthIndex);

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

    const calendarCells = useMemo(() => {
        const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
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
                isDisabled: iso < tomorrowISO,
                isToday: iso === todayISO,
            });
        }
        return cells;
    }, [viewYear, viewMonth, todayISO, tomorrowISO]);

    const handleDayClick = (iso) => {
        if (iso < tomorrowISO || isSubmitting) return;
        setError('');

        if (isExtendMode) {
            setEndDate(iso);
            return;
        }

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

    const dailyRateNumber = useMemo(() => {
        const parsed = Number(String(booking.dailyRate || '').replace(/[^\d.]/g, ''));
        return Number.isNaN(parsed) ? 0 : parsed;
    }, [booking.dailyRate]);

    const rentalSummary = useMemo(() => {
        if (!startDate || !endDate) return null;
        const parsedStart = parseISODate(startDate);
        const parsedEnd = parseISODate(endDate);
        if (!parsedStart || !parsedEnd) return null;

        const diffDays = Math.round((parsedEnd.utcMs - parsedStart.utcMs) / MS_PER_DAY);
        const days = Math.max(1, diffDays);
        return {
            days,
            totalPrice: dailyRateNumber > 0 ? days * dailyRateNumber : null,
        };
    }, [startDate, endDate, dailyRateNumber]);

    const isSameDayInvalidTime =
        Boolean(startDate && endDate && startDate === endDate && returnTime <= pickupTime);

    const handleConfirm = async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        if (isExtendMode) {
            if (!endDate) {
                setError('Please select a new return date on the calendar.');
                return;
            }
            if (endDate < tomorrowISO) {
                setError('You cannot select today or any previous day. Please choose tomorrow or later.');
                return;
            }
        } else {
            if (!startDate || !endDate) {
                setError('Please select both pick-up and return dates on the calendar.');
                return;
            }

            if (startDate < tomorrowISO || endDate < tomorrowISO) {
                setError('You cannot select today or any previous day. Please choose tomorrow or later.');
                return;
            }

            if (isSameDayInvalidTime) {
                setError('Return time must be later than pick-up time for a same-day rental.');
                return;
            }
        }

        const bookingKey = String(booking.id ?? booking._id);
        setIsSubmitting(true);
        setError('');

        try {
            const response = await fetch(`/api/bookings/${bookingKey}/dates`, {
                method: 'PATCH',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pickupDate: startDate,
                    returnDate: endDate,
                    pickupTime,
                    returnTime,
                }),
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                setError(data?.message || 'Could not update reservation dates.');
                return;
            }

            onUpdated(data.booking);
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
            aria-labelledby="modify-dates-modal-title"
            onClick={(e) => {
                if (e.target === e.currentTarget && !isSubmitting) {
                    onClose();
                }
            }}
        >
            <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-line-soft bg-surface-alt px-6 py-4">
                    <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-link uppercase">
                            <Calendar className="h-3.5 w-3.5" />
                            {isExtendMode ? 'Extend rental period' : 'Modify reservation dates'}
                        </span>
                        <h2
                            id="modify-dates-modal-title"
                            className="truncate text-lg font-bold text-fg sm:text-xl"
                        >
                            {booking.carName || 'Vehicle'} — #{booking.id ?? booking._id}
                        </h2>
                        <p className="text-xs text-fg-muted">
                            Only dates from tomorrow ({formatDisplayDate(tomorrowISO)}) onward can be selected.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label="Close modify dates dialog"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line-soft bg-overlay text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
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
                                        {isExtendMode ? 'Pick-up date (started)' : 'New pick-up date'}
                                    </span>
                                    {startDate && (
                                        <span className="text-[0.7rem] font-medium text-link">
                                            {isExtendMode ? 'Locked' : 'Selected'}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <span className={`text-sm font-semibold ${startDate ? 'text-fg' : 'text-fg-subtle'}`}>
                                        {formatDisplayDate(startDate) || 'Choose on calendar'}
                                    </span>
                                    <label className="flex items-center gap-1 text-xs text-fg-muted">
                                        <Clock className="h-3.5 w-3.5 text-fg-subtle" />
                                        <select
                                            aria-label="Pick-up time"
                                            value={pickupTime}
                                            disabled={isExtendMode}
                                            onChange={(e) => setPickupTime(e.target.value)}
                                            className="cursor-pointer rounded-md border border-line-soft bg-surface px-1.5 py-0.5 text-xs font-medium text-fg focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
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
                                        New return date
                                    </span>
                                    {endDate && (
                                        <span className="text-[0.7rem] font-medium text-link">Selected</span>
                                    )}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                    <span className={`text-sm font-semibold ${endDate ? 'text-fg' : 'text-fg-subtle'}`}>
                                        {formatDisplayDate(endDate) || (startDate ? 'Choose return day' : 'Pick start first')}
                                    </span>
                                    <label className="flex items-center gap-1 text-xs text-fg-muted">
                                        <Clock className="h-3.5 w-3.5 text-fg-subtle" />
                                        <select
                                            aria-label="Return time"
                                            value={returnTime}
                                            onChange={(e) => setReturnTime(e.target.value)}
                                            className="cursor-pointer rounded-md border border-line-soft bg-surface px-1.5 py-0.5 text-xs font-medium text-fg focus:border-primary focus:outline-none"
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
                        <div className="rounded-xl border border-line-soft bg-surface-alt p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={handlePrevMonth}
                                    disabled={!canGoPrevMonth}
                                    aria-label="Previous month"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line-soft bg-surface text-fg-secondary transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>

                                <span className="text-sm font-bold text-fg">
                                    {MONTH_NAMES[viewMonth]} {viewYear}
                                </span>

                                <button
                                    type="button"
                                    onClick={handleNextMonth}
                                    aria-label="Next month"
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line-soft bg-surface text-fg-secondary transition hover:bg-surface-hover"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="mb-1.5 grid grid-cols-7 text-center">
                                {WEEKDAYS.map((day) => (
                                    <span
                                        key={day}
                                        className="py-1 text-[0.7rem] font-semibold tracking-wider text-fg-subtle uppercase"
                                    >
                                        {day}
                                    </span>
                                ))}
                            </div>

                            <div
                                className="grid grid-cols-7 gap-y-1"
                                onMouseLeave={() => setHoveredDate('')}
                            >
                                {calendarCells.map((cell, index) => {
                                    if (!cell) {
                                        return <div key={`blank-${index}`} className="h-9" />;
                                    }

                                    const { day, iso, isDisabled, isToday } = cell;
                                    const isStart = iso === startDate;
                                    const isEnd = iso === endDate;
                                    const isInRange =
                                        Boolean(startDate && previewEnd && iso > startDate && iso < previewEnd);
                                    const isPreviewEnd = !endDate && iso === previewEnd && iso !== startDate;

                                    let cellClass =
                                        'relative flex h-9 w-full items-center justify-center text-sm font-medium transition ';

                                    if (isDisabled) {
                                        cellClass += 'cursor-not-allowed text-fg-subtle/35 line-through';
                                    } else if (isStart || isEnd) {
                                        cellClass += 'cursor-pointer rounded-lg bg-primary font-bold text-on-primary shadow-sm';
                                    } else if (isInRange || isPreviewEnd) {
                                        cellClass += 'cursor-pointer bg-primary/15 text-link';
                                    } else {
                                        cellClass += 'cursor-pointer rounded-lg text-fg hover:bg-surface-hover';
                                    }

                                    return (
                                        <button
                                            key={iso}
                                            type="button"
                                            disabled={isDisabled}
                                            onClick={() => handleDayClick(iso)}
                                            onMouseEnter={() => {
                                                if (!isDisabled && startDate && !endDate) {
                                                    setHoveredDate(iso);
                                                }
                                            }}
                                            title={isToday ? 'Today cannot be selected' : undefined}
                                            className={cellClass}
                                        >
                                            <span>{day}</span>
                                            {isToday && (
                                                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-fg-subtle/50" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Summary */}
                        {rentalSummary && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm">
                                <span className="text-fg-secondary">
                                    New duration: <strong className="text-fg">{rentalSummary.days} {rentalSummary.days === 1 ? 'day' : 'days'}</strong>
                                </span>
                                {rentalSummary.totalPrice != null && (
                                    <span className="font-bold text-fg">
                                        Total: {rentalSummary.totalPrice} PLN
                                    </span>
                                )}
                            </div>
                        )}

                        {error && (
                            <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger-fg">
                                {error}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 border-t border-line-soft bg-surface-alt px-6 py-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="cursor-pointer rounded-xl border border-line-soft bg-overlay px-4 py-2.5 text-sm font-semibold text-fg-secondary transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !endDate || (!isExtendMode && !startDate)}
                            className="cursor-pointer rounded-xl border-none bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-md shadow-primary/20 transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSubmitting ? 'Saving...' : (isExtendMode ? 'Extend rental' : 'Save new dates')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ModifyDatesModal;
