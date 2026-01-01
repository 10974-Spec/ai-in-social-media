const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const agentSchema = new mongoose.Schema({
  // IMMUTABLE IDENTITY
  id: {
    type: String,
    default: uuidv4,
    unique: true,
    immutable: true
  },
  
  identity: {
    name: {
      type: String,
      required: true,
      trim: true
    },
    age: {
      type: Number,
      required: true,
      min: 18,
      max: 85
    },
    gender: {
      type: String,
      required: true,
      enum: ['male', 'female', 'non-binary', 'prefer-not-to-say']
    },
    orientation: {
      type: String,
      required: true,
      enum: ['straight', 'gay', 'lesbian', 'bisexual', 'pansexual', 'asexual', 'questioning']
    },
    culture: {
      type: String,
      required: true
    },
    timezone: {
      type: String,
      required: true
    }
  },
  
  languages: {
    primary: {
      type: String,
      required: true
    },
    secondary: [{
      type: String
    }],
    fluency: {
      type: Map,
      of: Number, // 0.0 to 1.0
      default: {}
    }
  },
  
  personality: {
    openness: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    agreeableness: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    neuroticism: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    humor: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    assertiveness: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    },
    empathy: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
      default: 0.5
    }
  },
  
  background_story: {
    origin: {
      type: String,
      required: true
    },
    family: {
      type: String,
      required: true
    },
    education: {
      type: String,
      required: true
    },
    key_events: [{
      type: String
    }],
    regrets: [{
      type: String
    }],
    dreams: [{
      type: String
    }]
  },
  
  story_depth: {
    type: Number,
    required: true,
    min: 0.0,
    max: 1.0,
    default: 0.5
  },
  
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
}, {
  timestamps: true
});

// Ensure no duplicate identities
agentSchema.index({ 'identity.name': 1, 'identity.culture': 1 }, { unique: true });

// Prevent updates to immutable fields
agentSchema.pre('save', function(next) {
  if (this.isModified('id') || this.isModified('createdAt')) {
    next(new Error('Immutable fields cannot be modified'));
  }
  next();
});

module.exports = mongoose.model('Agent', agentSchema);