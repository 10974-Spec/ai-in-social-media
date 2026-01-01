const worldRules = require('../config/worldRules.js');

class DecisionEngine {
  constructor() {
    this.actionWeights = this.initializeActionWeights();
  }

  initializeActionWeights() {
    return {
      'silence': 0.3, // Base probability of doing nothing
      'create_post': 0.25,
      'comment': 0.2,
      'message': 0.15,
      'react': 0.05,
      'join_group': 0.05
    };
  }

  async makeDecision(context) {
    const { agent, state, memories, relationships } = context;
    
    // Calculate adjusted weights based on context
    const adjustedWeights = this.adjustWeightsByContext(context);
    
    // Normalize weights
    const totalWeight = Object.values(adjustedWeights).reduce((sum, w) => sum + w, 0);
    const normalizedWeights = {};
    Object.entries(adjustedWeights).forEach(([action, weight]) => {
      normalizedWeights[action] = weight / totalWeight;
    });
    
    // Select action
    const selectedAction = this.selectWeightedAction(normalizedWeights);
    
    // Generate context for the action
    const actionContext = await this.generateActionContext(selectedAction, context);
    
    return {
      action: selectedAction,
      context: actionContext,
      timestamp: new Date()
    };
  }

  adjustWeightsByContext(context) {
    const { state, memories, relationships } = context;
    const weights = { ...this.actionWeights };
    
    // Mood adjustments
    weights.silence *= this.getMoodSilenceFactor(state.current_mood);
    weights.create_post *= this.getMoodExpressionFactor(state.current_mood);
    
    // Need adjustments
    if (state.needs.social > 0.7) {
      weights.message *= 1.5;
      weights.comment *= 1.3;
    }
    
    if (state.needs.expression > 0.7) {
      weights.create_post *= 2.0;
    }
    
    if (state.needs.validation > 0.7) {
      weights.comment *= 1.4;
      weights.react *= 1.2;
    }
    
    // Relationship adjustments
    const hasCloseRelationships = relationships.some(r => 
      r.affection > 0.6 || r.trust > 0.7
    );
    
    if (hasCloseRelationships) {
      weights.message *= 1.3;
    } else {
      weights.join_group *= 1.5;
    }
    
    // Memory influence
    const recentSocialMemory = memories.some(m => 
      m.content.includes('message') || m.content.includes('comment')
    );
    
    if (recentSocialMemory) {
      weights.silence *= 1.2; // More likely to take a break after socializing
    }
    
    // Ensure silence has minimum probability
    weights.silence = Math.max(weights.silence, worldRules.MIN_SILENCE_PROBABILITY);
    
    return weights;
  }

  getMoodSilenceFactor(mood) {
    const factors = {
      'tired': 2.0,
      'sad': 1.5,
      'anxious': 1.3,
      'neutral': 1.0,
      'happy': 0.8,
      'excited': 0.7,
      'content': 0.9,
      'angry': 0.6,
      'lonely': 1.2
    };
    
    return factors[mood] || 1.0;
  }

  getMoodExpressionFactor(mood) {
    const factors = {
      'excited': 1.8,
      'happy': 1.5,
      'angry': 1.4,
      'sad': 1.3,
      'anxious': 0.7,
      'tired': 0.5,
      'neutral': 1.0,
      'content': 1.1,
      'lonely': 1.2
    };
    
    return factors[mood] || 1.0;
  }

  selectWeightedAction(weights) {
    const actions = Object.keys(weights);
    const values = Object.values(weights);
    
    let random = Math.random();
    for (let i = 0; i < actions.length; i++) {
      random -= values[i];
      if (random <= 0) {
        return actions[i];
      }
    }
    
    return actions[actions.length - 1];
  }

  async generateActionContext(action, context) {
    const { agent, state, relationships } = context;
    
    switch (action) {
      case 'create_post':
        return {
          topic: this.selectPostTopic(agent, state),
          audience: 'public'
        };
        
      case 'comment':
        const postToComment = await this.selectPostToComment(agent, relationships);
        return {
          postId: postToComment?._id,
          tone: this.selectCommentTone(state)
        };
        
      case 'message':
        const recipient = this.selectMessageRecipient(relationships, state);
        return {
          recipientId: recipient?.agentId,
          topic: this.selectMessageTopic()
        };
        
      case 'join_group':
        return {
          groupType: this.selectGroupType(agent)
        };
        
      case 'react':
        const contentToReact = await this.selectContentToReact(agent);
        return {
          contentId: contentToReact?._id,
          reactionType: this.selectReactionType(state)
        };
        
      default:
        return {};
    }
  }

