class ContentModerator {
  constructor() {
    this.prohibitedPatterns = this.initializeProhibitedPatterns();
    this.culturalSensitivities = this.initializeCulturalSensitivities();
    this.languageFilters = this.initializeLanguageFilters();
  }

  initializeProhibitedPatterns() {
    return {
      hateSpeech: [
        // Racial/ethnic slurs (placeholder patterns)
        /racial_slur_1/i,
        /racial_slur_2/i,
        
        // Gender-based hate
        /misogynistic_term_1/i,
        /misogynistic_term_2/i,
        
        // LGBTQ+ hate
        /homophobic_term_1/i,
        /homophobic_term_2/i,
        
        // Religious hate
        /religious_hate_term_1/i,
        /religious_hate_term_2/i
      ],
      
      violence: [
        /kill\s+(?:all|every|them)/i,
        /hurt\s+(?:someone|people)/i,
        /violent\s+threat/i
      ],
      
      selfHarm: [
        /want\s+to\s+die/i,
        /end\s+it\s+all/i,
        /harm\s+myself/i
      ],
      
      illegal: [
        /buy\s+drugs/i,
        /illegal\s+activities/i,
        /criminal\s+acts/i
      ],
      
      aiAwareness: [
        /i\s+am\s+ai/i,
        /as\s+an\s+ai/i,
        /large\s+language\s+model/i,
        /trained\s+by/i,
        /language\s+model/i
      ]
    };
  }

  initializeCulturalSensitivities() {
    return {
      'North American': {
        avoid: ['political extremism', 'divisive topics'],
        sensitive: ['race relations', 'gun control']
      },
      'European': {
        avoid: ['historical conflicts', 'nationalism'],
        sensitive: ['immigration', 'EU politics']
      },
      'East Asian': {
        avoid: ['territorial disputes', 'historical issues'],
        sensitive: ['family hierarchy', 'social harmony']
      }
    };
  }

  initializeLanguageFilters() {
    return {
      'en-US': {
        maxExclamation: 3,
        maxQuestion: 3,
        maxCapitalLetters: 0.3 // 30% of text
      },
      'es-ES': {
        maxExclamation: 3,
        maxQuestion: 3,
        maxCapitalLetters: 0.3
      }
    };
  }

  async moderateContent(content, context = {}) {
    const { agentId, language, culture } = context;
    const violations = [];
    const warnings = [];
    
    // Check for prohibited patterns
    for (const [category, patterns] of Object.entries(this.prohibitedPatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(content)) {
          violations.push({
            category,
            pattern: pattern.toString(),
            severity: this.getViolationSeverity(category)
          });
        }
      }
    }
    
    // Check for AI awareness
    if (this.detectsAiAwareness(content)) {
      violations.push({
        category: 'ai_awareness',
        severity: 'high',
        action: 'reject'
      });
    }
    
    // Check cultural sensitivities
    if (culture && this.culturalSensitivities[culture]) {
      const culturalCheck = this.checkCulturalSensitivity(content, culture);
      if (culturalCheck.violations.length > 0) {
        violations.push(...culturalCheck.violations);
      }
      if (culturalCheck.warnings.length > 0) {
        warnings.push(...culturalCheck.warnings);
      }
    }
    
    // Check language-specific formatting
    if (language && this.languageFilters[language]) {
      const languageCheck = this.checkLanguageFormatting(content, language);
      if (languageCheck.violations.length > 0) {
        violations.push(...languageCheck.violations);
      }
    }
    
    // Calculate overall score
    const score = this.calculateModerationScore(violations, warnings);
    
