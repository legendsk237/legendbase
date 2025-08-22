module.exports = (fastify) => {
  return {
    // Create a cloud function
    createFunction: async (request, reply) => {
      const session = await fastify.mongoose.startSession();
      session.startTransaction();
      
      try {
        const userId = request.user.id;
        const { name, code, projectId, triggers } = request.body;
        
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
        
        const Function = fastify.mongoose.model('Function');
        // Check function limit
        const functionCount = await Function.countDocuments({ owner: userId });
        if (functionCount >= subscription.limits.functions) {
          await session.abortTransaction();
          return reply.status(400).send({ 
            error: `Plan limit exceeded. Maximum ${subscription.limits.functions} functions allowed.` 
          });
        }
        
        // Create function
        const func = new Function({
          name,
          code,
          triggers,
          project: projectId,
          owner: userId
        });
        
        await func.save({ session });
        await session.commitTransaction();
        
        reply.send({ 
          message: 'Function created successfully',
          function: func 
        });
        
      } catch (error) {
        await session.abortTransaction();
        fastify.log.error('Error creating function:', error);
        reply.status(500).send({ error: 'Failed to create function' });
      } finally {
        session.endSession();
      }
    },

    // Get user functions
    getFunctions: async (request, reply) => {
      try {
        const userId = request.user.id;
        const { projectId } = request.query;
        
        const Function = fastify.mongoose.model('Function');
        const query = { owner: userId };
        if (projectId) {
          query.project = projectId;
        }
        
        const functions = await Function.find(query).sort({ createdAt: -1 });
        reply.send({ functions });
      } catch (error) {
        fastify.log.error('Error fetching functions:', error);
        reply.status(500).send({ error: 'Failed to fetch functions' });
      }
    },

    // Get a specific function
    getFunction: async (request, reply) => {
      try {
        const userId = request.user.id;
        const functionId = request.params.id;
        
        const Function = fastify.mongoose.model('Function');
        const func = await Function.findOne({ _id: functionId, owner: userId });
        if (!func) {
          return reply.status(404).send({ error: 'Function not found' });
        }
        
        reply.send({ function: func });
      } catch (error) {
        fastify.log.error('Error fetching function:', error);
        reply.status(500).send({ error: 'Failed to fetch function' });
      }
    },

    // Update a function
    updateFunction: async (request, reply) => {
      try {
        const userId = request.user.id;
        const functionId = request.params.id;
        const updates = request.body;
        
        const Function = fastify.mongoose.model('Function');
        const func = await Function.findOneAndUpdate(
          { _id: functionId, owner: userId },
          updates,
          { new: true, runValidators: true }
        );
        
        if (!func) {
          return reply.status(404).send({ error: 'Function not found' });
        }
        
        reply.send({ 
          message: 'Function updated successfully',
          function: func 
        });
      } catch (error) {
        fastify.log.error('Error updating function:', error);
        reply.status(500).send({ error: 'Failed to update function' });
      }
    },

    // Delete a function
    deleteFunction: async (request, reply) => {
      try {
        const userId = request.user.id;
        const functionId = request.params.id;
        
        const Function = fastify.mongoose.model('Function');
        const func = await Function.findOneAndDelete({ _id: functionId, owner: userId });
        if (!func) {
          return reply.status(404).send({ error: 'Function not found' });
        }
        
        reply.send({ message: 'Function deleted successfully' });
      } catch (error) {
        fastify.log.error('Error deleting function:', error);
        reply.status(500).send({ error: 'Failed to delete function' });
      }
    },

    // Execute a function
    executeFunction: async (request, reply) => {
      try {
        const userId = request.user.id;
        const functionId = request.params.id;
        const { data } = request.body;
        
        const Function = fastify.mongoose.model('Function');
        const func = await Function.findOne({ _id: functionId, owner: userId });
        if (!func) {
          return reply.status(404).send({ error: 'Function not found' });
        }
        
        // In a real implementation, you would execute the function code
        // This is a simplified example
        try {
          // Note: In production, you should use a secure sandboxed environment
          // like AWS Lambda, Google Cloud Functions, or a secure VM
          const result = {
            message: 'Function executed successfully',
            output: `Executed function ${func.name} with data: ${JSON.stringify(data)}`,
            executionTime: Date.now()
          };
          
          reply.send(result);
        } catch (executionError) {
          fastify.log.error('Function execution error:', executionError);
          reply.status(500).send({ error: 'Function execution failed' });
        }
      } catch (error) {
        fastify.log.error('Error executing function:', error);
        reply.status(500).send({ error: 'Failed to execute function' });
      }
    }
  };
};