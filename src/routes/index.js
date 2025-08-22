const fp = require('fastify-plugin');

async function routes(fastify, options) {
  // Import controllers
  const authController = require('../controllers/auth')(fastify);
  const projectsController = require('../controllers/projects')(fastify);
  const storageController = require('../controllers/storage')(fastify);
  const functionsController = require('../controllers/functions')(fastify);
  const paymentsController = require('../controllers/payments')(fastify);
  const adminController = require('../controllers/admin')(fastify);
  const analyticsController = require('../controllers/analytics')(fastify);

  // Authentication routes
  fastify.post('/auth/register', authController.register);
  fastify.post('/auth/login', authController.login);
  fastify.post('/auth/refresh', authController.refreshToken);
  fastify.post('/auth/logout', { preValidation: [fastify.authenticate] }, authController.logout);

  // Project routes
  fastify.get('/projects', { preValidation: [fastify.authenticate] }, projectsController.getProjects);
  fastify.post('/projects', { preValidation: [fastify.authenticate] }, projectsController.createProject);
  fastify.get('/projects/:id', { preValidation: [fastify.authenticate] }, projectsController.getProject);
  fastify.put('/projects/:id', { preValidation: [fastify.authenticate] }, projectsController.updateProject);
  fastify.delete('/projects/:id', { preValidation: [fastify.authenticate] }, projectsController.deleteProject);

  // Storage routes
  fastify.post('/storage/upload', { preValidation: [fastify.authenticate] }, storageController.uploadFile);
  fastify.get('/storage/files', { preValidation: [fastify.authenticate] }, storageController.getFiles);
  fastify.get('/storage/files/:id', { preValidation: [fastify.authenticate] }, storageController.getFile);
  fastify.delete('/storage/files/:id', { preValidation: [fastify.authenticate] }, storageController.deleteFile);
  fastify.post('/storage/backup', { preValidation: [fastify.authenticate] }, storageController.createBackup);
  fastify.post('/storage/restore', { preValidation: [fastify.authenticate] }, storageController.restoreBackup);

  // Cloud Functions routes
  fastify.post('/functions', { preValidation: [fastify.authenticate] }, functionsController.createFunction);
  fastify.get('/functions', { preValidation: [fastify.authenticate] }, functionsController.getFunctions);
  fastify.get('/functions/:id', { preValidation: [fastify.authenticate] }, functionsController.getFunction);
  fastify.put('/functions/:id', { preValidation: [fastify.authenticate] }, functionsController.updateFunction);
  fastify.delete('/functions/:id', { preValidation: [fastify.authenticate] }, functionsController.deleteFunction);
  fastify.post('/functions/:id/execute', { preValidation: [fastify.authenticate] }, functionsController.executeFunction);

  // Payment routes
  fastify.get('/plans', { preValidation: [fastify.authenticate] }, paymentsController.getPlans);
  fastify.post('/purchase', { preValidation: [fastify.authenticate] }, paymentsController.purchasePlan);
  fastify.get('/subscription', { preValidation: [fastify.authenticate] }, paymentsController.getSubscription);

  // Analytics routes
  fastify.get('/analytics/usage', { preValidation: [fastify.authenticate] }, analyticsController.getUsage);
  fastify.get('/analytics/activity', { preValidation: [fastify.authenticate] }, analyticsController.getActivity);

  // Admin routes (RBAC protected)
  fastify.get('/admin/users', { 
    preValidation: [fastify.authenticate, fastify.requireRole('admin')] 
  }, adminController.getUsers);
  
  fastify.get('/admin/stats', { 
    preValidation: [fastify.authenticate, fastify.requireRole('admin')] 
  }, adminController.getStats);
  
  fastify.put('/admin/users/:id/subscription', { 
    preValidation: [fastify.authenticate, fastify.requireRole('admin')] 
  }, adminController.updateUserSubscription);
}

module.exports = fp(routes);