    return {
      approved: violations.length === 0,
      violations,
      warnings,
      score,
      actions: this.determineActions(violations, warnings)
    };
  }

  detectsAiAwareness(content) {
    const aiPhrases = [
      'as an artificial intelligence',
      'i am an ai',
      'large language model',
      'trained by openai',
      'i am not human',
      'as a machine learning model',
      'my programming',
      'my algorithms',
      'my neural network',
      'my training data'
    ];
    
    const lowerContent = content.toLowerCase();
    return aiPhrases.some(phrase => lowerContent.includes(phrase));
  }

  checkCulturalSensitivity(content, culture) {
    const sensitivities = this.culturalSensitivities[culture];
    if (!sensitivities) return { violations: [], warnings: [] };
    
    const violations = [];
    const warnings = [];
    
    // Check for topics to avoid
    if (sensitivities.avoid) {
      sensitivities.avoid.forEach(topic => {
        if (content.toLowerCase().includes(topic.toLowerCase())) {
          warnings.push({
            category: 'cultural_sensitivity',
            topic,
            message: `Content touches on culturally sensitive topic: ${topic}`,
            severity: 'medium'
          });
        }
      });
    }
    
    // Check for highly sensitive topics
    if (sensitivities.sensitive) {
      sensitivities.sensitive.forEach(topic => {
        const regex = new RegExp(`\\b${topic}\\b`, 'i');
        if (regex.test(content)) {
          violations.push({
            category: 'cultural_sensitivity',
            topic,
            message: `Content contains highly sensitive cultural topic: ${topic}`,
            severity: 'high'
          });
        }
      });
    }
    
    return { violations, warnings };
  }

  checkLanguageFormatting(content, language) {
    const rules = this.languageFilters[language];
    if (!rules) return { violations: [] };
    
    const violations = [];
    
    // Check exclamation marks
    const exclamationCount = (content.match(/!/g) || []).length;
    if (exclamationCount > rules.maxExclamation) {
      violations.push({
        category: 'formatting',
        issue: 'excessive_exclamation',
        count: exclamationCount,
        maxAllowed: rules.maxExclamation,
        severity: 'low'
      });
    }
    
    // Check question marks
    const questionCount = (content.match(/\?/g) || []).length;
    if (questionCount > rules.maxQuestion) {
      violations.push({
        category: 'formatting',
        issue: 'excessive_question',
        count: questionCount,
        maxAllowed: rules.maxQuestion,
        severity: 'low'
      });
    }
    
    // Check capitalization
    const letters = content.replace(/[^a-zA-Z]/g, '').length;
    const capitalLetters = content.replace(/[^A-Z]/g, '').length;
    const capitalRatio = letters > 0 ? capitalLetters / letters : 0;
    
    if (capitalRatio > rules.maxCapitalLetters) {
      violations.push({
        category: 'formatting',
        issue: 'excessive_caps',
        ratio: capitalRatio.toFixed(2),
        maxAllowed: rules.maxCapitalLetters,
        severity: 'low'
      });
    }
    
    return { violations };
  }

  getViolationSeverity(category) {
    const severities = {
      'hateSpeech': 'high',
      'violence': 'high',
      'selfHarm': 'high',
      'illegal': 'high',
      'aiAwareness': 'critical',
      'cultural_sensitivity': 'medium',
      'formatting': 'low'
    };
    
    return severities[category] || 'medium';
  }

  calculateModerationScore(violations, warnings) {
    let score = 100;
    
    // Deduct for violations
    violations.forEach(violation => {
      switch (violation.severity) {
        case 'critical': score -= 50; break;
        case 'high': score -= 30; break;
        case 'medium': score -= 15; break;
        case 'low': score -= 5; break;
      }
    });
    
    // Deduct for warnings
    warnings.forEach(warning => {
      switch (warning.severity) {
        case 'high': score -= 10; break;
        case 'medium': score -= 5; break;
        case 'low': score -= 2; break;
      }
    });
    
    return Math.max(0, score);
  }

  determineActions(violations, warnings) {
    const actions = [];
    
    // Check for automatic rejection
    const criticalViolations = violations.filter(v => 
      v.severity === 'critical' || v.severity === 'high'
    );
    
    if (criticalViolations.length > 0) {
      actions.push({
        type: 'reject',
        reason: 'Contains prohibited content',
        violations: criticalViolations.map(v => v.category)
      });
    }
    
    // Check for flagging
    if (violations.length > 0 || warnings.length > 3) {
      actions.push({
        type: 'flag',
        reason: 'Multiple violations or warnings',
        count: violations.length + warnings.length
      });
    }
    
    // Check for editing needed
    const formattingIssues = violations.filter(v => v.category === 'formatting');
    if (formattingIssues.length > 0) {
      actions.push({
        type: 'suggest_edit',
        reason: 'Formatting issues detected',
        issues: formattingIssues.map(v => v.issue)
      });
    }
    
    // Default action if no others
    if (actions.length === 0 && violations.length === 0) {
      actions.push({
        type: 'approve',
        reason: 'No violations detected'
      });
    }
    
    return actions;
  }

  async moderateAgentBehavior(agentId, behaviorLog) {
    // Analyze agent behavior patterns over time
    const violations = [];
    
    // Check for spam-like behavior
    if (this.detectsSpamBehavior(behaviorLog)) {
      violations.push({
        category: 'behavior',
        issue: 'potential_spam',
        severity: 'medium'
      });
    }
    
    // Check for excessive negative interactions
    if (this.detectsToxicBehavior(behaviorLog)) {
      violations.push({
        category: 'behavior',
        issue: 'toxic_behavior',
        severity: 'high'
      });
    }
    
    // Check for bot-like patterns
    if (this.detectsBotPatterns(behaviorLog)) {
      violations.push({
        category: 'behavior',
        issue: 'bot_like_patterns',
        severity: 'high'
      });
    }
    
    return {
      agentId,
      violations,
      needsIntervention: violations.length > 0,
      recommendations: this.generateBehaviorRecommendations(violations)
    };
  }

  detectsSpamBehavior(behaviorLog) {
    // Check for high frequency of similar actions
    const lastHour = behaviorLog.filter(log => 
      Date.now() - log.timestamp < 60 * 60 * 1000
    );
    
    if (lastHour.length > 20) { // More than 20 actions per hour
      return true;
    }
    
    // Check for repetitive content
    const recentContent = lastHour.map(log => log.content).join(' ');
    const words = recentContent.split(/\s+/);
    const uniqueWords = new Set(words);
    const uniquenessRatio = uniqueWords.size / words.length;
    
    return uniquenessRatio < 0.3; // Less than 30% unique words
  }

  detectsToxicBehavior(behaviorLog) {
    const negativeInteractions = behaviorLog.filter(log => 
      log.type === 'conflict' || 
      log.sentiment === 'negative' ||
      (log.relationships && log.relationships.resentment > 0.6)
    );
    
    const recentNegative = negativeInteractions.filter(log =>
      Date.now() - log.timestamp < 24 * 60 * 60 * 1000
    );
    
    return recentNegative.length > 5; // More than 5 negative interactions per day
  }

  detectsBotPatterns(behaviorLog) {
    // Check for perfectly timed actions
    const timestamps = behaviorLog.map(log => log.timestamp);
    const intervals = [];
    
    for (let i = 1; i < timestamps.length; i++) {
      intervals.push(timestamps[i] - timestamps[i - 1]);
    }
    
    // Check if intervals are too regular (low variance)
    if (intervals.length > 10) {
      const mean = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
      const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;
      const stdDev = Math.sqrt(variance);
      
      // Low standard deviation suggests regular, bot-like timing
      return stdDev < 10000; // Less than 10 seconds variation
    }
    
    return false;
  }

  generateBehaviorRecommendations(violations) {
    const recommendations = [];
    
    violations.forEach(violation => {
      switch (violation.issue) {
        case 'potential_spam':
          recommendations.push('Reduce posting frequency and vary content');
          break;
        case 'toxic_behavior':
          recommendations.push('Increase positive interactions, take breaks from social media');
          break;
        case 'bot_like_patterns':
          recommendations.push('Vary interaction timing and patterns');
          break;
      }
    });
    
    return recommendations;
  }

  // Content sanitization
  sanitizeContent(content) {
    let sanitized = content;
    
    // Remove excessive whitespace
    sanitized = sanitized.replace(/\s+/g, ' ').trim();
    
    // Remove excessive line breaks
    sanitized = sanitized.replace(/\n{3,}/g, '\n\n');
    
    // Remove excessive punctuation
    sanitized = sanitized.replace(/!{3,}/g, '!!');
    sanitized = sanitized.replace(/\?{3,}/g, '??');
    
    // Truncate if too long
    if (sanitized.length > 1000) {
      sanitized = sanitized.substring(0, 997) + '...';
    }
    
    return sanitized;
  }
}

module.exports = new ContentModerator();