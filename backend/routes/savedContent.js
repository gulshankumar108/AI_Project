const express = require("express");
const SavedContent = require("../models/SavedContent");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

router.post("/", async (req, res, next) => {
  try {
    if (!req.body.contentId) return res.status(400).json({ message: "contentId is required" });
    const record = await SavedContent.findOneAndUpdate(
      { user: req.user.id, contentId: req.body.contentId },
      { $setOnInsert: { savedAt: new Date() } },
      { upsert: true, new: true }
    );
    res.status(201).json(record);
  } catch (error) { next(error); }
});

router.get("/", async (req, res, next) => {
  try {
    res.json(await SavedContent.find({ user: req.user.id }).sort({ savedAt: -1 }));
  } catch (error) { next(error); }
});

router.delete("/:contentId", async (req, res, next) => {
  try {
    await SavedContent.findOneAndDelete({ user: req.user.id, contentId: req.params.contentId });
    res.status(204).send();
  } catch (error) { next(error); }
});

module.exports = router;
