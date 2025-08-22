const fp = require('fastify-plugin');
const jwt = require('jsonwebtoken');

async function authMiddleware(fastify, options) {
  // JWT authentication
  fastify.decorate('authenticate', async (request, reply) => {
    try {
      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({ error: 'Authentication required' });
      }

      const token = authHeader.substring(7);
      
      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
      request.user = decoded;
      
    } catch (error) {
      fastify.log.error('Authentication error:', error);
      reply.status(401).send({ error: 'Invalid token' });
    }
  });

  // Role-based access control
  fastify.decorate('requireRole', (role) => {
    return async (request, reply) => {
      if (request.user.role !== role) {
        return reply.status(403).send({ error: 'Insufficient permissions' });
      }
    };
  });
}

module.exports = fp(authMiddleware);