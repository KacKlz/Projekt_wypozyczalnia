const mongoose = require("mongoose");

// Site-wide settings, kept as a single document in the "settings" collection
const settingsSchema = new mongoose.Schema({
    // Turns the "Featured cars" section on the home page on or off
    featured_section_enabled: {
        type: Boolean,
        default: true
    }
}, {
    versionKey: false
});

const Settings = mongoose.model("Settings", settingsSchema, "settings");

module.exports = Settings;
