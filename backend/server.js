require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const dns = require("dns");
const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/auth");
const vehicleRoutes = require("./routes/vehicles");
const bookingRoutes = require("./routes/bookings");
const cors = require("cors");
const contactRoutes = require("./routes/contactRoutes");
const adminCarsRoutes = require("./routes/adminCars");
const usersRoutes = require("./routes/users");
const featuredRoutes = require("./routes/featured");

const PORT = process.env.PORT || 3001;

dns.setServers([
    "8.8.8.8",
    "8.8.4.4",
    "1.1.1.1"
]);

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    })
);


app.use("/api/auth", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin/cars", adminCarsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/featured", featuredRoutes);

if (!process.env.MONGO_URI) {
    console.error("Blad: brak MONGO_URI w pliku .env");
    process.exit(1);
}

if (!process.env.JWT_SECRET) {
    console.error("Blad: brak JWT_SECRET w pliku .env");
    process.exit(1);
}

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("Polaczono z MongoDB Atlas");
    })
    .catch((error) => {
        console.error("Blad polaczenia z MongoDB:", error);
        process.exit(1);
    });

app.get("/api", (req, res) => {
    res.json({ message: "Backend dziala" });
});

app.listen(PORT, (error) => {
    if (error) {
        console.error("Blad uruchomienia serwera:", error.message);
        process.exit(1);
    }
    console.log(`Serwer dziala na porcie ${PORT}`);
});
