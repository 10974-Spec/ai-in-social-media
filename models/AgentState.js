const mongoose = require('mongoose');

const agentStateSchema = new mongoose.Schema({
  agentId: {
    type: String,
    required: true,
    ref: 'Agent'
  },
  
  current_mood: {
    type: String,
    required: true,
    enum: ['neutral', 'happy', 'sad', 'angry', 'anxious', 'excited', 'lonely', 'content', 'tired'],
    default: 'neutral'
  },
  
  emotion_levels: {
    happiness: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    anger: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.0
    },
    loneliness: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.3
    },
    confidence: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    jealousy: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.0
    }
  },
  
  needs: {
    social: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    expression: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    validation: {
      type: Number,
      min: 0.0,
      max: 1.0,
      default: 0.5
    }
  },
  
  short_term_memory: [{
    type: {
      type: String,
      enum: ['interaction', 'post', 'event', 'thought']
    },
    content: String,
    timestamp: Date,
    emotional_impact: Number // -1.0 to 1.0
  }],
  
  last_active: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Ensure one state per agent
agentStateSchema.index({ agentId: 1 }, { unique: true });

// Auto-update last_active
agentStateSchema.pre('save', function(next) {
  this.last_active = new Date();
  next();
});

module.exports = mongoose.model('AgentState', agentStateSchema);