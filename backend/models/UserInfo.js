const mongoose = require("mongoose");

const userInfoSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true,
            index: true,
        },
        vehicleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Vehicle",
            default: null,
        },
        bookingNumber: {
            type: String,
            default: null,
        },
        carName: {
            type: String,
            default: null,
        },
        firstName: {
            type: String,
            trim: true,
            default: "",
        },
        lastName: {
            type: String,
            trim: true,
            default: "",
        },
        email: {
            type: String,
            trim: true,
            default: "",
        },
        phone: {
            type: String,
            trim: true,
            default: "",
        },
        driverLicenseNumber: {
            type: String,
            trim: true,
            default: "",
        },
        dateOfBirth: {
            type: String,
            trim: true,
            default: "",
        },
        streetAddress: {
            type: String,
            trim: true,
            default: "",
        },
        city: {
            type: String,
            trim: true,
            default: "",
        },
        postalCode: {
            type: String,
            trim: true,
            default: "",
        },
        notes: {
            type: String,
            trim: true,
            default: "",
        },
    },
    {
        collection: "userInfo",
        timestamps: true,
    }
);

module.exports = mongoose.model("UserInfo", userInfoSchema);
