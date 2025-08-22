require('dotenv').config();
const LegendBase = require('./app');

const server = new LegendBase();

// Handle graceful shutdown
process.on('SIGINT', async () => {
  server.fastify.log.info('Shutting down gracefully');
  await server.fastify.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  server.fastify.log.info('Shutting down gracefully');
  await server.fastify.close();
  process.exit(0);
});

// Initialize and start server
server.initialize().then(() => {
  server.start(process.env.PORT || 3000);
}).catch(error => {
  console.error('Failed to initialize server:', error);
  console.error(error); 
  process.exit(1);
});