const dns = require("dns");

dns.setServers([
    "1.1.1.1",
    "8.8.8.8"
]);

require("dotenv").config({
    path: require("path").join(__dirname, ".env")
});

const mongoose = require("mongoose");
const Vehicle = require("./models/Vehicle");

const cars = [
    {
        make: "Toyota",
        model: "Corolla",
        generation: "E210",
        year: 2021,
        body_type: "Sedan",
        transmission: "Automatic"
    },
    {
        make: "Volkswagen",
        model: "Golf",
        generation: "VIII",
        year: 2020,
        body_type: "Hatchback",
        transmission: "Automatic"
    },
    {
        make: "Ford",
        model: "Focus",
        generation: "MK4",
        year: 2020,
        body_type: "Hatchback",
        transmission: "Manual"
    },
    {
        make: "BMW",
        model: "3 Series",
        generation: "G20",
        year: 2020,
        body_type: "Sedan",
        transmission: "Automatic"
    },
    {
        make: "Mercedes-Benz",
        model: "C-Class",
        generation: "W205",
        year: 2019,
        body_type: "Sedan",
        transmission: "Automatic"
    },
    {
        make: "Tesla",
        model: "Model 3",
        generation: "I",
        year: 2021,
        body_type: "Sedan",
        transmission: "Automatic"
    },
    {
        make: "Skoda",
        model: "Octavia",
        generation: "IV",
        year: 2021,
        body_type: "Liftback",
        transmission: "Manual"
    },
    {
        make: "Hyundai",
        model: "i30",
        generation: "III (PD)",
        year: 2020,
        body_type: "Hatchback",
        transmission: "Manual"
    },
    {
        make: "Renault",
        model: "Clio",
        generation: "V",
        year: 2021,
        body_type: "Hatchback",
        transmission: "Manual"
    },
    {
        make: "Volvo",
        model: "XC60",
        generation: "II",
        year: 2020,
        body_type: "SUV",
        transmission: "Automatic"
    },
    {
        make: "Kia",
        model: "Sportage",
        generation: "V",
        year: 2022,
        body_type: "SUV",
        transmission: "Automatic"
    },
    {
        make: "Mazda",
        model: "3",
        generation: "IV (BP)",
        year: 2020,
        body_type: "Hatchback",
        transmission: "Automatic"
    },
    {
        make: "Peugeot",
        model: "208",
        generation: "II",
        year: 2021,
        body_type: "Hatchback",
        transmission: "Manual"
    },
    {
        make: "Nissan",
        model: "Qashqai",
        generation: "III (J12)",
        year: 2022,
        body_type: "SUV",
        transmission: "Automatic"
    }
];

async function updateCars() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB");

        // Sprawdzamy, czy wszystkie samochody istnieją
        const existingCars = await Vehicle.find({
            $or: cars.map(({ make, model }) => ({ make, model }))
        }).select("_id make model").lean();

        const existingMap = new Map(
            existingCars.map(car => [
                `${car.make}|${car.model}`,
                car._id
            ])
        );

        const missingCars = cars.filter(
            car => !existingMap.has(`${car.make}|${car.model}`)
        );

        if (missingCars.length > 0) {
            console.error("Nie znaleziono samochodów:");

            missingCars.forEach(car => {
                console.error(`${car.make} ${car.model}`);
            });

            return;
        }

        // Aktualizujemy bezpośrednio kolekcję MongoDB
        const collection = mongoose.connection.collection("cars");

        const result = await collection.bulkWrite(
            cars.map(car => ({
                updateOne: {
                    filter: {
                        _id: existingMap.get(`${car.make}|${car.model}`)
                    },
                    update: {
                        $set: {
                            generation: car.generation,
                            year: car.year,
                            body_type: car.body_type,
                            transmission: car.transmission
                        }
                    }
                }
            }))
        );

        console.log("Aktualizacja zakończona!");
        console.log("Znaleziono samochodów:", existingCars.length);
        console.log("Dopasowano dokumentów:", result.matchedCount);
        console.log("Zmodyfikowano dokumentów:", result.modifiedCount);

    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB");
    }
}

updateCars().catch(error => {
    console.error("Wystąpił błąd:", error);
    process.exitCode = 1;
});
