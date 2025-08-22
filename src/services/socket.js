const jwt = require('jsonwebtoken');

module.exports = {
  initialize(io, fastify) {
    io.on('connection', (socket) => {
      fastify.log.info(`Client connected: ${socket.id}`);

      // Authenticate socket connection
      socket.on('authenticate', async (token) => {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
          socket.userId = decoded.id;
          socket.join(decoded.id); // Join user-specific room
          socket.emit('authenticated', { userId: decoded.id });
          
          fastify.log.info(`Socket authenticated for user: ${decoded.id}`);
        } catch (error) {
          socket.emit('authentication_error', { error: 'Invalid token' });
          fastify.log.error('Socket authentication error:', error);
        }
      });

      // Join project room
      socket.on('join-project', async (projectId) => {
        try {
          if (!socket.userId) {
            socket.emit('error', { error: 'Authentication required' });
            return;
          }

          // Verify user has access to project
          const Project = fastify.mongoose.model('Project');
          const project = await Project.findOne({ 
            _id: projectId, 
            $or: [
              { owner: socket.userId },
              { collaborators: socket.userId }
            ]
          });
          
          if (project) {
            socket.join(`project:${projectId}`);
            socket.emit('project-joined', { projectId });
            
            // Log activity
            const UserActivity = fastify.mongoose.model('UserActivity');
            const activity = new UserActivity({
              user: socket.userId,
              action: 'joined_project',
              details: { projectId }
            });
            await activity.save();
          }
        } catch (error) {
          fastify.log.error('Error joining project room:', error);
        }
      });

      // Leave project room
      socket.on('leave-project', (projectId) => {
        socket.leave(`project:${projectId}`);
        socket.emit('project-left', { projectId });
      });

      // Real-time database changes
      socket.on('db-change', async (data) => {
        try {
          if (!socket.userId) {
            socket.emit('error', { error: 'Authentication required' });
            return;
          }

          // Broadcast to all users in the project
          socket.to(`project:${data.projectId}`).emit('db-update', data);
          
          // Log activity
          const UserActivity = fastify.mongoose.model('UserActivity');
          const activity = new UserActivity({
            user: socket.userId,
            action: 'database_change',
            details: data
          });
          await activity.save();
        } catch (error) {
          fastify.log.error('Error handling DB change:', error);
        }
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        fastify.log.info(`Client disconnected: ${socket.id}`);
      });
    });
  }
};