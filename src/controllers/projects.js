module.exports = (fastify) => {
  return {
    // Get all user projects
    getProjects: async (request, reply) => {
      try {
        const userId = request.user.id;
        const Project = fastify.mongoose.model('Project');
        const projects = await Project.find({
          $or: [
            { owner: userId },
            { collaborators: userId }
          ]
        }).populate('owner', 'name email');
        
        reply.send({ projects });
      } catch (error) {
        fastify.log.error('Error fetching projects:', error);
        reply.status(500).send({ error: 'Failed to fetch projects' });
      }
    },

    // Create a new project
    createProject: async (request, reply) => {
      const session = await fastify.mongoose.startSession();
      session.startTransaction();
      
      try {
        const userId = request.user.id;
        const { name, description } = request.body;
        
        const Subscription = fastify.mongoose.model('Subscription');
        // Check subscription limits
        const subscription = await Subscription.findOne({
          user: userId,
          status: 'active',
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: { $gt: new Date() } }
          ]
        });
        
        if (!subscription) {
          await session.abortTransaction();
          return reply.status(400).send({ error: 'No active subscription' });
        }
        
        const Project = fastify.mongoose.model('Project');
        // Check project limit
        const projectCount = await Project.countDocuments({ owner: userId });
        if (projectCount >= subscription.limits.projects) {
          await session.abortTransaction();
          return reply.status(400).send({ 
            error: `Plan limit exceeded. Maximum ${subscription.limits.projects} projects allowed.` 
          });
        }
        
        // Create project
        const project = new Project({
          name,
          description,
          owner: userId
        });
        
        await project.save({ session });
        await session.commitTransaction();
        
        // Send real-time notification
        fastify.io.to(userId).emit('project:created', {
          message: `Project "${name}" created successfully`,
          project
        });
        
        reply.send({ 
          message: 'Project created successfully',
          project 
        });
        
      } catch (error) {
        await session.abortTransaction();
        fastify.log.error('Error creating project:', error);
        reply.status(500).send({ error: 'Failed to create project' });
      } finally {
        session.endSession();
      }
    },

    // Get a specific project
    getProject: async (request, reply) => {
      try {
        const userId = request.user.id;
        const projectId = request.params.id;
        
        const Project = fastify.mongoose.model('Project');
        const project = await Project.findOne({
          _id: projectId,
          $or: [
            { owner: userId },
            { collaborators: userId }
          ]
        }).populate('owner', 'name email');
        
        if (!project) {
          return reply.status(404).send({ error: 'Project not found' });
        }
        
        reply.send({ project });
      } catch (error) {
        fastify.log.error('Error fetching project:', error);
        reply.status(500).send({ error: 'Failed to fetch project' });
      }
    },

    // Update a project
    updateProject: async (request, reply) => {
      try {
        const userId = request.user.id;
        const projectId = request.params.id;
        const updates = request.body;
        
        const Project = fastify.mongoose.model('Project');
        const project = await Project.findOneAndUpdate(
          { 
            _id: projectId,
            $or: [
              { owner: userId },
              { collaborators: userId }
            ]
          },
          updates,
          { new: true, runValidators: true }
        );
        
        if (!project) {
          return reply.status(404).send({ error: 'Project not found' });
        }
        
        // Send real-time notification to all collaborators
        const room = `project:${projectId}`;
        fastify.io.to(room).emit('project:updated', {
          message: 'Project updated',
          project
        });
        
        reply.send({ 
          message: 'Project updated successfully',
          project 
        });
      } catch (error) {
        fastify.log.error('Error updating project:', error);
        reply.status(500).send({ error: 'Failed to update project' });
      }
    },

    // Delete a project
    deleteProject: async (request, reply) => {
      try {
        const userId = request.user.id;
        const projectId = request.params.id;
        
        const Project = fastify.mongoose.model('Project');
        const project = await Project.findOneAndDelete({
          _id: projectId,
          owner: userId // Only owner can delete
        });
        
        if (!project) {
          return reply.status(404).send({ error: 'Project not found' });
        }
        
        // Send real-time notification
        fastify.io.to(userId).emit('project:deleted', {
          message: `Project "${project.name}" deleted successfully`,
          projectId
        });
        
        reply.send({ message: 'Project deleted successfully' });
      } catch (error) {
        fastify.log.error('Error deleting project:', error);
        reply.status(500).send({ error: 'Failed to delete project' });
      }
    }
  };
};