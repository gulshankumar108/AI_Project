const mongoose = require("mongoose");

module.exports = mongoose.model("FollowUp", new mongoose.Schema({
  household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  description: { type: String, required: true, trim: true },
  dueDate: { type: Date, required: true },
  status: { type: String, enum: ["pending", "completed"], default: "pending" },
  createdAt: { type: Date, default: Date.now },
}));
