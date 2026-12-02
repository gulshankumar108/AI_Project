const mongoose = require("mongoose");

module.exports = mongoose.model("Visit", new mongoose.Schema({
  household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  visitDate: { type: Date, required: true },
  notes: { type: String, default: "", trim: true },
  observations: { type: String, default: "", trim: true },
  createdAt: { type: Date, default: Date.now },
}));
