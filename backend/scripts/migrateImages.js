require("dotenv").config();

const dns = require("dns");

dns.setServers([
  "1.1.1.1",
  "8.8.8.8"
]);

const mongoose = require("mongoose");

const Vehicle = require("../models/Vehicle");
const CarImage = require("../models/CarImage");

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);

  const vehicles = await Vehicle.find();

  for (const vehicle of vehicles) {
    if (!vehicle.image_url) continue;

    const exists = await CarImage.findOne({
      vehicle_id: vehicle._id,
      is_main: true,
    });

    if (exists) continue;

    await CarImage.create({
      vehicle_id: vehicle._id,
      image_url: vehicle.image_url,
      is_main: true,
      sort_order: 1,
    });

    console.log(`Migrated ${vehicle.make} ${vehicle.model}`);
  }

  console.log("Done");
  process.exit();
}

migrate();