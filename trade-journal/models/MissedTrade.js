const mongoose = require('mongoose');

const missedTradeSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  pair: { type: String, required: true },
  session: { type: String, enum: ['London', 'New York', 'Asia'], required: true },
  direction: { type: String, enum: ['LONG', 'SHORT'], required: true },
  estimatedPnl: { type: Number, default: 0 },
  reasonMissed: { type: String, default: '' },
  entryWindow: { type: String, default: '' },
  model: { type: String, default: 'Model 1' },
  notes: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('MissedTrade', missedTradeSchema);
