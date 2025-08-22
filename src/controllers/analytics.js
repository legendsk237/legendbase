module.exports = (fastify) => {
  return {
    // Get usage analytics
    getUsage: async (request, reply) => {
      try {
        const userId = request.user.id;
        
        const Project = fastify.mongoose.model('Project');
        const File = fastify.mongoose.model('File');
        const UserActivity = fastify.mongoose.model('UserActivity');
        
        // Get project count
        const projectCount = await Project.countDocuments({ owner: userId });
        
        // Get storage usage
        const storageUsage = await File.aggregate([
          { $match: { owner: userId } },
          { $group: { _id: null, total: { $sum: '$size' } } }
        ]);
        
        const totalStorage = storageUsage.length > 0 ? storageUsage[0].total : 0;
        
        // Get function count
        const Function = fastify.mongoose.model('Function');
        const functionCount = await Function.countDocuments({ owner: userId });
        
        // Get recent activities
        const recentActivities = await UserActivity.find({ user: userId })
          .sort({ createdAt: -1 })
          .limit(10);
        
        reply.send({
          usage: {
            projects: projectCount,
            storage: totalStorage,
            functions: functionCount
          },
          recentActivities
        });
      } catch (error) {
        fastify.log.error('Error fetching usage analytics:', error);
        reply.status(500).send({ error: 'Failed to fetch usage analytics' });
      }
    },

    // Get user activity
    getActivity: async (request, reply) => {
      try {
        const userId = request.user.id;
        const { page = 1, limit = 20 } = request.query;
        const skip = (page - 1) * limit;
        
        const UserActivity = fastify.mongoose.model('UserActivity');
        const activities = await UserActivity.find({ user: userId })
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit));
        
        const total = await UserActivity.countDocuments({ user: userId });
        
        reply.send({
          activities,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        });
      } catch (error) {
        fastify.log.error('Error fetching activities:', error);
        reply.status(500).send({ error: 'Failed to fetch activities' });
      }
    }
  };
};