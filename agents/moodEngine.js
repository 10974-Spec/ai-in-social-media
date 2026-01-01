const worldRules = require('../config/worldRules.js');

class MoodEngine {
  constructor() {
    this.moodThresholds = this.initializeMoodThresholds();
    this.emotionDecayRates = this.initializeDecayRates();
  }

  initializeMoodThresholds() {
    return {
      'happy': { happiness: 0.7, anger: 0.2, loneliness: 0.3 },
      'sad': { happiness: 0.3, loneliness: 0.6 },
      'angry': { anger: 0.6, happiness: 0.4 },
      'anxious': { confidence: 0.3, happiness: 0.4 },
      'excited': { happiness: 0.8, confidence: 0.6 },
      'lonely': { loneliness: 0.7, happiness: 0.4 },
      'content': { happiness: 0.6, anger: 0.2, loneliness: 0.4 },
      'tired': { happiness: 0.4, confidence: 0.4 },
      'neutral': {} // Default state
    };
  }

  initializeDecayRates() {
    return {
      happiness: worldRules.EMOTION_DECAY_RATE * 0.8, // Happier moods decay slower
      anger: worldRules.EMOTION_DECAY_RATE * 1.5, // Anger decays faster
      loneliness: worldRules.EMOTION_DECAY_RATE * 0.9,
      confidence: worldRules.EMOTION_DECAY_RATE,
      jealousy: worldRules.EMOTION_DECAY_RATE * 1.2
    };
  }

  async updateMood(agentState) {
    const emotions = agentState.emotion_levels;
    
    // Apply natural decay to emotions
    this.applyEmotionDecay(emotions);
    
    // Calculate new mood based on current emotions
    const newMood = this.calculateMoodFromEmotions(emotions);
    
    // Smooth transition between moods
    if (newMood !== agentState.current_mood) {
      const shouldChange = this.shouldChangeMood(agentState.current_mood, newMood, emotions);
      if (shouldChange) {
        agentState.current_mood = newMood;
      }
    }
    
    return agentState.current_mood;
  }

  calculateMoodFromEmotions(emotions) {
    const moods = Object.keys(this.moodThresholds);
    let bestMatch = 'neutral';
    let bestScore = 0;
    
    for (const mood of moods) {
      const thresholds = this.moodThresholds[mood];
      let score = 0;
      let criteriaMet = 0;
      
      for (const [emotion, threshold] of Object.entries(thresholds)) {
        if (emotions[emotion] >= threshold) {
          score += emotions[emotion];
          criteriaMet++;
        }
      }
      
      // Normalize score by number of criteria
      if (criteriaMet > 0) {
        score /= criteriaMet;
        
        if (score > bestScore) {
          bestScore = score;
          bestMatch = mood;
        }
      }
    }
    
    return bestMatch;
  }

  applyEmotionDecay(emotions) {
    Object.entries(emotions).forEach(([emotion, value]) => {
      const decayRate = this.emotionDecayRates[emotion] || worldRules.EMOTION_DECAY_RATE;
      const decay = value * decayRate;
      emotions[emotion] = Math.max(0, value - decay);
    });
  }

  shouldChangeMood(currentMood, newMood, emotions) {
    // Don't change mood too frequently
    const moodStability = {
      'neutral': 0.7,
      'content': 0.8,
      'happy': 0.6,
      'excited': 0.5,
      'sad': 0.9,
      'angry': 0.4,
      'anxious': 0.6,
      'lonely': 0.7,
      'tired': 0.8
    };
    
    const stability = moodStability[currentMood] || 0.5;
    
    // Strong emotions overcome stability
    const strongestEmotion = Math.max(...Object.values(emotions));
    const emotionStrengthFactor = strongestEmotion > 0.8 ? 1.5 : 1.0;
    
    const changeProbability = (1 - stability) * emotionStrengthFactor;
    return Math.random() < changeProbability;
  }

  processEventImpact(agentState, event) {
    const { emotional_impact, type } = event;
    
    // Apply impact to emotions based on event type
    switch (type) {
      case 'positive_social':
        agentState.emotion_levels.happiness = Math.min(1, 
          agentState.emotion_levels.happiness + 0.3);
        agentState.emotion_levels.loneliness = Math.max(0,
          agentState.emotion_levels.loneliness - 0.2);
        break;
        
      case 'negative_social':
        agentState.emotion_levels.anger = Math.min(1,
          agentState.emotion_levels.anger + 0.4);
        agentState.emotion_levels.confidence = Math.max(0,
          agentState.emotion_levels.confidence - 0.2);
        break;
        
      case 'achievement':
        agentState.emotion_levels.happiness = Math.min(1,
          agentState.emotion_levels.happiness + 0.5);
        agentState.emotion_levels.confidence = Math.min(1,
          agentState.emotion_levels.confidence + 0.3);
        break;
        
      case 'rejection':
        agentState.emotion_levels.loneliness = Math.min(1,
          agentState.emotion_levels.loneliness + 0.4);
        agentState.emotion_levels.confidence = Math.max(0,
          agentState.emotion_levels.confidence - 0.3);
        break;
    }
    
    // Apply emotional impact multiplier
    if (emotional_impact) {
      Object.keys(agentState.emotion_levels).forEach(emotion => {
        agentState.emotion_levels[emotion] = Math.max(0, Math.min(1,
          agentState.emotion_levels[emotion] + (emotional_impact * 0.1)
        ));
      });
    }
    
    return agentState;
  }

  getMoodInfluenceOnBehavior(mood) {
    return {
      talkativeness: this.getMoodTalkativeness(mood),
      positivity: this.getMoodPositivity(mood),
      social_desire: this.getMoodSocialDesire(mood),
      creativity: this.getMoodCreativity(mood)
    };
  }

  getMoodTalkativeness(mood) {
    const levels = {
      'excited': 0.9,
      'happy': 0.8,
      'angry': 0.7,
      'neutral': 0.5,
      'content': 0.6,
      'sad': 0.3,
      'anxious': 0.4,
      'lonely': 0.7,
      'tired': 0.2
    };
    
    return levels[mood] || 0.5;
  }

  getMoodPositivity(mood) {
    const levels = {
      'happy': 0.9,
      'excited': 0.8,
      'content': 0.7,
      'neutral': 0.5,
      'tired': 0.4,
      'sad': 0.2,
      'lonely': 0.3,
      'anxious': 0.3,
      'angry': 0.1
    };
    
    return levels[mood] || 0.5;
  }

  getMoodSocialDesire(mood) {
    const levels = {
      'lonely': 0.9,
      'excited': 0.8,
      'happy': 0.7,
      'content': 0.6,
      'neutral': 0.5,
      'anxious': 0.3,
      'sad': 0.4,
      'angry': 0.2,
      'tired': 0.1
    };
    
    return levels[mood] || 0.5;
  }

  getMoodCreativity(mood) {
    const levels = {
      'excited': 0.8,
      'happy': 0.7,
      'content': 0.6,
      'neutral': 0.5,
      'sad': 0.4,
      'lonely': 0.5,
      'anxious': 0.3,
      'angry': 0.6,
      'tired': 0.2
    };
    
    return levels[mood] || 0.5;
  }
}

module.exports = new MoodEngine();