module.exports = {
  uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/legend-base',
  options: {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  }
};