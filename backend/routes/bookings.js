const express = require("express");
const Booking = require("../models/Booking");
const Vehicle = require("../models/Vehicle");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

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
function formatBooking(doc) {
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
        image: doc.image || null,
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

        // Resolve missing vehicleId links from the cars collection and sync active bookings with vehicle.is_rented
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

                if (booking.status === "active" && vehicle && vehicle.is_rented === false) {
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

        return res.json(bookings.map(formatBooking));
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
            booking: formatBooking(booking)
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
            booking: formatBooking(booking)
        });
    } catch (error) {
        console.error("Blad oddawania pojazdu:", error);
        return res.status(500).json({ message: "Blad serwera podczas oddawania pojazdu" });
    }
});

module.exports = router;
