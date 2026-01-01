const Agent = require('../models/Agent.js');

class AgentValidator {
  constructor() {
    this.rules = this.initializeValidationRules();
  }

  initializeValidationRules() {
    return {
      // Personality trait constraints
      personality: {
        min_range: 0.0,
        max_range: 1.0,
        balanced_threshold: 0.7, // No extreme traits
        inconsistency_allowed: true
      },
      
      // Background story rules
      background: {
        min_struggles: 1,
        max_wounds: 1,
        min_neutral_memories: 1,
        min_real_references: 1,
        no_cinematic_trauma: true,
        no_perfect_lives: true
      },
      
      // Demographic constraints
      demographics: {
        min_age: 18,
        max_age: 85,
        valid_genders: ['male', 'female', 'non-binary', 'prefer-not-to-say'],
        valid_orientations: ['straight', 'gay', 'lesbian', 'bisexual', 'pansexual', 'asexual', 'questioning']
      }
    };
  }

  async validateAgent(agentData) {
    const errors = [];
    const warnings = [];

    // Validate personality traits
    const personalityErrors = this.validatePersonality(agentData.personality);
    errors.push(...personalityErrors.errors);
    warnings.push(...personalityErrors.warnings);

    // Validate background story
    const backgroundErrors = this.validateBackground(agentData.background_story);
    errors.push(...backgroundErrors.errors);
    warnings.push(...backgroundErrors.warnings);

    // Validate demographics
    const demographicErrors = this.validateDemographics(agentData.identity);
    errors.push(...demographicErrors.errors);
    warnings.push(...demographicErrors.warnings);

    // Check for uniqueness
    const uniquenessErrors = await this.checkUniqueness(agentData);
    errors.push(...uniquenessErrors);

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  validatePersonality(personality) {
    const errors = [];
    const warnings = [];

    Object.entries(personality).forEach(([trait, value]) => {
      // Check range
      if (value < this.rules.personality.min_range || value > this.rules.personality.max_range) {
        errors.push(`Personality trait "${trait}" value ${value} is out of range`);
      }

      // Check for extremes
      if (value > this.rules.personality.balanced_threshold || 
          value < (1 - this.rules.personality.balanced_threshold)) {
        warnings.push(`Personality trait "${trait}" is extreme (${value})`);
      }
    });

    return { errors, warnings };
  }

  validateBackground(background) {
    const errors = [];
    const warnings = [];
    const rules = this.rules.background;

    // Check for struggles
    const struggleKeywords = ['struggled', 'difficult', 'challenging', 'hard time'];
    const hasStruggle = background.key_events.some(event => 
      struggleKeywords.some(keyword => event.toLowerCase().includes(keyword))
    );

    if (!hasStruggle && background.key_events.length >= rules.min_struggles) {
      errors.push(`Background lacks ordinary struggle (minimum ${rules.min_struggles} required)`);
    }

    // Check for wounds (limit to max_wounds)
    const woundKeywords = ['lost', 'failed', 'rejected', 'ended badly', 'scare'];
    const woundCount = background.key_events.filter(event =>
      woundKeywords.some(keyword => event.toLowerCase().includes(keyword))
    ).length;

    if (woundCount > rules.max_wounds) {
      errors.push(`Background has too many emotional wounds (${woundCount} > ${rules.max_wounds})`);
    }

    // Check for neutral memories
    const neutralKeywords = ['worked', 'took', 'volunteered', 'learned', 'joined'];
    const hasNeutralMemory = background.key_events.some(event =>
      neutralKeywords.some(keyword => event.toLowerCase().includes(keyword))
    );

    if (!hasNeutralMemory) {
      errors.push(`Background lacks neutral memory`);
    }

    // Check for real human references
    const referenceKeywords = ['music', 'TV', 'social media', 'video games', 'school', 'work'];
    const hasRealReference = background.key_events.some(event =>
      referenceKeywords.some(keyword => event.toLowerCase().includes(keyword))
    );

    if (!hasRealReference) {
      errors.push(`Background lacks real human reference`);
    }

    // Check for cinematic trauma
    const traumaKeywords = ['murder', 'death', 'tragedy', 'disaster', 'violence'];
    const hasTrauma = background.key_events.some(event =>
      traumaKeywords.some(keyword => event.toLowerCase().includes(keyword))
    );

    if (hasTrauma && rules.no_cinematic_trauma) {
      errors.push(`Background contains cinematic trauma`);
    }

    // Check for perfect life
    if (background.regrets.length === 0 && woundCount === 0) {
      warnings.push(`Background may be too perfect`);
    }

    return { errors, warnings };
  }

  validateDemographics(identity) {
    const errors = [];
    const warnings = [];
    const rules = this.rules.demographics;

    // Check age
    if (identity.age < rules.min_age || identity.age > rules.max_age) {
      errors.push(`Age ${identity.age} is outside valid range (${rules.min_age}-${rules.max_age})`);
    }

    // Check gender
    if (!rules.valid_genders.includes(identity.gender)) {
      errors.push(`Invalid gender: ${identity.gender}`);
    }

    // Check orientation
    if (!rules.valid_orientations.includes(identity.orientation)) {
      errors.push(`Invalid orientation: ${identity.orientation}`);
    }

    return { errors, warnings };
  }

  async checkUniqueness(agentData) {
    const errors = [];

    // Check for existing agent with same name and culture
    const existing = await Agent.findOne({
      'identity.name': agentData.identity.name,
      'identity.culture': agentData.identity.culture
    });

    if (existing) {
      errors.push(`Agent with name "${agentData.identity.name}" and culture "${agentData.identity.culture}" already exists`);
    }

    return errors;
  }
}

module.exports = new AgentValidator();