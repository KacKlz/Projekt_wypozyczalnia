const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
    {
        make: { type: String, required: true, trim: true },
        model: { type: String, required: true, trim: true },
        generation: { type: String, trim: true },
        year: { type: Number },
        body_type: { type: String, trim: true },
        transmission: { type: String, enum: ["Manual", "Automatic"] },
        image_url: { type: String, trim: true, default: "" },
        mileage: { type: Number },
        daily_rate: { type: Number, required: true },
        doors: { type: Number },
        is_rented: { type: Boolean, default: false },
        fuel_type: { type: String, trim: true },
        avg_fuel_consumption: { type: Number },
        body_type: { type: String, trim: true },
        generation: { type: String, trim: true },
        transmission: { type: String, trim: true },
        year: { type: Number },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Vehicle", vehicleSchema, "cars");