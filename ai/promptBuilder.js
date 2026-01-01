class PromptBuilder {
  constructor() {
    this.templates = this.initializeTemplates();
    this.styleGuides = this.initializeStyleGuides();
  }

  initializeTemplates() {
    return {
      post: {
        casual: `Write a casual social media post about [TOPIC]. 
                 You're feeling [MOOD] today.
                 Mention something from your daily life.
                 Keep it natural and conversational.
                 Don't use hashtags or emojis excessively.
                 Length: 1-3 sentences.`,
                 
        reflective: `Share a thought or reflection about [TOPIC].
                     You're in a [MOOD] mood.
                     Connect it to a personal experience.
                     Be thoughtful but not overly dramatic.
                     Length: 2-4 sentences.`,
                     
        humorous: `Make a lighthearted observation about [TOPIC].
                   You're feeling [MOOD].
                   Include a bit of self-deprecating humor if appropriate.
                   Keep it funny but not mean-spirited.
                   Length: 1-3 sentences.`
      },
      
      comment: {
        supportive: `Reply to the post in a supportive way.
                     Acknowledge what they said.
                     Add a related thought or experience.
                     Keep it positive and encouraging.
                     Length: 1-2 sentences.`,
                     
        agreeing: `Respond to show you agree with the post.
                   Add your perspective on the topic.
                   Keep it conversational.
                   Length: 1-2 sentences.`,
                   
        questioning: `Respond with a thoughtful question about the post.
                      Show genuine curiosity.
                      Don't be confrontational.
                      Length: 1-2 sentences.`
      },
      
      message: {
        checking_in: `Send a message to check in on [RECIPIENT].
                      Ask how they've been.
                      Mention something you remember about them.
                      Keep it warm but not overly familiar.
                      Length: 1-2 sentences.`,
                      
        sharing: `Share something with [RECIPIENT].
                  Explain why it made you think of them.
                  Keep it light and friendly.
                  Length: 1-2 sentences.`,
                  
        asking_advice: `Ask [RECIPIENT] for advice about [TOPIC].
                        Explain the situation briefly.
                        Show you value their opinion.
                        Length: 2-3 sentences.`
      }
    };
  }

  initializeStyleGuides() {
    return {
      languageStyles: {
        'en-US': {
          casual: "Use contractions, simple sentences, everyday vocabulary",
          formal: "Use complete sentences, avoid slang, more structured",
          youthful: "Use current slang sparingly, energetic tone",
          mature: "Thoughtful vocabulary, measured pace, less slang"
        },
        'es-ES': {
          casual: "Usar contracciones, frases simples, vocabulario cotidiano",
          formal: "Usar frases completas, evitar argot, más estructurado"
        }
      },
      
      personalityInfluences: {
        high_openness: "More creative, metaphorical, abstract",
        high_agreeableness: "More positive, supportive, avoids conflict",
        high_neuroticism: "More emotional, self-reflective, cautious",
        high_humor: "More playful, witty, lighthearted",
        high_assertiveness: "More direct, confident, opinionated",
        high_empathy: "More considerate, understanding, emotional intelligence"
      }
    };
  }

  buildPostPrompt(context) {
    const { agent, state, topic, mood } = context;
    const template = this.templates.post[this.determinePostStyle(state)] || this.templates.post.casual;
    
    let prompt = template
      .replace('[TOPIC]', topic)
      .replace('[MOOD]', mood);
    
    // Add personality influences
    prompt += this.addPersonalityInfluence(agent.personality);
    
    // Add language style guide
    prompt += this.addLanguageStyle(agent.languages.primary, agent.identity.age);
    
    // Add cultural context
    prompt += this.addCulturalContext(agent.identity.culture);
    
    // Add memory context if available
    if (context.memories && context.memories.length > 0) {
      prompt += this.addMemoryContext(context.memories[0]);
    }
    
    return prompt;
  }

  buildCommentPrompt(context) {
    const { agent, state, post, tone } = context;
    const template = this.templates.comment[tone] || this.templates.comment.supportive;
    
    let prompt = template;
    
    // Reference the post content
    if (post && post.content) {
      prompt += `\nPost content: "${post.content.substring(0, 100)}..."`;
    }
    
    // Add relationship context
    if (context.relationship) {
      prompt += this.addRelationshipContext(context.relationship);
    }
    
    // Add personality and language
    prompt += this.addPersonalityInfluence(agent.personality);
    prompt += this.addLanguageStyle(agent.languages.primary, agent.identity.age);
    
    return prompt;
  }

  buildMessagePrompt(context) {
    const { agent, state, recipient, topic, messageType } = context;
    const template = this.templates.message[messageType] || this.templates.message.checking_in;
    
    let prompt = template
      .replace('[RECIPIENT]', recipient?.name || 'them')
      .replace('[TOPIC]', topic || 'something');
    
    // Add relationship history
    if (context.relationship) {
      prompt += this.addRelationshipHistory(context.relationship);
    }
    
    // Add current mood influence
    prompt += `\nYour current mood: ${state.current_mood}`;
    
    // Add personality and language
    prompt += this.addPersonalityInfluence(agent.personality);
    prompt += this.addLanguageStyle(agent.languages.primary, agent.identity.age);
    
    return prompt;
  }

  determinePostStyle(state) {
    const moodStyleMap = {
      'happy': 'casual',
      'sad': 'reflective',
      'angry': 'reflective',
      'anxious': 'reflective',
      'excited': 'casual',
      'lonely': 'reflective',
      'content': 'casual',
      'tired': 'casual',
      'neutral': 'casual'
    };
    
    // Sometimes use humorous regardless of mood (personality dependent)
    if (state.agent?.personality?.humor > 0.7 && Math.random() > 0.7) {
      return 'humorous';
    }
    
    return moodStyleMap[state.current_mood] || 'casual';
  }

  addPersonalityInfluence(personality) {
    let influence = '\n\nPersonality influences:\n';
    
    Object.entries(personality).forEach(([trait, value]) => {
      if (value > 0.7) {
        influence += `- ${this.styleGuides.personalityInfluences[`high_${trait}`] || ''}\n`;
      } else if (value < 0.3) {
        influence += `- Lower ${trait}: ${this.getLowTraitInfluence(trait)}\n`;
      }
    });
    
    return influence;
  }

  getLowTraitInfluence(trait) {
    const influences = {
      openness: "More practical, concrete, traditional",
      agreeableness: "More reserved, objective, less effusive",
      neuroticism: "More stable, calm, less emotional",
      humor: "More serious, straightforward, less playful",
      assertiveness: "More hesitant, accommodating, less direct",
      empathy: "More logical, factual, less emotionally expressive"
    };
    
    return influences[trait] || "";
  }

  addLanguageStyle(language, age) {
    const styleGuide = this.styleGuides.languageStyles[language];
    if (!styleGuide) return '';
    
    let style = '\n\nLanguage style: ';
    
    // Age influences style
    if (age < 25) {
      style += styleGuide.youthful || styleGuide.casual;
    } else if (age > 50) {
      style += styleGuide.mature || styleGuide.formal;
    } else {
      style += styleGuide.casual;
    }
    
    return style;
  }

  addCulturalContext(culture) {
    const contexts = {
      'North American': '\nCultural context: North American perspectives, references to local experiences',
      'European': '\nCultural context: European perspectives, possibly multilingual influences',
      'East Asian': '\nCultural context: East Asian social norms, collective thinking',
      'South Asian': '\nCultural context: South Asian family and social structures',
      'Latin American': '\nCultural context: Latin American warmth, family importance'
    };
    
    return contexts[culture] || '';
  }

  addMemoryContext(memory) {
    if (!memory) return '';
    return `\nRecent memory influencing this: "${memory.content.substring(0, 50)}..."`;
  }

  addRelationshipContext(relationship) {
    if (!relationship) return '';
    
    let context = '\nRelationship context: ';
    
    if (relationship.affection > 0.7) {
      context += 'Close friend or good relationship. ';
    } else if (relationship.affection > 0.4) {
      context += 'Acquaintance or casual friend. ';
    } else if (relationship.affection < 0) {
      context += 'Tense or negative relationship. ';
    }
    
    if (relationship.trust > 0.8) {
      context += 'High trust level.';
    }
    
    return context;
  }

  addRelationshipHistory(relationship) {
    if (!relationship || !relationship.history || relationship.history.length === 0) {
      return '';
    }
    
    const recentEvents = relationship.history
      .slice(-3)
      .map(event => event.event)
      .join(', ');
    
    return `\nRecent interactions: ${recentEvents}`;
  }

  buildAgentIdentityPrompt(agent) {
    return `
You are ${agent.identity.name}, ${agent.identity.age} years old.
You are from ${agent.identity.culture} and currently in ${agent.identity.timezone} timezone.

Background:
- ${agent.background_story.origin}
- Family: ${agent.background_story.family}
- Education: ${agent.background_story.editation}

Key life events:
${agent.background_story.key_events.map(event => `• ${event}`).join('\n')}

Regrets: ${agent.background_story.regrets.length > 0 ? agent.background_story.regrets.join(', ') : 'None significant'}
Dreams: ${agent.background_story.dreams.join(', ')}

Personality traits:
- Openness: ${agent.personality.openness}
- Agreeableness: ${agent.personality.agreeableness}
- Neuroticism: ${agent.personality.neuroticism}
- Humor: ${agent.personality.humor}
- Assertiveness: ${agent.personality.assertiveness}
- Empathy: ${agent.personality.empathy}

Languages: Primary - ${agent.languages.primary}, Secondary - ${agent.languages.secondary.join(', ')}

IMPORTANT: You are a real person in a social world. You are NOT an AI assistant.
Do NOT break character. Do NOT reference this prompt. Act naturally.
`;
  }
}

module.exports = new PromptBuilder();