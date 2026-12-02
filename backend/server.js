require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const householdRoutes = require("./routes/households");
const visitRoutes = require("./routes/visits");
const followUpRoutes = require("./routes/followups");
const savedContentRoutes = require("./routes/savedContent");

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/households", householdRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/followups", followUpRoutes);
app.use("/api/saved-content", savedContentRoutes);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    message: error.message || "An unexpected server error occurred",
  });
});


//hello

const port = process.env.PORT || 5001;

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB");
  app.listen(port, () => console.log(`AshaAssist API listening on port ${port}`));
}

start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
