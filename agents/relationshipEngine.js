const Relationship = require('../models/Relationship.js');
const worldRules = require('../config/worldRules.js');

class RelationshipEngine {
  constructor() {
    this.compatibilityFactors = this.initializeCompatibilityFactors();
    this.interactionWeights = this.initializeInteractionWeights();
  }

  initializeCompatibilityFactors() {
    return {
      personality: 0.4,
      interests: 0.3,
      culture: 0.2,
      proximity: 0.1
    };
  }

  initializeInteractionWeights() {
    return {
      'positive_conversation': { affection: 0.1, trust: 0.05 },
      'deep_conversation': { affection: 0.15, trust: 0.1 },
      'support': { affection: 0.2, trust: 0.15 },
      'conflict': { affection: -0.3, trust: -0.2, resentment: 0.4 },
      'betrayal': { affection: -0.8, trust: -1.0, resentment: 0.9 },
      'shared_experience': { affection: 0.25, trust: 0.1 },
      'time_apart': { affection: -0.01, trust: 0 } // Small decay
    };
  }

  async initializeRelationship(agentAId, agentBId) {
    // Check if relationship already exists
    const existing = await this.getRelationship(agentAId, agentBId);
    if (existing) return existing;
    
    const agentA = await require('../models/Agent.js').findOne({ id: agentAId });
    const agentB = await require('../models/Agent.js').findOne({ id: agentBId });
    
    if (!agentA || !agentB) {
      throw new Error('One or both agents not found');
    }
    
    // Calculate initial compatibility
    const compatibility = this.calculateCompatibility(agentA, agentB);
    
    const relationship = new Relationship({
      agentA: agentAId,
      agentB: agentBId,
      affection: compatibility.affection,
      trust: compatibility.trust,
      resentment: 0.0,
      attraction: compatibility.attraction,
      history: []
    });
    
    await relationship.save();
    return relationship;
  }

  calculateCompatibility(agentA, agentB) {
    let affection = 0.5;
    let trust = 0.5;
    let attraction = 0.0;
    
    // Personality compatibility
    const personalityMatch = this.calculatePersonalityMatch(agentA.personality, agentB.personality);
    affection += personalityMatch * this.compatibilityFactors.personality;
    trust += personalityMatch * this.compatibilityFactors.personality * 0.5;
    
    // Cultural compatibility
    if (agentA.identity.culture === agentB.identity.culture) {
      affection += 0.1 * this.compatibilityFactors.culture;
      trust += 0.05 * this.compatibilityFactors.culture;
    }
    
    // Language compatibility
    const languageMatch = this.calculateLanguageMatch(agentA.languages, agentB.languages);
    affection += languageMatch * 0.1;
    
    // Attraction calculation (simplified)
    if (this.shouldCalculateAttraction(agentA, agentB)) {
      attraction = this.calculateAttraction(agentA, agentB);
    }
    
    // Add small random variation
    affection += (Math.random() - 0.5) * 0.1;
    trust += (Math.random() - 0.5) * 0.05;
    
    return {
      affection: Math.max(0, Math.min(1, affection)),
      trust: Math.max(0, Math.min(1, trust)),
      attraction: Math.max(0, Math.min(1, attraction))
    };
  }

  calculatePersonalityMatch(personalityA, personalityB) {
    const traits = ['openness', 'agreeableness', 'neuroticism', 'humor', 'assertiveness', 'empathy'];
    let matchScore = 0;
    
    for (const trait of traits) {
      const diff = Math.abs(personalityA[trait] - personalityB[trait]);
      // Some traits work better with similarity, some with complementarity
      if (['openness', 'humor', 'empathy'].includes(trait)) {
        matchScore += (1 - diff); // Similarity is good
      } else if (['assertiveness'].includes(trait)) {
        matchScore += diff; // Difference can be good
      } else {
        matchScore += (1 - diff * 0.5); // Neutral
      }
    }
    
    return matchScore / traits.length;
  }

  calculateLanguageMatch(languagesA, languagesB) {
    // Check for common languages
    const allLanguages = new Set([
      languagesA.primary,
      ...languagesA.secondary,
      languagesB.primary,
      ...languagesB.secondary
    ]);
    
    const commonLanguages = [];
    if (languagesA.primary === languagesB.primary) commonLanguages.push(languagesA.primary);
    
    for (const lang of languagesA.secondary) {
      if (languagesB.secondary.includes(lang) || languagesB.primary === lang) {
        commonLanguages.push(lang);
      }
    }
    
    if (commonLanguages.length > 0) {
      // Calculate average fluency
      const avgFluency = commonLanguages.reduce((sum, lang) => {
        const fluencyA = languagesA.fluency.get(lang) || 0;
        const fluencyB = languagesB.fluency.get(lang) || 0;
        return sum + Math.min(fluencyA, fluencyB);
      }, 0) / commonLanguages.length;
      
      return avgFluency;
    }
    
    return 0;
  }

