const express = require("express");
const Booking = require("../models/Booking");
const Vehicle = require("../models/Vehicle");
const CarImage = require("../models/CarImage");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

const SHORT_MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const STATUS_SORT_ORDER = {
    upcoming: 0,
    active: 1,
    completed: 2,
    cancelled: 3
};

function toISODate(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
}

function getTodayISODate() {
    const now = new Date();
    return toISODate(now.getFullYear(), now.getMonth(), now.getDate());
}

function getTomorrowISODate() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return toISODate(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());
}

function parseISODate(dateStr) {
    if (typeof dateStr !== "string" || !ISO_DATE_RE.test(dateStr)) {
        return null;
    }
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }
    return { year, month, day, utcMs: date.getTime(), isoDate: dateStr };
}

function parseBookingDateTime(dateStr, defaultHour = 0, defaultMinute = 0) {
    if (!dateStr || typeof dateStr !== "string") return null;
    const trimmed = dateStr.trim();

    // Format: "26 Nov 2026" or "26 Nov 2026, 10:00"
    const displayMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:,\s*(\d{2}):(\d{2}))?$/);
    if (displayMatch) {
        const day = Number(displayMatch[1]);
        const monthIndex = SHORT_MONTHS.findIndex(
            (m) => m.toLowerCase() === displayMatch[2].toLowerCase()
        );
        const year = Number(displayMatch[3]);
        const hasTime = displayMatch[4] !== undefined && displayMatch[5] !== undefined;
        const hour = hasTime ? Number(displayMatch[4]) : defaultHour;
        const minute = hasTime ? Number(displayMatch[5]) : defaultMinute;

        if (monthIndex !== -1) {
            const localDate = new Date(year, monthIndex, day, hour, minute, 0, 0);
            if (
                localDate.getFullYear() === year &&
                localDate.getMonth() === monthIndex &&
                localDate.getDate() === day
            ) {
                return {
                    isoDate: toISODate(year, monthIndex, day),
                    timestampMs: localDate.getTime(),
                    hasTime
                };
            }
        }
    }

    // Fallback: ISO format "YYYY-MM-DD" or "YYYY-MM-DD, HH:mm"
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:[T,\s]+(\d{2}):(\d{2}))?/);
    if (isoMatch) {
        const parsed = parseISODate(isoMatch[1]);
        if (parsed) {
            const hasTime = isoMatch[2] !== undefined && isoMatch[3] !== undefined;
            const hour = hasTime ? Number(isoMatch[2]) : defaultHour;
            const minute = hasTime ? Number(isoMatch[3]) : defaultMinute;
            const localDate = new Date(parsed.year, parsed.month - 1, parsed.day, hour, minute, 0, 0);
            return {
                isoDate: parsed.isoDate,
                timestampMs: localDate.getTime(),
                hasTime
            };
        }
    }

    // Last resort: native Date parse
    const fallbackMs = Date.parse(trimmed);
    if (!Number.isNaN(fallbackMs)) {
        const d = new Date(fallbackMs);
        return {
            isoDate: toISODate(d.getFullYear(), d.getMonth(), d.getDate()),
            timestampMs: fallbackMs,
            hasTime: false
        };
    }

    return null;
}

function formatBookingDate(parsedDate, timeStr) {
    const day = String(parsedDate.day).padStart(2, "0");
    const month = SHORT_MONTHS[parsedDate.month - 1];
    return `${day} ${month} ${parsedDate.year}, ${timeStr}`;
}

function deriveStatusFromDates(booking, now = new Date()) {
    if (booking.status === "cancelled" || booking.status === "completed") {
        return booking.status;
    }

    const pickup = parseBookingDateTime(booking.pickupDate, 0, 0);
    const ret = parseBookingDateTime(booking.returnDate, 23, 59);
    const todayISO = toISODate(now.getFullYear(), now.getMonth(), now.getDate());
    const nowMs = now.getTime();

    if (ret) {
        if (ret.isoDate < todayISO || (ret.isoDate === todayISO && ret.hasTime && nowMs > ret.timestampMs)) {
            return "completed";
        }
    }

    if (pickup) {
        if (pickup.isoDate > todayISO) {
            return "upcoming";
        }
        if (pickup.isoDate <= todayISO && (!ret || ret.isoDate >= todayISO)) {
            return "active";
        }
    }

    return booking.status || "upcoming";
}

