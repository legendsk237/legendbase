module.exports = {
  initialize(fastify) {
    // Notification service is initialized
    fastify.log.info('Notification service initialized');
  },

  // Send notification to user
  async sendUserNotification(userId, message, data, fastify) {
    try {
      // Send real-time notification via Socket.io
      if (fastify.io) {
        fastify.io.to(userId).emit('notification', {
          message,
          data,
          timestamp: new Date()
        });
      }
      
      // Here you could also add email notifications, push notifications, etc.
      fastify.log.info(`Notification sent to user ${userId}: ${message}`);
    } catch (error) {
      fastify.log.error('Error sending notification:', error);
    }
  },

  // Broadcast notification to all users
  async broadcastNotification(message, data, fastify) {
    try {
      // Send real-time notification to all connected clients
      if (fastify.io) {
        fastify.io.emit('notification', {
          message,
          data,
          timestamp: new Date()
        });
      }
      
      fastify.log.info(`Broadcast notification: ${message}`);
    } catch (error) {
      fastify.log.error('Error broadcasting notification:', error);
    }
  }
};