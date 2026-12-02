const express = require("express");
const Visit = require("../models/Visit");
const Household = require("../models/Household");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requireRole("ASHA"));

router.post("/", async (req, res, next) => {
  try {
    const { household, visitDate, notes, observations } = req.body;
    const owned = await Household.findOne({ _id: household, assignedWorker: req.user.id });
    if (!owned) return res.status(404).json({ message: "Household not found" });
    const record = await Visit.create({ household, worker: req.user.id, visitDate, notes, observations });
    res.status(201).json(await record.populate("household"));
  } catch (error) { next(error); }
});

router.get("/", async (_req, res, next) => {
  try {
    res.json(await Visit.find({ worker: _req.user.id }).populate("household").sort({ visitDate: -1 }));
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const record = await Visit.findOne({ _id: req.params.id, worker: req.user.id }).populate("household");
    if (!record) return res.status(404).json({ message: "Visit not found" });
    res.json(record);
  } catch (error) { next(error); }
});

router.put("/:id", async (req, res, next) => {
  try {
    if (req.body.household) {
      const owned = await Household.findOne({ _id: req.body.household, assignedWorker: req.user.id });
      if (!owned) return res.status(404).json({ message: "Household not found" });
    }
    const record = await Visit.findOneAndUpdate(
      { _id: req.params.id, worker: req.user.id },
      req.body,
      { new: true, runValidators: true }
    ).populate("household");
    if (!record) return res.status(404).json({ message: "Visit not found" });
    res.json(record);
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const record = await Visit.findOneAndDelete({ _id: req.params.id, worker: req.user.id });
    if (!record) return res.status(404).json({ message: "Visit not found" });
    res.status(204).send();
  } catch (error) { next(error); }
});

module.exports = router;
