const mongoose = require("mongoose");

module.exports = mongoose.model("SavedContent", new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  contentId: { type: String, required: true, trim: true },
  savedAt: { type: Date, default: Date.now },
}));