function escapeRegex(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findVehicleByCarName(carName) {
    if (!carName || typeof carName !== "string") return null;
    const words = carName.trim().split(/\s+/);
    if (words.length < 2) return null;

    return Vehicle.findOne({
        make: new RegExp(`^${escapeRegex(words[0])}$`, "i"),
        model: new RegExp(`^${escapeRegex(words.slice(1).join(" "))}$`, "i")
    });
}

// Helper to format a booking - returns actual database values or null if missing
function formatBooking(doc, resolvedImage = null) {
    if (!doc) return null;

    const formattedCreated = doc.createdAt
        ? new Date(doc.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric"
          })
        : null;

    const vehicle = doc.vehicleId && typeof doc.vehicleId === "object" ? doc.vehicleId : null;

    const vehicleName = vehicle
        ? [vehicle.make, vehicle.model].filter(Boolean).join(" ").trim()
        : "";
    const carName = vehicleName || doc.carName || null;
    const category = vehicle?.fuel_type || doc.category || null;
    const dailyRate = vehicle && vehicle.daily_rate != null
        ? `${vehicle.daily_rate} PLN`
        : (doc.dailyRate || null);

    const vehicleSpecs = vehicle
        ? [
              vehicle.fuel_type || null,
              vehicle.doors ? `${vehicle.doors} doors` : null,
              vehicle.avg_fuel_consumption != null ? `${vehicle.avg_fuel_consumption} L/100km` : null,
              vehicle.mileage != null ? `${vehicle.mileage.toLocaleString()} km` : null
          ].filter(Boolean)
        : null;

    const specs = vehicleSpecs && vehicleSpecs.length > 0
        ? vehicleSpecs
        : (Array.isArray(doc.specs) && doc.specs.length > 0 ? doc.specs : null);

    const hasDetails = doc.details && (
        doc.details.insurance ||
        doc.details.deposit ||
        doc.details.mileage ||
        (Array.isArray(doc.details.extras) && doc.details.extras.length > 0) ||
        doc.details.support
    );

    return {
        id: doc.bookingNumber || (doc._id ? doc._id.toString() : null),
        _id: doc._id || null,
        vehicleId: vehicle ? vehicle._id : (doc.vehicleId || null),
        createdAt: formattedCreated,
        carName,
        category,
        plate: doc.plate || null,
        image: resolvedImage || vehicle?.image_url || doc.image || null,
        status: doc.status || null,
        statusLabel: doc.statusLabel || (
            doc.status === "active" ? "Active" :
            doc.status === "upcoming" ? "Confirmed" :
            doc.status === "completed" ? "Completed" :
            doc.status === "cancelled" ? "Cancelled" : null
        ),
        pickupDate: doc.pickupDate || null,
        pickupLocation: doc.pickupLocation || null,
        returnDate: doc.returnDate || null,
        returnLocation: doc.returnLocation || null,
        duration: doc.duration || null,
        dailyRate,
        totalPrice: doc.totalPrice || null,
        paymentStatus: doc.paymentStatus || null,
        specs,
        details: hasDetails
            ? {
                  insurance: doc.details.insurance || null,
                  deposit: doc.details.deposit || null,
                  mileage: (vehicle?.mileage != null ? `${vehicle.mileage.toLocaleString()} km` : null) || doc.details.mileage || null,
                  extras: Array.isArray(doc.details.extras) && doc.details.extras.length > 0 ? doc.details.extras : null,
                  support: doc.details.support || null
              }
            : null
    };
}

async function getVehicleImageMap(bookings) {
    const vehicleIds = bookings
        .map((b) => (b.vehicleId && typeof b.vehicleId === "object" ? b.vehicleId._id : b.vehicleId))
        .filter(Boolean);

    if (vehicleIds.length === 0) return new Map();

    const images = await CarImage.find({ vehicle_id: { $in: vehicleIds } })
        .sort({ is_main: -1, sort_order: 1 })
        .lean();

    const imageMap = new Map();
    for (const img of images) {
        const key = String(img.vehicle_id);
        if (!imageMap.has(key) && img.image_url) {
            imageMap.set(key, img.image_url);
        }
    }
    return imageMap;
}

