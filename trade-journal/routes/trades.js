const express = require('express');
const router = express.Router();
const Trade = require('../models/Trade');

// GET all trades (with optional filters)
router.get('/', async (req, res) => {
  try {
    const { week, month, year } = req.query;
    let filter = {};

    if (week === 'true') {
      const now = new Date();
      const dayOfWeek = now.getDay();
      const monday = new Date(now);
      monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      monday.setHours(0, 0, 0, 0);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      sunday.setHours(23, 59, 59, 999);
      filter.date = { $gte: monday, $lte: sunday };
    } else if (month && year) {
      const start = new Date(parseInt(year), parseInt(month) - 1, 1);
      const end = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999);
      filter.date = { $gte: start, $lte: end };
    }

    const trades = await Trade.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(trades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET trades for a specific month (for calendar)
router.get('/calendar/:year/:month', async (req, res) => {
  try {
    const { year, month } = req.params;
    const start = new Date(parseInt(year), parseInt(month) - 1, 1);
    const end = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999);
    const trades = await Trade.find({ date: { $gte: start, $lte: end } }).sort({ date: 1 });
    res.json(trades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET analytics summary
router.get('/analytics', async (req, res) => {
  try {
    const trades = await Trade.find({});
    const total = trades.length;
    const wins = trades.filter(t => t.pnl > 0).length;
    const losses = trades.filter(t => t.pnl < 0).length;
    const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
    const grossWin = trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0);
    const grossLoss = Math.abs(trades.filter(t => t.pnl < 0).reduce((s, t) => s + t.pnl, 0));
    const winRate = total > 0 ? (wins / total) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 999 : 0;
    const followed = trades.filter(t => t.followed).length;
    const planAdherence = total > 0 ? (followed / total) * 100 : 0;
    const revenge = trades.filter(t => t.negativeTags && t.negativeTags.includes('revenge-trading')).length;
    const consistency = total > 0 ? Math.max(0, (1 - revenge / total)) * 100 : 0;

    res.json({
      total,
      wins,
      losses,
      totalPnl,
      grossWin,
      grossLoss,
      winRate: parseFloat(winRate.toFixed(1)),
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      planAdherence: parseFloat(planAdherence.toFixed(1)),
      consistency: parseFloat(consistency.toFixed(1)),
      returns: parseFloat(((totalPnl / 10000) * 100).toFixed(1))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create trade
router.post('/', async (req, res) => {
  try {
    const trade = new Trade(req.body);
    await trade.save();
    res.status(201).json(trade);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT update trade
router.put('/:id', async (req, res) => {
  try {
    const trade = await Trade.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!trade) return res.status(404).json({ error: 'Trade not found' });
    res.json(trade);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE trade
router.delete('/:id', async (req, res) => {
  try {
    const trade = await Trade.findByIdAndDelete(req.params.id);
    if (!trade) return res.status(404).json({ error: 'Trade not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
