const fp = require('fastify-plugin');

async function rbacMiddleware(fastify, options) {
  // Role-based access control is already implemented in auth.js
  // This file is kept for future extensions
}

module.exports = fp(rbacMiddleware);