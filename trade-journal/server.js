require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/trades', require('./routes/trades'));
app.use('/api/missed-trades', require('./routes/missedTrades'));
app.use('/api/reviews', require('./routes/reviews'));

// Serve index.html for all non-API routes (Express 5 / path-to-regexp: named wildcard, not bare '*')
app.get('/*path', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing MONGODB_URI environment variable');
  }
  await mongoose.connect(process.env.MONGODB_URI);
}

module.exports = { app, connectMongo };

// Local dev entrypoint (Vercel will import the app instead of listening here)
if (require.main === module) {
  connectMongo()
    .then(() => {
      console.log('✅ MongoDB connected');
      const PORT = process.env.PORT || 3000;
      app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
    })
    .catch((err) => {
      console.error('❌ MongoDB connection error:', err.message);
      process.exit(1);
    });
}
