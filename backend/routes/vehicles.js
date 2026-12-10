const express = require("express");
const mongoose = require("mongoose");
const Vehicle = require("../models/Vehicle");
const Booking = require("../models/Booking");
const authMiddleware = require("../middleware/auth");
const CarImage = require("../models/CarImage");
const UserInfo = require("../models/UserInfo");
const { sendBookingConfirmationEmail } = require("../utils/bookingMailer");

const router = express.Router();

const SHORT_MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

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
    return { year, month, day, utcMs: date.getTime() };
}

function getTodayISODate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatBookingDate(parsedDate, timeStr) {
    const day = String(parsedDate.day).padStart(2, "0");
    const month = SHORT_MONTHS[parsedDate.month - 1];
    return `${day} ${month} ${parsedDate.year}, ${timeStr}`;
}

function cleanField(value) {
    return typeof value === "string" ? value.replace(/[<>]/g, "").trim() : "";
}

async function generateBookingNumber() {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 10; attempt++) {
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const candidate = `BK-${year}-${randomNum}`;
        const exists = await Booking.exists({ bookingNumber: candidate });
        if (!exists) {
            return candidate;
        }
    }
    return `BK-${year}-${Date.now().toString().slice(-6)}`;
}

router.get("/", async (req, res) => {
    try {
        const { fuel, maxPrice, sort } = req.query;
        const filter = {};

        if (fuel && fuel.toLowerCase() !== "all") {
            filter.fuel_type = new RegExp(`^${fuel}$`, "i");
        }

        if (maxPrice !== undefined && maxPrice !== "") {
            const parsedMaxPrice = Number(maxPrice);
            if (!Number.isNaN(parsedMaxPrice)) {
                filter.daily_rate = { $lte: parsedMaxPrice };
            }
        }

        let sortOption = { daily_rate: 1 };
        if (sort === "price-desc") {
            sortOption = { daily_rate: -1 };
        } else if (sort === "name-asc") {
            sortOption = { make: 1, model: 1 };
        }

        const vehicles = await Vehicle.find(filter).sort(sortOption);

        const vehiclesWithImages = await Promise.all(
        vehicles.map(async (vehicle) => {
            const mainImage = await CarImage.findOne({
            vehicle_id: vehicle._id,
            is_main: true,
            });

            return {
            ...vehicle.toObject(),
            image_url: mainImage?.image_url || "",
            };
        })
        );

        res.json(vehiclesWithImages);
    } catch (error) {
        console.error("Blad pobierania pojazdow:", error);
        res.status(500).json({ message: "Nie udalo sie pobrac listy pojazdow" });
    }
});


function parseISODate(value) {
    if (!value) return null;

    const match = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const utcMs = Date.UTC(year, month - 1, day);
    const parsed = new Date(utcMs);

    if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
    ) {
        return null;
    }

    return { utcMs };
}

function parseStoredBookingDate(value, endOfDay = false) {
    if (!value) return null;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(String(value).trim())) {
        parsed.setUTCHours(23, 59, 59, 999);
    }
    return parsed;
}

