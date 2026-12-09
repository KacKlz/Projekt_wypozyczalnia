const express = require("express");

const Car = require("../models/Car");
const CarImage = require("../models/CarImage");
const Settings = require("../models/Settings");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

// GET /api/featured
// Public: is the section turned on, and which cars are featured
router.get("/", async (req, res) => {
    try {
        const settings = await Settings.findOne();

        // No settings document yet means the section was never turned off
        const enabled = settings ? settings.featured_section_enabled : true;

        let cars = [];

        if (enabled) {
            // lean() returns plain objects with every field from the database (year, generation, ...)
            const featuredCars = await Car.find({ is_featured: true }).sort({ make: 1, model: 1 }).lean();

            // Same as GET /api/vehicles: attach the main image from the "cars_images" collection
            cars = await Promise.all(
                featuredCars.map(async (car) => {
                    const mainImage = await CarImage.findOne({
                        vehicle_id: car._id,
                        is_main: true
                    });

                    return {
                        ...car,
                        image_url: mainImage?.image_url || ""
                    };
                })
            );
        }

        return res.json({ enabled, cars });

    } catch (error) {
        console.error("Error loading featured cars:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
});

// PUT /api/featured
// Admins only: turns the whole section on or off
router.put("/", requireAdmin, async (req, res) => {
    try {
        if (!req.body || typeof req.body.enabled !== "boolean") {
            return res.status(400).json({
                message: "Invalid settings data"
            });
        }

        // Creates the settings document the first time
        const settings = await Settings.findOneAndUpdate(
            {},
            { $set: { featured_section_enabled: req.body.enabled } },
            { upsert: true, returnDocument: "after" }
        );

        return res.json({ enabled: settings.featured_section_enabled });

    } catch (error) {
        console.error("Error saving featured section settings:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
});

module.exports = router;
