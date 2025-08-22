const { PaymentOperation, RandomGenerator } = require('@hachther/mesomb');

module.exports = (fastify) => {
  const paymentService = new PaymentOperation({
    applicationKey: process.env.MESOMB_APPLICATION_KEY,
    accessKey: process.env.MESOMB_ACCESS_KEY,
    secretKey: process.env.MESOMB_SECRET_KEY,
  });

  const plans = {
    free: {
      name: 'Free',
      price: 0,
      projectLimit: 2,
      storageLimit: 500 * 1024 * 1024, // 500MB
      functionLimit: 5
    },
    basic: {
      name: 'Basic',
      price: 5000, // 5000 XAF
      projectLimit: 10,
      storageLimit: 10 * 1024 * 1024 * 1024, // 10GB
      functionLimit: 50
    },
    pro: {
      name: 'Pro',
      price: 15000, // 15000 XAF
      projectLimit: 50,
      storageLimit: 50 * 1024 * 1024 * 1024, // 50GB
      functionLimit: 200
    },
    enterprise: {
      name: 'Enterprise',
      price: 50000, // 50000 XAF
      projectLimit: 100,
      storageLimit: 100 * 1024 * 1024 * 1024, // 100GB
      functionLimit: 1000
    }
  };

  return {
    // Get available plans
    getPlans: async (request, reply) => {
      try {
        reply.send({ plans });
      } catch (error) {
        fastify.log.error('Error fetching plans:', error);
        reply.status(500).send({ error: 'Failed to fetch plans' });
      }
    },

    // Purchase a plan
    purchasePlan: async (request, reply) => {
      const session = await fastify.mongoose.startSession();
      session.startTransaction();
      
      try {
        const { plan, paymentDetails } = request.body;
        const userId = request.user.id;
        
        if (!plans[plan]) {
          return reply.status(400).send({ error: 'Invalid plan' });
        }

        const selectedPlan = plans[plan];
        
        // For free plan, no payment needed
        if (plan === 'free') {
          const Subscription = fastify.mongoose.model('Subscription');
          // Check if user already has a free plan
          const existingSubscription = await Subscription.findOne({ user: userId });
          if (existingSubscription && existingSubscription.plan === 'free') {
            return reply.status(400).send({ error: 'Free plan already active' });
          }
          
          // Check if user already has 2 projects (free plan limit)
          const Project = fastify.mongoose.model('Project');
          const projectCount = await Project.countDocuments({ owner: userId });
          if (projectCount >= 2) {
            return reply.status(400).send({ error: 'Free plan allows only 2 projects' });
          }
          
          // Create free subscription
          const subscription = new Subscription({
            user: userId,
            plan: 'free',
            price: 0,
            status: 'active',
            limits: {
              projects: selectedPlan.projectLimit,
              storage: selectedPlan.storageLimit,
              functions: selectedPlan.functionLimit
            }
          });
          
          await subscription.save({ session });
          await session.commitTransaction();
          
          return reply.send({ 
            message: 'Free plan activated successfully',
            subscription 
          });
        }
        
        // For paid plans, process payment
        const response = await paymentService.makeCollect({
          amount: selectedPlan.price,
          service: paymentDetails.service,
          payer: paymentDetails.payer,
          country: paymentDetails.country || 'CM',
          currency: paymentDetails.currency || 'XAF',
          nonce: RandomGenerator.nonce(),
        });
        
        if (!response.isOperationSuccess() || !response.isTransactionSuccess()) {
          await session.abortTransaction();
          return reply.status(400).send({ error: 'Payment failed' });
        }
        
        // Create subscription
        const Subscription = fastify.mongoose.model('Subscription');
        const subscription = new Subscription({
          user: userId,
          plan: plan,
          price: selectedPlan.price,
          status: 'active',
          paymentReference: response.reference,
          limits: {
            projects: selectedPlan.projectLimit,
            storage: selectedPlan.storageLimit,
            functions: selectedPlan.functionLimit
          },
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        });
        
        await subscription.save({ session });
        await session.commitTransaction();
        
        // Send real-time notification
        fastify.io.to(userId).emit('subscription:updated', {
          message: `Your ${selectedPlan.name} plan has been activated`,
          subscription
        });
        
        reply.send({ 
          message: 'Plan purchased successfully',
          subscription 
        });
        
      } catch (error) {
        await session.abortTransaction();
        fastify.log.error('Payment error:', error);
        reply.status(500).send({ error: 'Payment processing failed' });
      } finally {
        session.endSession();
      }
    },

    // Get user subscription
    getSubscription: async (request, reply) => {
      try {
        const userId = request.user.id;
        const Subscription = fastify.mongoose.model('Subscription');
        const subscription = await Subscription.findOne({ user: userId });
        
        if (!subscription) {
          return reply.status(404).send({ error: 'No subscription found' });
        }
        
        reply.send({ subscription });
      } catch (error) {
        fastify.log.error('Error fetching subscription:', error);
        reply.status(500).send({ error: 'Failed to fetch subscription' });
      }
    }
  };
};