router.get("/search", async (req, res) => {
    try {
        const { city, district, pickupDate, returnDate } = req.query;

        const parsedStart = parseISODate(pickupDate);
        const parsedEnd = parseISODate(returnDate);

        const queryStart = parsedStart ? new Date(parsedStart.utcMs) : null;
        const queryEnd = parsedEnd
            ? new Date(parsedEnd.utcMs + MS_PER_DAY - 1)
            : null;

        const cityLower =
            city && String(city).toLowerCase() !== "any"
                ? String(city).trim().toLowerCase()
                : "";
        const districtLower = district ? String(district).trim().toLowerCase() : "";

        const bookings = await Booking.find({
            status: { $nin: ["cancelled", "completed"] },
        }).lean();

        const matchedVehicleIds = new Set();

        for (const booking of bookings) {
            if (!booking.vehicleId) continue;

            const pickupLocLower = String(booking.pickupLocation || "").toLowerCase();

            const cityMatch = !cityLower || pickupLocLower.includes(cityLower);
            const districtMatch = !districtLower || pickupLocLower.includes(districtLower);

            if (!cityMatch || !districtMatch) continue;

            if (queryStart && queryEnd) {
                const bookingStart = parseStoredBookingDate(booking.pickupDate, false);
                const bookingEnd = parseStoredBookingDate(booking.returnDate, true);

                if (!bookingStart || !bookingEnd) continue;

                const inDateRange =
                    bookingStart <= queryEnd && bookingEnd >= queryStart;

                if (!inDateRange) continue;
            } else if (queryStart && !queryEnd) {
                const bookingStart = parseStoredBookingDate(booking.pickupDate, false);
                const bookingEnd = parseStoredBookingDate(booking.returnDate, true);
                if (!bookingStart || !bookingEnd) continue;
                if (!(bookingStart <= queryStart && bookingEnd >= queryStart)) continue;
            }

            matchedVehicleIds.add(String(booking.vehicleId));
        }

        const validIds = [...matchedVehicleIds]
            .filter((id) => mongoose.Types.ObjectId.isValid(id))
            .map((id) => new mongoose.Types.ObjectId(id));

        if (validIds.length === 0) {
            return res.json([]);
        }

        const vehicles = await Vehicle.find({ _id: { $in: validIds } }).sort({
            daily_rate: 1,
        });

        const vehiclesWithImages = await Promise.all(
            vehicles.map(async (vehicle) => {
                const mainImage = await CarImage.findOne({
                    vehicle_id: vehicle._id,
                    is_main: true,
                });

                return {
                    ...vehicle.toObject(),
                    image_url: mainImage?.image_url || "",
                };
            })
        );

        res.json(vehiclesWithImages);
    } catch (error) {
        console.error("Search failed:", error);
        res.status(500).json({ message: "Search failed" });
    }
});

router.get("/:id/images", async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Nieprawidlowe ID pojazdu" });
        }

        const images = await CarImage.find({ vehicle_id: id })
            .sort({ is_main: -1, order: 1, _id: 1 })
            .lean();

        res.json(images);
    } catch (error) {
        console.error("Blad pobierania zdjec pojazdu:", error);
        res.status(500).json({ message: "Nie udalo sie pobrac zdjec pojazdu" });
    }
});


