module.exports = (fastify) => {
  return {
    // Get all users
    getUsers: async (request, reply) => {
      try {
        const { page = 1, limit = 10 } = request.query;
        const skip = (page - 1) * limit;
        
        const User = fastify.mongoose.model('User');
        const users = await User.find()
          .select('-password')
          .skip(skip)
          .limit(parseInt(limit))
          .sort({ createdAt: -1 });
        
        const total = await User.countDocuments();
        
        reply.send({
          users,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        });
      } catch (error) {
        fastify.log.error('Error fetching users:', error);
        reply.status(500).send({ error: 'Failed to fetch users' });
      }
    },

    // Get admin stats
    getStats: async (request, reply) => {
      try {
        const User = fastify.mongoose.model('User');
        const Project = fastify.mongoose.model('Project');
        const Subscription = fastify.mongoose.model('Subscription');
        const File = fastify.mongoose.model('File');
        const UserActivity = fastify.mongoose.model('UserActivity');
        
        const totalUsers = await User.countDocuments();
        const totalProjects = await Project.countDocuments();
        const activeSubscriptions = await Subscription.countDocuments({ status: 'active' });
        
        // Get storage usage
        const storageUsage = await File.aggregate([
          { $group: { _id: null, total: { $sum: '$size' } } }
        ]);
        
        const totalStorage = storageUsage.length > 0 ? storageUsage[0].total : 0;
        
        // Get recent activities
        const recentActivities = await UserActivity.find()
          .populate('user', 'name email')
          .sort({ createdAt: -1 })
          .limit(10);
        
        reply.send({
          stats: {
            totalUsers,
            totalProjects,
            activeSubscriptions,
            totalStorage
          },
          recentActivities
        });
      } catch (error) {
        fastify.log.error('Error fetching stats:', error);
        reply.status(500).send({ error: 'Failed to fetch stats' });
      }
    },

    // Update user subscription
    updateUserSubscription: async (request, reply) => {
      try {
        const userId = request.params.id;
        const { plan, status } = request.body;
        
        const User = fastify.mongoose.model('User');
        const user = await User.findById(userId);
        if (!user) {
          return reply.status(404).send({ error: 'User not found' });
        }
        
        const Subscription = fastify.mongoose.model('Subscription');
        // Find or create subscription
        let subscription = await Subscription.findOne({ user: userId });
        if (!subscription) {
          subscription = new Subscription({ user: userId });
        }
        
        if (plan) subscription.plan = plan;
        if (status) subscription.status = status;
        
        await subscription.save();
        
        reply.send({ 
          message: 'Subscription updated successfully',
          subscription 
        });
      } catch (error) {
        fastify.log.error('Error updating subscription:', error);
        reply.status(500).send({ error: 'Failed to update subscription' });
      }
    }
  };
};