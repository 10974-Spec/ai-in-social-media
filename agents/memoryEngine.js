const Memory = require('../models/Memory.js');
const worldRules = require('../config/worldRules.js');

class MemoryEngine {
  constructor() {
    this.shortTermCapacity = 10;
    this.importanceThresholds = this.initializeThresholds();
  }

  initializeThresholds() {
    return {
      'short': 0.3,
      'long': 0.6,
      'emotional': 0.8
    };
  }

  async recordMemory(agentId, memoryData) {
    const {
      type = 'short',
      content,
      emotionalImpact = 'neutral',
      importance = 0.5
    } = memoryData;

    // Determine actual memory type based on importance
    const actualType = this.determineMemoryType(importance, emotionalImpact);
    
    const memory = new Memory({
      agentId,
      type: actualType,
      content,
      emotionalImpact,
      importance,
      accessibility: 1.0
    });

    await memory.save();
    
    // If it's important enough, also create emotional memory
    if (importance > 0.7 || emotionalImpact === 'positive' || emotionalImpact === 'negative') {
      await this.createEmotionalMemory(agentId, memoryData, importance);
    }
    
    return memory;
  }

  determineMemoryType(importance, emotionalImpact) {
    if (emotionalImpact === 'positive' || emotionalImpact === 'negative') {
      return 'emotional';
    }
    
    if (importance > this.importanceThresholds.long) {
      return 'long';
    }
    
    if (importance > this.importanceThresholds.short) {
      return 'short';
    }
    
    return 'short'; // Default
  }

  async createEmotionalMemory(agentId, memoryData, importance) {
    const emotionalMemory = new Memory({
      agentId,
      type: 'emotional',
      content: memoryData.content,
      emotionalImpact: memoryData.emotionalImpact,
      importance: importance * 1.2, // Emotional memories are more important
      accessibility: 1.0
    });
    
    await emotionalMemory.save();
  }

  async getRecentMemories(agentId, limit = 5) {
    const memories = await Memory.find({
      agentId,
      type: { $in: ['short', 'emotional'] }
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .exec();

    // Apply decay to retrieved memories
    for (const memory of memories) {
      await memory.decay();
    }
    
    return memories;
  }

  async getLongTermMemories(agentId, limit = 10) {
    const memories = await Memory.find({
      agentId,
      type: 'long'
    })
    .sort({ importance: -1, lastAccessed: -1 })
    .limit(limit)
    .exec();
    
    // Update last accessed
    await Memory.updateMany(
      { _id: { $in: memories.map(m => m._id) } },
      { $set: { lastAccessed: new Date() } }
    );
    
    return memories;
  }

  async getMemoriesByEmotion(agentId, emotionalImpact, limit = 5) {
    return Memory.find({
      agentId,
      emotionalImpact,
      accessibility: { $gt: 0.3 } // Only accessible memories
    })
    .sort({ importance: -1 })
    .limit(limit)
    .exec();
  }

  async triggerMemoryRecall(agentId, context) {
    // Get relevant memories based on context
    const { topic, emotion, people } = context;
    
    let query = { agentId, accessibility: { $gt: 0.5 } };
    
    // Add context filters
    if (topic) {
      query.content = { $regex: topic, $options: 'i' };
    }
    
    if (emotion) {
      query.emotionalImpact = emotion;
    }
    
    const memories = await Memory.find(query)
      .sort({ importance: -1, accessibility: -1 })
      .limit(3)
      .exec();
    
    // Boost accessibility of recalled memories
    for (const memory of memories) {
      memory.accessibility = Math.min(1.0, memory.accessibility + 0.1);
      await memory.save();
    }
    
    return memories;
  }

  async forgetMemories(agentId) {
    // Natural forgetting: reduce accessibility of old, unimportant memories
    const cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days
    
    const result = await Memory.updateMany(
      {
        agentId,
        createdAt: { $lt: cutoffDate },
        importance: { $lt: 0.4 },
        accessibility: { $gt: 0 }
      },
      {
        $inc: { accessibility: -0.1 }
      }
    );
    
    // Delete completely forgotten memories
    await Memory.deleteMany({
      agentId,
      accessibility: { $lte: 0 }
    });
    
    return result.modifiedCount;
  }

  calculateMemoryImportance(event) {
    let importance = 0.5;
    
    // Factors that increase importance
    if (event.emotional_intensity > 0.7) importance += 0.3;
    if (event.social_significance) importance += 0.2;
    if (event.personal_relevance) importance += 0.2;
    if (event.novelty) importance += 0.1;
    
    // Factors that decrease importance
    if (event.routine) importance -= 0.2;
    if (event.duration < 60) importance -= 0.1; // Short events
    
    return Math.max(0.1, Math.min(1.0, importance));
  }

  async consolidateMemories(agentId) {
    // Convert important short-term memories to long-term
    const shortMemories = await Memory.find({
      agentId,
      type: 'short',
      importance: { $gt: this.importanceThresholds.long },
      createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    });
    
    for (const memory of shortMemories) {
      memory.type = 'long';
      await memory.save();
    }
    
    return shortMemories.length;
  }
}

module.exports = new MemoryEngine();