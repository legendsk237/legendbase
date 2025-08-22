// scripts/setup.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function setup() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/legend-base');
    console.log('Connected to MongoDB');

    // Create admin user if it doesn't exist
    const User = mongoose.model('User', require('../src/models/User').schema);
    
    const adminExists = await User.findOne({ email: 'admin@legendbase.com' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin123', 12);
      const adminUser = new User({
        email: 'admin@legendbase.com',
        password: hashedPassword,
        name: 'Admin User',
        role: 'admin',
        isVerified: true
      });
      
      await adminUser.save();
      console.log('Admin user created: admin@legendbase.com / admin123');
    } else {
      console.log('Admin user already exists');
    }

    console.log('Setup completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Setup error:', error);
    process.exit(1);
  }
}

setup();