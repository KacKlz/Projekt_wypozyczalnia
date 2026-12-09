const mongoose = require("mongoose");

const carImageSchema = new mongoose.Schema(
  {
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },

    image_url: {
      type: String,
      required: true,
      trim: true,
    },

    is_main: {
      type: Boolean,
      default: false,
    },

    sort_order: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "CarImage",
  carImageSchema,
  "cars_images"
);
