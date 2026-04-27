const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true }, // YYYY-MM-DD
  dailyNotes: { type: String, default: '' },
  marketObservations: { type: String, default: '' },
  ruleAdherence: [{ type: Boolean }],
  weeklyTargetPnl: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Review', reviewSchema);
