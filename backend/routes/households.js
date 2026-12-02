const express = require("express");
const Household = require("../models/Household");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requireRole("ASHA"));

router.post("/", async (req, res, next) => {
  try {
    const { householdIdentifier, village, familyMembersCount, notes } = req.body;
    if (!householdIdentifier || !village || !familyMembersCount) {
      return res.status(400).json({ message: "Household identifier, village, and family count are required" });
    }
    const record = await Household.create({
      householdIdentifier, village, familyMembersCount, notes,
      assignedWorker: req.user.id,
    });
    res.status(201).json(record);
  } catch (error) { next(error); }
});

router.get("/", async (req, res, next) => {
  try {
    const search = (req.query.search || "").trim();
    const filter = { assignedWorker: req.user.id };
    if (search) filter.$or = [
      { householdIdentifier: new RegExp(search, "i") },
      { village: new RegExp(search, "i") },
    ];
    res.json(await Household.find(filter).sort({ updatedAt: -1 }));
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const record = await Household.findOne({ _id: req.params.id, assignedWorker: req.user.id });
    if (!record) return res.status(404).json({ message: "Household not found" });
    res.json(record);
  } catch (error) { next(error); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const record = await Household.findOneAndUpdate(
      { _id: req.params.id, assignedWorker: req.user.id },
      { ...req.body, assignedWorker: req.user.id, updatedAt: new Date() },
      { new: true, runValidators: true }
    );
    if (!record) return res.status(404).json({ message: "Household not found" });
    res.json(record);
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const record = await Household.findOneAndDelete({ _id: req.params.id, assignedWorker: req.user.id });
    if (!record) return res.status(404).json({ message: "Household not found" });
    res.status(204).send();
  } catch (error) { next(error); }
});

module.exports = router;
