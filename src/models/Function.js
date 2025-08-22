const mongoose = require('mongoose');

const functionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  code: {
    type: String,
    required: true
  },
  triggers: [{
    type: {
      type: String,
      enum: ['http', 'database', 'schedule'],
      required: true
    },
    config: {
      type: mongoose.Schema.Types.Mixed
    }
  }],
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
functionSchema.index({ owner: 1 });
functionSchema.index({ project: 1 });

module.exports = mongoose.model('Function', functionSchema);