router.patch("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Nieprawidlowe ID pojazdu" });
        }

        const {
            pickupDate,
            returnDate,
            pickupTime = "10:00",
            returnTime = "18:00",
            pickupLocation,
            returnLocation,
            customerDetails
        } = req.body || {};

        const parsedPickup = parseISODate(pickupDate);
        const parsedReturn = parseISODate(returnDate);

        if (!parsedPickup || !parsedReturn) {
            return res.status(400).json({
                message: "Wybierz prawidlowa date odbioru i zwrotu pojazdu."
            });
        }

        const todayISO = getTodayISODate();
        if (pickupDate < todayISO) {
            return res.status(400).json({
                message: "Data odbioru nie moze byc w przeszlosci."
            });
        }

        if (returnDate < pickupDate) {
            return res.status(400).json({
                message: "Data zwrotu nie moze byc wczesniejsza niz data odbioru."
            });
        }

        const safePickupTime = TIME_RE.test(pickupTime) ? pickupTime : "10:00";
        const safeReturnTime = TIME_RE.test(returnTime) ? returnTime : "18:00";

        if (returnDate === pickupDate && safeReturnTime <= safePickupTime) {
            return res.status(400).json({
                message: "Godzina zwrotu musi byc pozniejsza niz godzina odbioru."
            });
        }

        const existingVehicle = await Vehicle.findById(id);
        if (!existingVehicle) {
            return res.status(404).json({ message: "Nie znaleziono pojazdu" });
        }

        if (existingVehicle.is_rented) {
            return res.status(400).json({ message: "Ten pojazd jest już wypożyczony" });
        }

        // Atomically mark vehicle as rented to prevent race conditions
        const vehicle = await Vehicle.findOneAndUpdate(
            { _id: id, is_rented: { $ne: true } },
            { $set: { is_rented: true } },
            { new: true }
        );

        if (!vehicle) {
            return res.status(400).json({ message: "Ten pojazd jest już wypożyczony" });
        }

        try {
            const diffDays = Math.round((parsedReturn.utcMs - parsedPickup.utcMs) / MS_PER_DAY);
            const rentalDays = Math.max(1, diffDays);
            const duration = rentalDays === 1 ? "1 day" : `${rentalDays} days`;

            const dailyRateNumber = Number(vehicle.daily_rate) || 0;
            const dailyRate = dailyRateNumber > 0 ? `${dailyRateNumber} PLN` : null;
            const totalPrice = dailyRateNumber > 0 ? `${dailyRateNumber * rentalDays} PLN` : null;

            const isStartingToday = pickupDate === todayISO;
            const status = isStartingToday ? "active" : "upcoming";
            const statusLabel = isStartingToday ? "Active" : "Confirmed";

            const mainImage = await CarImage.findOne({
                vehicle_id: vehicle._id,
                is_main: true
            });
            const image = mainImage?.image_url || vehicle.image_url || null;

            const bookingNumber = await generateBookingNumber();

            const normalizedPickupLocation =
                typeof pickupLocation === "string" && pickupLocation.trim()
                    ? pickupLocation.trim()
                    : "Warsaw City Center (Złota 44)";
            const normalizedReturnLocation =
                typeof returnLocation === "string" && returnLocation.trim()
                    ? returnLocation.trim()
                    : normalizedPickupLocation;

            const specs = [
                vehicle.transmission || null,
                vehicle.fuel_type || null,
                vehicle.doors ? `${vehicle.doors} doors` : null,
                vehicle.avg_fuel_consumption ? `${vehicle.avg_fuel_consumption} L/100km` : null
            ].filter(Boolean);

            if (specs.length < 4 && vehicle.mileage) {
                specs.push(`${vehicle.mileage.toLocaleString()} km`);
            }

            const newBooking = await Booking.create({
                userId: req.userId,
                vehicleId: vehicle._id,
                bookingNumber,
                carName: `${vehicle.make} ${vehicle.model}`,
                category: vehicle.fuel_type || null,
                plate: vehicle.plate || null,
                image,
                status,
                statusLabel,
                pickupDate: formatBookingDate(parsedPickup, safePickupTime),
                pickupLocation: normalizedPickupLocation,
                returnDate: formatBookingDate(parsedReturn, safeReturnTime),
                returnLocation: normalizedReturnLocation,
                duration,
                dailyRate,
                totalPrice,
                paymentStatus: "Paid Online",
                specs: specs.length > 0 ? specs : null,
                details: {
                    insurance: "Standard CDW & Theft Protection",
                    deposit: "1,000 PLN (refundable)",
                    mileage: "Unlimited km",
                    extras: ["24/7 Roadside Assistance", "Free cancellation up to 24h"],
                    support: "+48 22 000 00 00 (24/7)"
                }
            });

            if (customerDetails && typeof customerDetails === "object") {
                try {
                    await UserInfo.create({
                        userId: req.userId,
                        bookingId: newBooking._id,
                        vehicleId: vehicle._id,
                        bookingNumber,
                        carName: `${vehicle.make} ${vehicle.model}`,
                        firstName: cleanField(customerDetails.firstName),
                        lastName: cleanField(customerDetails.lastName),
                        email: cleanField(customerDetails.email),
                        phone: cleanField(customerDetails.phone),
                        driverLicenseNumber: cleanField(customerDetails.driverLicenseNumber),
                        dateOfBirth: cleanField(customerDetails.dateOfBirth),
                        streetAddress: cleanField(customerDetails.streetAddress),
                        city: cleanField(customerDetails.city),
                        postalCode: cleanField(customerDetails.postalCode),
                        notes: cleanField(customerDetails.notes),
                    });
                } catch (userInfoError) {
                    console.error("Blad zapisu danych klienta do userInfo:", userInfoError);
                }
            }

            let emailSent = false;
            try {
                emailSent = await sendBookingConfirmationEmail({
                    booking: newBooking,
                    customerDetails,
                });
            } catch (mailError) {
                console.error("Blad wysylki maila potwierdzajacego rezerwacje:", mailError);
            }

            return res.json({
                ...vehicle.toObject(),
                image_url: image || "",
                booking: newBooking,
                emailSent
            });
        } catch (bookingError) {
            // Roll back vehicle availability if creating the booking document fails
            await Vehicle.findByIdAndUpdate(vehicle._id, { $set: { is_rented: false } }).catch(() => {});
            throw bookingError;
        }
    } catch (error) {
        console.error("Blad rezerwacji pojazdu:", error);
        res.status(500).json({ message: "Nie udalo sie zarezerwowac pojazdu" });
    }
});

module.exports = router;