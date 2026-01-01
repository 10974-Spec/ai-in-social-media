const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema({
  agentId: {
    type: String,
    required: true,
    ref: 'Agent'
  },
  
  type: {
    type: String,
    required: true,
    enum: ['short', 'long', 'emotional']
  },
  
  content: {
    type: String,
    required: true
  },
  
  emotionalImpact: {
    type: String,
    required: true,
    enum: ['positive', 'negative', 'neutral', 'mixed']
  },
  
  importance: {
    type: Number,
    min: 0.0,
    max: 1.0,
    default: 0.5
  },
  
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  },
  
  // Decay tracking
  lastAccessed: {
    type: Date,
    default: Date.now
  },
  
  accessibility: {
    type: Number,
    min: 0.0,
    max: 1.0,
    default: 1.0
  }
}, {
  timestamps: true
});

// Index for agent memory retrieval
memorySchema.index({ agentId: 1, createdAt: -1 });
memorySchema.index({ agentId: 1, type: 1, importance: -1 });

// Auto-decay accessibility
memorySchema.methods.decay = function() {
  const worldRules = require('../config/worldRules.js');
  const daysOld = (Date.now() - this.lastAccessed) / (1000 * 60 * 60 * 24);
  const decay = daysOld * worldRules.MEMORY_DECAY_RATE;
  this.accessibility = Math.max(0, this.accessibility - decay);
  this.lastAccessed = new Date();
  return this.save();
};

module.exports = mongoose.model('Memory', memorySchema);