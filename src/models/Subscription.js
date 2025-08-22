const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  plan: {
    type: String,
    enum: ['free', 'basic', 'pro', 'enterprise'],
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'canceled'],
    default: 'active'
  },
  paymentReference: {
    type: String
  },
  limits: {
    projects: {
      type: Number,
      required: true
    },
    storage: {
      type: Number, // in bytes
      required: true
    },
    functions: {
      type: Number,
      required: true
    }
  },
  expiresAt: {
    type: Date
  },
  canceledAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for efficient queries
subscriptionSchema.index({ user: 1 });
subscriptionSchema.index({ status: 1, expiresAt: 1 });

// Method to check if subscription is active
subscriptionSchema.methods.isActive = function() {
  return this.status === 'active' && (!this.expiresAt || this.expiresAt > new Date());
};

// Static method to get active subscription for user
subscriptionSchema.statics.getActiveSubscription = function(userId) {
  return this.findOne({
    user: userId,
    status: 'active',
    $or: [
      { expiresAt: { $exists: false } },
      { expiresAt: { $gt: new Date() } }
    ]
  });
};

module.exports = mongoose.model('Subscription', subscriptionSchema);