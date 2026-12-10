const express = require("express");
const mongoose = require("mongoose");

const Car = require("../models/Car");
const Booking = require("../models/Booking");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

// Every endpoint below is for admins only
router.use(requireAdmin);

const carFields = [
    "make",
    "model",
    "mileage",
    "daily_rate",
    "doors",
    "is_rented",
    "fuel_type",
    "avg_fuel_consumption"
];

// Takes only the car fields that were sent (never "_id" or anything else)
function getCarData(body) {
    const carData = {};

    for (const field of carFields) {
        if (body && body[field] !== undefined) {
            carData[field] = body[field];
        }
    }

    return carData;
}

function escapeRegex(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sendCarError(res, error, logText) {
    if (error.name === "ValidationError") {
        return res.status(400).json({
            message: "Invalid car data"
        });
    }

    console.error(logText, error);

    return res.status(500).json({
        message: "Server error"
    });
}

// GET /api/admin/cars
router.get("/", async (req, res) => {
    try {
        const cars = await Car.find().sort({ make: 1, model: 1 });

        return res.json(cars);

    } catch (error) {
        return sendCarError(res, error, "Error loading cars:");
    }
});

// POST /api/admin/cars
router.post("/", async (req, res) => {
    try {
        const car = await Car.create(getCarData(req.body));

        return res.status(201).json(car);

    } catch (error) {
        return sendCarError(res, error, "Error adding car:");
    }
});

// PUT /api/admin/cars/:id
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        const car = await Car.findById(req.params.id);

        if (!car) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        const wasRented = Boolean(car.is_rented);
        const previousMake = car.make;
        const previousModel = car.model;

        car.set(getCarData(req.body));
        await car.save();

        if (wasRented && !car.is_rented) {
            const previousCarName = `${previousMake} ${previousModel}`.trim();
            const activeBookings = await Booking.find({
                status: { $in: ["active", "upcoming"] },
                $or: [
                    { vehicleId: car._id },
                    ...(previousCarName
                        ? [{ vehicleId: null, carName: new RegExp(`^${escapeRegex(previousCarName)}$`, "i") }]
                        : [])
                ]
            });

            await Promise.all(
                activeBookings.map((booking) => {
                    booking.status = "completed";
                    booking.statusLabel = "Completed";
                    if (!booking.paymentStatus || booking.paymentStatus === "Paid Online") {
                        booking.paymentStatus = "Settled & Invoiced";
                    }
                    return booking.save();
                })
            );
        }

        return res.json(car);

    } catch (error) {
        return sendCarError(res, error, "Error updating car:");
    }
});

// PATCH /api/admin/cars/:id/featured
// Shows or hides the car in the "Featured cars" section on the home page
router.patch("/:id/featured", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        if (!req.body || typeof req.body.is_featured !== "boolean") {
            return res.status(400).json({
                message: "Invalid car data"
            });
        }

        const car = await Car.findByIdAndUpdate(
            req.params.id,
            { $set: { is_featured: req.body.is_featured } },
            { returnDocument: "after" }
        );

        if (!car) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        return res.json(car);

    } catch (error) {
        return sendCarError(res, error, "Error updating featured car:");
    }
});

// DELETE /api/admin/cars/:id
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        const car = await Car.findByIdAndDelete(req.params.id);

        if (!car) {
            return res.status(404).json({
                message: "Car not found"
            });
        }

        return res.json({
            message: "Car removed"
        });

    } catch (error) {
        return sendCarError(res, error, "Error removing car:");
    }
});

module.exports = router;
