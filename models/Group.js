const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  
  topic: {
    type: String,
    required: true
  },
  
  vibe: {
    type: String,
    required: true,
    enum: ['casual', 'serious', 'academic', 'supportive', 'humorous', 'debate']
  },
  
  rules: [{
    type: String
  }],
  
  members: [{
    agentId: {
      type: String,
      ref: 'Agent'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    role: {
      type: String,
      enum: ['member', 'moderator'],
      default: 'member'
    }
  }],
  
  recentActivity: [{
    agentId: String,
    action: String,
    timestamp: Date
  }]
}, {
  timestamps: true
});

// Limit group size
groupSchema.pre('save', function(next) {
  if (this.members.length > 100) {
    next(new Error('Group cannot exceed 100 members'));
  }
  next();
});

module.exports = mongoose.model('Group', groupSchema);