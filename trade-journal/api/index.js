const { app, connectMongo } = require('../server');

module.exports = async (req, res) => {
  try {
    await connectMongo();
    return app(req, res);
  } catch (err) {
    // Keep response minimal; expose message for quick debugging
    res.statusCode = 500;
    return res.end(`Server error: ${err.message}`);
  }
};

