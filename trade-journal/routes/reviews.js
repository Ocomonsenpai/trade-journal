const express = require('express');
const router = express.Router();
const Review = require('../models/Review');

router.get('/:date', async (req, res) => {
  try {
    const review = await Review.findOne({ date: req.params.date });
    res.json(review || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { date } = req.body;
    const review = await Review.findOneAndUpdate(
      { date },
      req.body,
      { upsert: true, new: true, runValidators: true }
    );
    res.json(review);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