async function formatBookingWithImage(doc) {
    const vehicleId = doc?.vehicleId && typeof doc.vehicleId === "object"
        ? doc.vehicleId._id
        : doc?.vehicleId;
    if (!vehicleId) return formatBooking(doc);

    const imgDoc = await CarImage.findOne({ vehicle_id: vehicleId })
        .sort({ is_main: -1, sort_order: 1 })
        .lean();
    return formatBooking(doc, imgDoc?.image_url || null);
}

// GET /api/bookings/my - Fetch current user's bookings from database (returns null if empty)
router.get("/my", authMiddleware, async (req, res) => {
    try {
        const bookings = await Booking.find({ userId: req.userId })
            .populate("vehicleId")
            .sort({ createdAt: -1 });

        // If no bookings exist in the database, return null
        if (!bookings || bookings.length === 0) {
            return res.json(null);
        }

        // Resolve missing vehicleId links and sync booking status with scheduled dates & vehicle state
        const now = new Date();
        await Promise.all(
            bookings.map(async (booking) => {
                let vehicle =
                    booking.vehicleId && typeof booking.vehicleId === "object"
                        ? booking.vehicleId
                        : null;
                let dirty = false;

                if (!vehicle && booking.carName) {
                    const matchedVehicle = await findVehicleByCarName(booking.carName);
                    if (matchedVehicle) {
                        booking.vehicleId = matchedVehicle;
                        vehicle = matchedVehicle;
                        dirty = true;
                    }
                }

                const derivedStatus = deriveStatusFromDates(booking, now);
                if (derivedStatus !== booking.status) {
                    booking.status = derivedStatus;
                    booking.statusLabel =
                        derivedStatus === "active" ? "Active" :
                        derivedStatus === "upcoming" ? "Confirmed" :
                        derivedStatus === "completed" ? "Completed" : booking.statusLabel;

                    if (derivedStatus === "completed") {
                        if (!booking.paymentStatus || booking.paymentStatus === "Paid Online") {
                            booking.paymentStatus = "Settled & Invoiced";
                        }
                        if (vehicle && vehicle.is_rented) {
                            await Vehicle.findByIdAndUpdate(vehicle._id, { $set: { is_rented: false } });
                        }
                    }
                    dirty = true;
                } else if (booking.status === "active" && vehicle && vehicle.is_rented === false) {
                    booking.status = "completed";
                    booking.statusLabel = "Completed";
                    if (!booking.paymentStatus || booking.paymentStatus === "Paid Online") {
                        booking.paymentStatus = "Settled & Invoiced";
                    }
                    dirty = true;
                }

                if (dirty) {
                    await booking.save();
                }
            })
        );

        bookings.sort((a, b) => {
            const rankA = STATUS_SORT_ORDER[a.status] ?? 99;
            const rankB = STATUS_SORT_ORDER[b.status] ?? 99;
            if (rankA !== rankB) return rankA - rankB;

            const pickupA = parseBookingDateTime(a.pickupDate, 0, 0)?.timestampMs ?? null;
            const pickupB = parseBookingDateTime(b.pickupDate, 0, 0)?.timestampMs ?? null;

            if (a.status === "completed" || a.status === "cancelled") {
                const endA = parseBookingDateTime(a.returnDate, 23, 59)?.timestampMs ?? pickupA ?? 0;
                const endB = parseBookingDateTime(b.returnDate, 23, 59)?.timestampMs ?? pickupB ?? 0;
                return endB - endA;
            }

            if (pickupA === null && pickupB === null) return 0;
            if (pickupA === null) return 1;
            if (pickupB === null) return -1;
            return pickupA - pickupB;
        });

        const imageMap = await getVehicleImageMap(bookings);

        return res.json(
            bookings.map((booking) => {
                const vehicleId = booking.vehicleId && typeof booking.vehicleId === "object"
                    ? booking.vehicleId._id
                    : booking.vehicleId;
                const resolvedImage = vehicleId ? imageMap.get(String(vehicleId)) || null : null;
                return formatBooking(booking, resolvedImage);
            })
        );
    } catch (error) {
        console.error("Blad pobierania rezerwacji:", error);
        return res.status(500).json({ message: "Blad serwera podczas pobierania rezerwacji" });
    }
});

