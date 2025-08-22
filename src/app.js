const fastify = require('fastify')({
  logger: true,
  trustProxy: true
});
const socketIO = require('socket.io');
const mongoose = require('mongoose');
const path = require('path');

// Import configurations
const databaseConfig = require('./config/database');
const mesombConfig = require('./config/mesomb');

// Import middleware
const authMiddleware = require('./middleware/auth');
const rateLimitMiddleware = require('./middleware/rateLimit');
const validationMiddleware = require('./middleware/validation');

// Import routes
const routes = require('./routes');

// Import services
const socketService = require('./services/socket');
const notificationService = require('./services/notifications');

class LegendBase {
  constructor() {
    this.fastify = fastify;
    this.io = null;
    this.db = null;

    // Add mongoose to fastify instance for easy access
    this.fastify.decorate('mongoose', mongoose);
  }

  async initialize() {
    try {
      // Connect to MongoDB
      await this.connectDatabase();

      // Register middleware
      await this.registerMiddleware();

      // Register routes
      await this.registerRoutes();

      // Initialize services
      await this.initializeServices();

      // Initialize Socket.io
      await this.initializeSocketIO();

      this.fastify.log.info('Legend Base initialized successfully');
    } catch (error) {
      this.fastify.log.error('Failed to initialize Legend Base:', error);
      console.error(error); //
      process.exit(1);
    }
  }

  async connectDatabase() {
    try {
      await mongoose.connect(databaseConfig.uri, databaseConfig.options);
      this.db = mongoose.connection;
      this.fastify.log.info('Connected to MongoDB');
    } catch (error) {
      this.fastify.log.error('MongoDB connection error:', error);
      throw error;
    }
  }

  async registerMiddleware() {
    // Rate limiting
    this.fastify.register(rateLimitMiddleware);

    // Authentication
    this.fastify.register(authMiddleware);

    // Validation
    this.fastify.register(validationMiddleware);

    // CORS
    this.fastify.register(require('@fastify/cors'), {
      origin: true,
      credentials: true
    });

    // Multipart support for file uploads
    this.fastify.register(require('@fastify/multipart'), {
      limits: {
        fileSize: 500 * 1024 * 1024, // 500MB limit
        files: 1
      }
    });

    // Add error handler
    this.fastify.setErrorHandler((error, request, reply) => {
      this.fastify.log.error(error);
      reply.status(500).send({ error: 'Internal Server Error' });
    });
  }

  async registerRoutes() {
    this.fastify.register(routes, { prefix: '/api/v1' });
  }

  async initializeServices() {
    // Initialize notification service
    notificationService.initialize(this.fastify);

    // Initialize storage service
    const storageService = require('./services/storage');
    storageService.initialize(this.fastify);
  }

  async initializeSocketIO() {
    this.io = socketIO(this.fastify.server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });

    socketService.initialize(this.io, this.fastify);
  }

  async start(port = 3000) {
    try {
      await this.fastify.listen({ port, host: '127.0.0.1' });
      this.fastify.log.info(`Legend Base server running on port ${port}`);
    } catch (error) {
      this.fastify.log.error('Failed to start server:', error);
      console.error(error); 
      process.exit(1);
    }
  }
}

module.exports = LegendBase;