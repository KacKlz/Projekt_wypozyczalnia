const express = require("express");
const mongoose = require("mongoose");
const Vehicle = require("../models/Vehicle");
const Booking = require("../models/Booking");
const authMiddleware = require("../middleware/auth");
const CarImage = require("../models/CarImage");

const router = express.Router();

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

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

        const vehicle = await Vehicle.findById(id);
        if (!vehicle) {
            return res.status(404).json({ message: "Nie znaleziono pojazdu" });
        }

        if (vehicle.is_rented) {
            return res.status(400).json({ message: "Ten pojazd jest już wypożyczony" });
        }

        vehicle.is_rented = true;
        await vehicle.save();

        // Create a matching Booking document for the authenticated user
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const bookingNumber = `BK-${new Date().getFullYear()}-${randomNum}`;

        const specs = [
            vehicle.fuel_type || null,
            vehicle.doors ? `${vehicle.doors} doors` : null,
            vehicle.avg_fuel_consumption ? `${vehicle.avg_fuel_consumption} L/100km` : null,
            vehicle.mileage ? `${vehicle.mileage.toLocaleString()} km` : null
        ].filter(Boolean);

        const newBooking = await Booking.create({
            userId: req.userId,
            vehicleId: vehicle._id,
            bookingNumber,
            carName: `${vehicle.make} ${vehicle.model}`,
            category: vehicle.fuel_type || null,
            plate: null,
            image: null,
            status: "active",
            statusLabel: "Active",
            pickupDate: null,
            pickupLocation: null,
            returnDate: null,
            returnLocation: null,
            duration: null,
            dailyRate: vehicle.daily_rate ? `${vehicle.daily_rate} PLN` : null,
            totalPrice: null,
            paymentStatus: null,
            specs: specs.length > 0 ? specs : null,
            details: null
        });

        res.json({
            ...vehicle.toObject(),
            booking: newBooking
        });
    } catch (error) {
        console.error("Blad rezerwacji pojazdu:", error);
        res.status(500).json({ message: "Nie udalo sie zarezerwowac pojazdu" });
    }
});

module.exports = router;