// PATCH /api/bookings/:id/cancel - Cancel an existing booking
router.patch("/:id/cancel", authMiddleware, async (req, res) => {
    try {
        const identifier = req.params.id;

        const booking = await Booking.findOne({
            userId: req.userId,
            $or: [
                { bookingNumber: identifier },
                ...(identifier.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: identifier }] : [])
            ]
        });

        if (!booking) {
            return res.status(404).json({ message: "Rezerwacja nie zostala znaleziona" });
        }

        if (booking.status === "cancelled") {
            return res.status(400).json({ message: "Ta rezerwacja jest juz anulowana" });
        }

        if (booking.status === "completed") {
            return res.status(400).json({ message: "Nie mozna anulowac zakonczonej rezerwacji" });
        }

        booking.status = "cancelled";
        booking.statusLabel = "Cancelled";
        booking.paymentStatus = "Refunded";
        await booking.save();

        // Release the vehicle back to available status (is_rented: false)
        try {
            if (booking.vehicleId) {
                await Vehicle.findByIdAndUpdate(booking.vehicleId, { $set: { is_rented: false } });
            } else if (booking.carName) {
                const words = booking.carName.trim().split(" ");
                if (words.length >= 2) {
                    await Vehicle.findOneAndUpdate(
                        {
                            make: new RegExp(`^${words[0]}$`, "i"),
                            model: new RegExp(`^${words.slice(1).join(" ")}$`, "i")
                        },
                        { $set: { is_rented: false } }
                    );
                }
            }
        } catch (vehicleErr) {
            console.warn("Nie udalo sie zwolnic pojazdu przy anulowaniu:", vehicleErr);
        }

        await booking.populate("vehicleId");

        return res.json({
            message: "Rezerwacja zostala anulowana",
            booking: await formatBookingWithImage(booking)
        });
    } catch (error) {
        console.error("Blad anulowania rezerwacji:", error);
        return res.status(500).json({ message: "Blad serwera podczas anulowania rezerwacji" });
    }
});

// PATCH /api/bookings/:id/return - Return a vehicle (complete the active rental)
router.patch("/:id/return", authMiddleware, async (req, res) => {
    try {
        const identifier = req.params.id;

        const booking = await Booking.findOne({
            userId: req.userId,
            $or: [
                { bookingNumber: identifier },
                ...(identifier.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: identifier }] : [])
            ]
        });

        if (!booking) {
            return res.status(404).json({ message: "Rezerwacja nie zostala znaleziona" });
        }

        if (booking.status === "completed") {
            return res.status(400).json({ message: "To wypozyczenie zostalo juz zakonczone" });
        }

        if (booking.status === "cancelled") {
            return res.status(400).json({ message: "Nie mozna zwrocic anulowanej rezerwacji" });
        }

        booking.status = "completed";
        booking.statusLabel = "Completed";
        if (!booking.paymentStatus || booking.paymentStatus === "Paid Online") {
            booking.paymentStatus = "Settled & Invoiced";
        }
        await booking.save();

        // Release the vehicle back to available status (is_rented: false)
        try {
            if (booking.vehicleId) {
                await Vehicle.findByIdAndUpdate(booking.vehicleId, { $set: { is_rented: false } });
            } else if (booking.carName) {
                const words = booking.carName.trim().split(" ");
                if (words.length >= 2) {
                    await Vehicle.findOneAndUpdate(
                        {
                            make: new RegExp(`^${words[0]}$`, "i"),
                            model: new RegExp(`^${words.slice(1).join(" ")}$`, "i")
                        },
                        { $set: { is_rented: false } }
                    );
                }
            }
        } catch (vehicleErr) {
            console.warn("Nie udalo sie zaktualizowac statusu pojazdu:", vehicleErr);
        }

        await booking.populate("vehicleId");

        return res.json({
            message: "Pojazd zostal pomyslnie zwrocony. Wypozyczenie zakonczone.",
            booking: await formatBookingWithImage(booking)
        });
    } catch (error) {
        console.error("Blad oddawania pojazdu:", error);
        return res.status(500).json({ message: "Blad serwera podczas oddawania pojazdu" });
    }
});

