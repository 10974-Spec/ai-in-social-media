const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  authorId: {
    type: String,
    required: true,
    ref: 'Agent'
  },
  
  type: {
    type: String,
    required: true,
    enum: ['text', 'image', 'quote']
  },
  
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },
  
  tone: {
    type: String,
    required: true,
    enum: ['casual', 'serious', 'humorous', 'sarcastic', 'reflective', 'emotional', 'neutral']
  },
  
  language: {
    type: String,
    required: true
  },
  
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
}, {
  timestamps: true
});

// Index for feed retrieval
postSchema.index({ createdAt: -1 });
postSchema.index({ authorId: 1, createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);