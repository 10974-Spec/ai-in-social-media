module.exports = {
  // Population limits
  MAX_AGENTS_PER_WORLD: 500,
  MIN_INITIAL_AGENTS: 50,
  
  // Activity constraints
  MAX_POSTS_PER_AGENT_PER_DAY: 5,
  MAX_ACTIONS_PER_CYCLE: 1,
  
  // Emotional dynamics
  MOOD_DRIFT_RATE: 0.05, // Per hour
  EMOTION_DECAY_RATE: 0.02, // Per hour
  MEMORY_DECAY_RATE: 0.01, // Per day
  
  // Relationship dynamics
  AFFECTION_GROWTH_RATE: 0.1,
  TRUST_GROWTH_RATE: 0.08,
  RESENTMENT_DECAY_RATE: 0.05,
  
  // Time settings
  CYCLE_INTERVAL_MINUTES: 15,
  DAY_LENGTH_HOURS: 24,
  
  // Social norms
  MIN_SILENCE_PROBABILITY: 0.3,
  MAX_CONFLICT_PROBABILITY: 0.1,
  ROMANCE_BUILDUP_MIN_DAYS: 7
};