// PATCH /api/bookings/:id/dates - Modify dates (upcoming) or extend return date (active)
router.patch("/:id/dates", authMiddleware, async (req, res) => {
    try {
        const identifier = req.params.id;
        const {
            pickupDate,
            returnDate,
            pickupTime = "10:00",
            returnTime = "18:00"
        } = req.body || {};

        const booking = await Booking.findOne({
            userId: req.userId,
            $or: [
                { bookingNumber: identifier },
                ...(identifier.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: identifier }] : [])
            ]
        }).populate("vehicleId");

        if (!booking) {
            return res.status(404).json({ message: "Reservation not found." });
        }

        if (booking.status === "cancelled" || booking.status === "completed") {
            return res.status(400).json({
                message: "Dates cannot be modified for a completed or cancelled reservation."
            });
        }

        const tomorrowISO = getTomorrowISODate();
        const parsedReturn = parseISODate(returnDate);
        if (!parsedReturn) {
            return res.status(400).json({
                message: "Please select a valid return date."
            });
        }

        if (returnDate < tomorrowISO) {
            return res.status(400).json({
                message: "You cannot select today or any previous day. Dates must start from tomorrow or later."
            });
        }

        const safeReturnTime = TIME_RE.test(returnTime) ? returnTime : "18:00";
        let parsedPickup = null;

        if (booking.status === "active") {
            const existingPickup = parseBookingDateTime(booking.pickupDate, 10, 0);
            parsedPickup = existingPickup ? parseISODate(existingPickup.isoDate) : null;
            if (parsedPickup && returnDate < parsedPickup.isoDate) {
                return res.status(400).json({
                    message: "Return date cannot be earlier than pick-up date."
                });
            }
        } else {
            parsedPickup = parseISODate(pickupDate);
            if (!parsedPickup) {
                return res.status(400).json({
                    message: "Please select valid pick-up and return dates."
                });
            }

            if (pickupDate < tomorrowISO) {
                return res.status(400).json({
                    message: "You cannot select today or any previous day. Dates must start from tomorrow or later."
                });
            }

            if (returnDate < pickupDate) {
                return res.status(400).json({
                    message: "Return date cannot be earlier than pick-up date."
                });
            }

            const safePickupTime = TIME_RE.test(pickupTime) ? pickupTime : "10:00";
            if (returnDate === pickupDate && safeReturnTime <= safePickupTime) {
                return res.status(400).json({
                    message: "Return time must be later than pick-up time for a same-day rental."
                });
            }

            booking.pickupDate = formatBookingDate(parsedPickup, safePickupTime);
            booking.status = "upcoming";
            booking.statusLabel = "Confirmed";
        }

        const diffDays = parsedPickup
            ? Math.round((parsedReturn.utcMs - parsedPickup.utcMs) / MS_PER_DAY)
            : 1;
        const rentalDays = Math.max(1, diffDays);
        const duration = rentalDays === 1 ? "1 day" : `${rentalDays} days`;

        const vehicle = booking.vehicleId && typeof booking.vehicleId === "object" ? booking.vehicleId : null;
        const parsedDailyRate = vehicle && vehicle.daily_rate != null
            ? Number(vehicle.daily_rate)
            : Number(String(booking.dailyRate || "").replace(/[^\d.]/g, ""));

        booking.returnDate = formatBookingDate(parsedReturn, safeReturnTime);
        booking.duration = duration;
        if (!Number.isNaN(parsedDailyRate) && parsedDailyRate > 0) {
            booking.totalPrice = `${parsedDailyRate * rentalDays} PLN`;
        }

        await booking.save();

        return res.json({
            message: booking.status === "active"
                ? "Rental period extended successfully."
                : "Reservation dates updated successfully.",
            booking: await formatBookingWithImage(booking)
        });
    } catch (error) {
        console.error("Blad zmiany daty rezerwacji:", error);
        return res.status(500).json({ message: "Server error while updating reservation dates." });
    }
});

module.exports = router;
