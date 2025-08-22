const fp = require('fastify-plugin');
const { RateLimiterMemory } = require('rate-limiter-flexible');

async function rateLimitMiddleware(fastify, options) {
  // Create rate limiters for different endpoints
  const generalLimiter = new RateLimiterMemory({
    points: 100, // 100 requests
    duration: 60, // per 60 seconds
  });
  
  const authLimiter = new RateLimiterMemory({
    points: 10, // 10 requests
    duration: 300, // per 5 minutes
  });
  
  const uploadLimiter = new RateLimiterMemory({
    points: 5, // 5 requests
    duration: 60, // per 60 seconds
  });

  // General rate limiting middleware
  fastify.addHook('onRequest', async (request, reply) => {
    try {
      let limiter;
      
      // Apply different limits based on route
      if (request.url.startsWith('/api/v1/auth')) {
        limiter = authLimiter;
      } else if (request.url.startsWith('/api/v1/storage/upload')) {
        limiter = uploadLimiter;
      } else {
        limiter = generalLimiter;
      }
      
      // Use IP address as key
      const clientIp = request.ip;
      await limiter.consume(clientIp);
    } catch (rateLimitError) {
      reply.status(429).send({ error: 'Too many requests' });
    }
  });
}

module.exports = fp(rateLimitMiddleware);