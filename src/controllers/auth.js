const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

module.exports = (fastify) => {
  return {
    // User registration
    register: async (request, reply) => {
      try {
        const { email, password, name } = request.body;
        
        const User = fastify.mongoose.model('User');
        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
          return reply.status(400).send({ error: 'User already exists' });
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);
        
        // Create user
        const user = new User({
          email,
          password: hashedPassword,
          name,
          role: 'user'
        });
        
        await user.save();
        
        // Generate JWT token
        const token = jwt.sign(
          { id: user._id, email: user.email, role: user.role },
          process.env.JWT_SECRET || 'fallback-secret',
          { expiresIn: '7d' }
        );
        
        reply.send({
          message: 'User created successfully',
          user: {
            id: user._id,
            email: user.email,
            name: user.name,
            role: user.role
          },
          token
        });
      } catch (error) {
        fastify.log.error('Registration error:', error);
        reply.status(500).send({ error: 'Failed to create user' });
      }
    },

    // User login
    login: async (request, reply) => {
      try {
        const { email, password } = request.body;
        
        const User = fastify.mongoose.model('User');
        // Find user
        const user = await User.findOne({ email });
        if (!user) {
          return reply.status(401).send({ error: 'Invalid credentials' });
        }
        
        // Check password
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          return reply.status(401).send({ error: 'Invalid credentials' });
        }
        
        // Generate JWT token
        const token = jwt.sign(
          { id: user._id, email: user.email, role: user.role },
          process.env.JWT_SECRET || 'fallback-secret',
          { expiresIn: '7d' }
        );
        
        reply.send({
          message: 'Login successful',
          user: {
            id: user._id,
            email: user.email,
            name: user.name,
            role: user.role
          },
          token
        });
      } catch (error) {
        fastify.log.error('Login error:', error);
        reply.status(500).send({ error: 'Failed to login' });
      }
    },

    // Refresh token
    refreshToken: async (request, reply) => {
      try {
        const authHeader = request.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return reply.status(401).send({ error: 'Authentication required' });
        }

        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
        
        const User = fastify.mongoose.model('User');
        // Find user
        const user = await User.findById(decoded.id);
        if (!user) {
          return reply.status(401).send({ error: 'User not found' });
        }
        
        // Generate new JWT token
        const newToken = jwt.sign(
          { id: user._id, email: user.email, role: user.role },
          process.env.JWT_SECRET || 'fallback-secret',
          { expiresIn: '7d' }
        );
        
        reply.send({
          message: 'Token refreshed successfully',
          token: newToken
        });
      } catch (error) {
        fastify.log.error('Token refresh error:', error);
        reply.status(401).send({ error: 'Invalid token' });
      }
    },

    // User logout
    logout: async (request, reply) => {
      // With JWT, logout is handled client-side by discarding the token
      // We could implement a token blacklist here if needed
      reply.send({ message: 'Logout successful' });
    }
  };
};