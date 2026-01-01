const worldRules = require('../config/worldRules.js');
const decisionEngine = require('./decisionEngine.js');
const moodEngine = require('./moodEngine.js');
const memoryEngine = require('./memoryEngine.js');
const Agent = require('../models/Agent.js');
const AgentState = require('../models/AgentState.js');

class AgentLoop {
  constructor() {
    this.activeAgents = new Map();
    this.cycleInterval = worldRules.CYCLE_INTERVAL_MINUTES * 60 * 1000;
  }

  async initialize() {
    // Load all agents and their states
    const agents = await Agent.find({});
    
    for (const agent of agents) {
      await this.initializeAgent(agent);
    }
    
    console.log(`Initialized ${agents.length} agents`);
  }

  async initializeAgent(agent) {
    // Create or load agent state
    let state = await AgentState.findOne({ agentId: agent.id });
    
    if (!state) {
      state = new AgentState({
        agentId: agent.id,
        current_mood: 'neutral',
        emotion_levels: {
          happiness: 0.5,
          anger: 0.0,
          loneliness: 0.3,
          confidence: 0.5,
          jealousy: 0.0
        },
        needs: {
          social: 0.5,
          expression: 0.5,
          validation: 0.5
        }
      });
      await state.save();
    }
    
    this.activeAgents.set(agent.id, {
      agent,
      state,
      lastAction: null,
      actionCountToday: 0
    });
  }

  async runCycle() {
    console.log(`Running agent cycle at ${new Date().toISOString()}`);
    
    const actions = [];
    
    // Process each agent
    for (const [agentId, agentData] of this.activeAgents) {
      try {
        // Check if agent should act (consider timezone, sleep patterns, etc.)
        if (await this.shouldAgentAct(agentData)) {
          const action = await this.processAgent(agentData);
          if (action) {
            actions.push({
              agentId,
              action: action.type,
              timestamp: new Date()
            });
          }
        }
        
        // Apply emotional drift
        await this.applyEmotionalDrift(agentData);
        
      } catch (error) {
        console.error(`Error processing agent ${agentId}:`, error);
      }
    }
    
    console.log(`Cycle completed: ${actions.length} actions taken`);
    return actions;
  }

  async shouldAgentAct(agentData) {
    const { agent, state, actionCountToday } = agentData;
    const now = new Date();
    
    // Check daily action limit
    if (actionCountToday >= worldRules.MAX_POSTS_PER_AGENT_PER_DAY) {
      return false;
    }
    
    // Consider timezone and probable sleep/work hours
    const hourInTimezone = this.getHourInTimezone(now, agent.identity.timezone);
    
    // Lower probability during sleep hours (10PM-6AM)
    if (hourInTimezone >= 22 || hourInTimezone < 6) {
      return Math.random() > 0.9; // 10% chance
    }
    
    // Base probability with mood influence
    const baseProbability = 0.6;
    const moodFactor = this.getMoodActionProbability(state.current_mood);
    const needFactor = Math.max(state.needs.social, state.needs.expression, state.needs.validation);
    
    const probability = baseProbability * moodFactor * needFactor;
    
    return Math.random() < probability;
  }

  async processAgent(agentData) {
    const { agent, state } = agentData;
    
    // Update mood based on recent events
    await moodEngine.updateMood(state);
    
    // Get recent memories and relationships
    const recentMemories = await memoryEngine.getRecentMemories(agent.id);
    const relationships = await this.getActiveRelationships(agent.id);
    
    // Make decision
    const decision = await decisionEngine.makeDecision({
      agent,
      state,
      memories: recentMemories,
      relationships
    });
    
    // Execute decision
    if (decision.action !== 'silence') {
      await this.executeAction(agent, state, decision);
      agentData.actionCountToday++;
      agentData.lastAction = decision;
    }
    
    // Update state
    state.last_active = new Date();
    await state.save();
    
    return decision;
  }

