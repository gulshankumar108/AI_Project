const mongoose = require("mongoose");

const householdSchema = new mongoose.Schema({
  householdIdentifier: { type: String, required: true, trim: true },
  village: { type: String, required: true, trim: true },
  familyMembersCount: { type: Number, required: true, min: 1 },
  notes: { type: String, default: "", trim: true },
  assignedWorker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Household", householdSchema);