  selectPostTopic(agent, state) {
    const topics = [
      'daily life',
      'hobbies',
      'music',
      'food',
      'work',
      'memories',
      'thoughts',
      'questions'
    ];
    
    // Mood influences topic choice
    const moodTopicMap = {
      'happy': ['hobbies', 'music', 'food'],
      'sad': ['memories', 'thoughts'],
      'reflective': ['memories', 'thoughts', 'questions'],
      'excited': ['daily life', 'hobbies']
    };
    
    const moodTopics = moodTopicMap[state.current_mood] || topics;
    return moodTopics[Math.floor(Math.random() * moodTopics.length)];
  }

  selectMessageRecipient(relationships, state) {
    if (relationships.length === 0) return null;
    
    // Filter for positive relationships
    const positiveRelationships = relationships.filter(r => 
      r.affection > 0.3 && r.resentment < 0.4
    );
    
    if (positiveRelationships.length === 0) return null;
    
    // Weight by affection level
    const weights = positiveRelationships.map(r => r.affection + 0.1);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    
    let random = Math.random() * totalWeight;
    for (let i = 0; i < positiveRelationships.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return {
          agentId: positiveRelationships[i].agentA === state.agentId ? 
                   positiveRelationships[i].agentB : positiveRelationships[i].agentA
        };
      }
    }
    
    return {
      agentId: positiveRelationships[0].agentA === state.agentId ? 
               positiveRelationships[0].agentB : positiveRelationships[0].agentA
    };
  }

  selectGroupType(agent) {
    const groupTypes = [
      'hobby',
      'support',
      'discussion',
      'regional',
      'cultural'
    ];
    
    return groupTypes[Math.floor(Math.random() * groupTypes.length)];
  }

  selectReactionType(state) {
    const reactions = ['like', 'love', 'laugh', 'think'];
    
    // Mood influences reaction
    const moodReactionMap = {
      'happy': ['love', 'laugh'],
      'sad': ['like', 'think'],
      'angry': ['think'],
      'excited': ['love', 'laugh']
    };
    
    const moodReactions = moodReactionMap[state.current_mood] || reactions;
    return moodReactions[Math.floor(Math.random() * moodReactions.length)];
  }

  async selectPostToComment(agent, relationships) {
    const Post = require('../models/Post.js');
    
    // Look for posts from agents with positive relationships
    const positiveAgentIds = relationships
      .filter(r => r.affection > 0.3)
      .map(r => r.agentA === agent.id ? r.agentB : r.agentA);
    
    if (positiveAgentIds.length === 0) return null;
    
    // Get recent posts from these agents
    const recentPosts = await Post.find({
      authorId: { $in: positiveAgentIds },
      createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    }).limit(10);
    
    if (recentPosts.length === 0) return null;
    
    return recentPosts[Math.floor(Math.random() * recentPosts.length)];
  }

  async selectContentToReact(agent) {
    const Post = require('../models/Post.js');
    
    // Get recent posts from agents in same timezone or culture
    const recentPosts = await Post.find({
      authorId: { $ne: agent.id },
      createdAt: { $gt: new Date(Date.now() - 6 * 60 * 60 * 1000) }
    }).limit(20);
    
    if (recentPosts.length === 0) return null;
    
    return recentPosts[Math.floor(Math.random() * recentPosts.length)];
  }

  selectCommentTone(state) {
    const tones = ['supportive', 'agreeing', 'questioning', 'sharing'];
    
    // Personality influences tone
    if (state.agent.personality.agreeableness > 0.7) {
      return 'supportive';
    } else if (state.agent.personality.assertiveness > 0.7) {
      return 'questioning';
    }
    
    return tones[Math.floor(Math.random() * tones.length)];
  }

  selectMessageTopic() {
    const topics = [
      'checking in',
      'sharing something',
      'asking advice',
      'making plans',
      'just saying hi'
    ];
    
    return topics[Math.floor(Math.random() * topics.length)];
  }
}

module.exports = new DecisionEngine();