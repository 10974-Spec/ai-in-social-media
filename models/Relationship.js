const mongoose = require('mongoose');

const relationshipSchema = new mongoose.Schema({
  agentA: {
    type: String,
    required: true,
    ref: 'Agent'
  },
  
  agentB: {
    type: String,
    required: true,
    ref: 'Agent'
  },
  
  affection: {
    type: Number,
    min: -1.0,
    max: 1.0,
    default: 0.0
  },
  
  trust: {
    type: Number,
    min: 0.0,
    max: 1.0,
    default: 0.5
  },
  
  resentment: {
    type: Number,
    min: 0.0,
    max: 1.0,
    default: 0.0
  },
  
  attraction: {
    type: Number,
    min: 0.0,
    max: 1.0,
    default: 0.0
  },
  
  history: [{
    event: String,
    emotional_impact: Number, // -1.0 to 1.0
    timestamp: Date
  }]
}, {
  timestamps: true
});

// Ensure unique pairs and enforce symmetry
relationshipSchema.index({ agentA: 1, agentB: 1 }, { unique: true });

// Create reverse relationship automatically
relationshipSchema.pre('save', async function(next) {
  // Ensure consistent ordering
  const [first, second] = [this.agentA, this.agentB].sort();
  this.agentA = first;
  this.agentB = second;
  
  next();
});

module.exports = mongoose.model('Relationship', relationshipSchema);