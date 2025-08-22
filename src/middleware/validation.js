const fp = require('fastify-plugin');

async function validationMiddleware(fastify, options) {
  // Add validation for common request types
  fastify.addHook('preValidation', async (request, reply) => {
    // Validate JSON body for POST/PUT requests
    if (['POST', 'PUT'].includes(request.method) && request.body) {
      try {
        JSON.parse(JSON.stringify(request.body)); // Simple validation
      } catch (error) {
        reply.status(400).send({ error: 'Invalid JSON format' });
      }
    }
  });
}

module.exports = fp(validationMiddleware);