const mongoose = require('mongoose');

const tradeSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  pair: { type: String, required: true },
  session: { type: String, enum: ['London', 'New York', 'Asia'], required: true },
  direction: { type: String, enum: ['LONG', 'SHORT'], required: true },
  pnl: { type: Number, required: true },
  followed: { type: Boolean, default: false },
  be: { type: Boolean, default: false },
  entryWindow: { type: String, default: '' },
  model: { type: String, default: 'Model 1' },
  positiveTags: [{ type: String }],
  negativeTags: [{ type: String }],
  account: { type: String, default: 'Account1' },
  notes: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Trade', tradeSchema);