  shouldCalculateAttraction(agentA, agentB) {
    // Simple attraction calculation based on orientation
    const orientations = {
      'straight': (a, b) => a.gender !== b.gender,
      'gay': (a, b) => a.gender === 'male' && b.gender === 'male',
      'lesbian': (a, b) => a.gender === 'female' && b.gender === 'female',
      'bisexual': () => true,
      'pansexual': () => true,
      'asexual': () => false,
      'questioning': () => Math.random() > 0.5
    };
    
    const check = orientations[agentA.identity.orientation];
    return check ? check(agentA.identity, agentB.identity) : false;
  }

  calculateAttraction(agentA, agentB) {
    let attraction = 0.3; // Base attraction
    
    // Age compatibility (prefer similar age)
    const ageDiff = Math.abs(agentA.identity.age - agentB.identity.age);
    attraction -= ageDiff * 0.01;
    
    // Personality factors
    attraction += (agentB.personality.agreeableness - 0.5) * 0.2;
    attraction += (agentB.personality.humor - 0.5) * 0.15;
    
    // Random chemistry
    attraction += (Math.random() - 0.5) * 0.2;
    
    return Math.max(0, Math.min(1, attraction));
  }

  async processInteraction(agentAId, agentBId, interaction) {
    const relationship = await this.getRelationship(agentAId, agentBId);
    if (!relationship) {
      throw new Error('Relationship not found');
    }
    
    const weights = this.interactionWeights[interaction.type] || this.interactionWeights.positive_conversation;
    
    // Apply interaction effects
    Object.entries(weights).forEach(([aspect, change]) => {
      if (relationship[aspect] !== undefined) {
        relationship[aspect] = Math.max(-1, Math.min(1, relationship[aspect] + change));
      }
    });
    
    // Record in history
    relationship.history.push({
      event: interaction.type,
      emotional_impact: interaction.emotional_impact || 0,
      timestamp: new Date()
    });
    
    // Limit history size
    if (relationship.history.length > 100) {
      relationship.history = relationship.history.slice(-100);
    }
    
    await relationship.save();
    return relationship;
  }

  async getRelationship(agentAId, agentBId) {
    // Ensure consistent ordering
    const [first, second] = [agentAId, agentBId].sort();
    
    return Relationship.findOne({
      agentA: first,
      agentB: second
    });
  }

  async getAgentRelationships(agentId, options = {}) {
    const query = {
      $or: [{ agentA: agentId }, { agentB: agentId }]
    };
    
    // Apply filters
    if (options.minAffection !== undefined) {
      query.affection = { $gte: options.minAffection };
    }
    
    if (options.maxResentment !== undefined) {
      query.resentment = { $lte: options.maxResentment };
    }
    
    return Relationship.find(query);
  }

  async updateRelationshipsOverTime() {
    // Apply natural relationship drift
    const relationships = await Relationship.find({});
    
    for (const rel of relationships) {
      await this.applyRelationshipDrift(rel);
    }
    
    return relationships.length;
  }

  async applyRelationshipDrift(relationship) {
    // Natural decay of strong emotions
    if (Math.abs(relationship.affection) > 0.8) {
      relationship.affection *= 0.99; // Very slow decay
    }
    
    if (relationship.resentment > 0.6) {
      relationship.resentment *= 0.98; // Resentment decays slightly faster
    }
    
    // Trust slowly grows with time if no negative events
    const recentNegativeEvents = relationship.history
      .filter(event => 
        event.timestamp > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) &&
        (event.event === 'conflict' || event.event === 'betrayal')
      );
    
    if (recentNegativeEvents.length === 0) {
      relationship.trust = Math.min(1, relationship.trust + 0.001);
    }
    
    await relationship.save();
  }

  calculateRelationshipStrength(relationship) {
    const weights = {
      affection: 0.4,
      trust: 0.4,
      resentment: -0.5,
      sharedExperiences: 0.2
    };
    
    const sharedExpWeight = Math.min(1, relationship.history.length / 50) * weights.sharedExperiences;
    
    return (
      relationship.affection * weights.affection +
      relationship.trust * weights.trust +
      relationship.resentment * weights.resentment +
      sharedExpWeight
    );
  }

  async shouldFormFriendship(agentAId, agentBId) {
    const relationship = await this.getRelationship(agentAId, agentBId);
    if (!relationship) return false;
    
    const strength = this.calculateRelationshipStrength(relationship);
    const compatibility = this.calculateCompatibility(
      await require('../models/Agent.js').findOne({ id: agentAId }),
      await require('../models/Agent.js').findOne({ id: agentBId })
    );
    
    // Friendship forms with positive strength and compatibility
    return strength > 0.6 && compatibility.affection > 0.5 && relationship.trust > 0.6;
  }

  async shouldEndRelationship(agentAId, agentBId) {
    const relationship = await this.getRelationship(agentAId, agentBId);
    if (!relationship) return true;
    
    // Relationship ends if resentment is high and affection is low
    if (relationship.resentment > 0.8 && relationship.affection < 0.2) {
      return true;
    }
    
    // Or if trust is completely broken
    if (relationship.trust < 0.1 && relationship.affection < 0.3) {
      return true;
    }
    
    return false;
  }
}

module.exports = new RelationshipEngine();