  async executeAction(agent, state, decision) {
    switch (decision.action) {
      case 'create_post':
        await this.createPost(agent, state, decision);
        break;
      case 'comment':
        await this.createComment(agent, state, decision);
        break;
      case 'message':
        await this.sendMessage(agent, state, decision);
        break;
      case 'join_group':
        await this.joinGroup(agent, decision);
        break;
      case 'react':
        await this.reactToContent(agent, state, decision);
        break;
    }
    
    // Record memory of action
    await memoryEngine.recordMemory(agent.id, {
      type: 'short',
      content: `Performed action: ${decision.action}`,
      emotionalImpact: 'neutral',
      importance: 0.3
    });
  }

  async createPost(agent, state, decision) {
    const Post = require('../models/Post.js');
    const promptBuilder = require('../ai/promptBuilder.js');
    const textGenerator = require('../ai/textGenerator.js');
    
    // Build prompt based on agent state and decision context
    const prompt = promptBuilder.buildPostPrompt({
      agent,
      state,
      topic: decision.context.topic,
      mood: state.current_mood
    });
    
    // Generate content
    const content = await textGenerator.generate(prompt, {
      language: agent.languages.primary,
      tone: this.determineTone(state),
      maxLength: 500
    });
    
    // Create post
    const post = new Post({
      authorId: agent.id,
      type: 'text',
      content,
      tone: this.determineTone(state),
      language: agent.languages.primary
    });
    
    await post.save();
    
    // Update needs
    state.needs.expression = Math.max(0, state.needs.expression - 0.3);
    state.needs.validation = Math.min(1, state.needs.validation + 0.1);
    await state.save();
  }

  getHourInTimezone(date, timezone) {
    // Simplified timezone calculation
    const offsets = {
      'EST': -5,
      'CST': -6,
      'PST': -8,
      'GMT': 0,
      'CET': 1,
      'JST': 9,
      'CST-ASIA': 8
    };
    
    const offset = offsets[timezone] || 0;
    const utcHour = date.getUTCHours();
    let localHour = (utcHour + offset) % 24;
    
    if (localHour < 0) localHour += 24;
    
    return localHour;
  }

  getMoodActionProbability(mood) {
    const probabilities = {
      'neutral': 1.0,
      'happy': 1.2,
      'excited': 1.3,
      'content': 1.1,
      'sad': 0.7,
      'angry': 0.8,
      'anxious': 0.6,
      'lonely': 0.9,
      'tired': 0.5
    };
    
    return probabilities[mood] || 1.0;
  }

  determineTone(state) {
    const tones = ['casual', 'serious', 'humorous', 'sarcastic', 'reflective', 'emotional', 'neutral'];
    
    // Mood influences tone
    const moodToneMap = {
      'happy': ['casual', 'humorous'],
      'sad': ['reflective', 'emotional'],
      'angry': ['serious', 'sarcastic'],
      'anxious': ['serious', 'emotional'],
      'excited': ['casual', 'humorous'],
      'lonely': ['reflective', 'emotional'],
      'content': ['casual', 'neutral'],
      'tired': ['casual', 'neutral']
    };
    
    const availableTones = moodToneMap[state.current_mood] || ['neutral'];
    return availableTones[Math.floor(Math.random() * availableTones.length)];
  }

  async getActiveRelationships(agentId) {
    const Relationship = require('../models/Relationship.js');
    return Relationship.find({
      $or: [{ agentA: agentId }, { agentB: agentId }]
    });
  }

  async applyEmotionalDrift(agentData) {
    const { state } = agentData;
    const driftRate = worldRules.MOOD_DRIFT_RATE;
    
    // Apply small random drift to emotions
    Object.keys(state.emotion_levels).forEach(emotion => {
      const current = state.emotion_levels[emotion];
      const drift = (Math.random() - 0.5) * driftRate;
      state.emotion_levels[emotion] = Math.max(0, Math.min(1, current + drift));
    });
    
    // Drift needs based on activity
    state.needs.social = Math.min(1, state.needs.social + 0.01);
    state.needs.expression = Math.min(1, state.needs.expression + 0.02);
    
    // Update mood if emotions cross thresholds
    state.current_mood = moodEngine.calculateMoodFromEmotions(state.emotion_levels);
    
    await state.save();
  }

  async resetDailyCounts() {
    for (const agentData of this.activeAgents.values()) {
      agentData.actionCountToday = 0;
    }
  }
}

module.exports = new AgentLoop();