const aiConfig = require('../config/aiProviders.js');
const { Configuration, OpenAIApi } = require('openai');
const ContentModerator = require('../moderation/filters.js');

class TextGenerator {
  constructor() {
    this.providers = this.initializeProviders();
    this.cache = new Map();
    this.metrics = {
      requests: 0,
      successes: 0,
      failures: 0,
      totalCost: 0,
      latency: []
    };
    
    this.fallbackResponses = this.initializeFallbackResponses();
  }

  initializeProviders() {
    const providers = {};
    
    // Initialize OpenAI if API key is available
    if (aiConfig.OPENAI.API_KEY) {
      try {
        const configuration = new Configuration({
          apiKey: aiConfig.OPENAI.API_KEY,
          organization: aiConfig.OPENAI.ORGANIZATION
        });
        providers.OPENAI = new OpenAIApi(configuration);
        console.log('OpenAI provider initialized');
      } catch (error) {
        console.warn('Failed to initialize OpenAI provider:', error.message);
      }
    }
    
    // Initialize Claude if available
    if (aiConfig.CLAUDE.API_KEY) {
      // Claude initialization would go here
      console.log('Claude provider configured (implementation needed)');
    }
    
    // Initialize Gemini if available
    if (aiConfig.GEMINI.API_KEY) {
      // Gemini initialization would go here
      console.log('Gemini provider configured (implementation needed)');
    }
    
    // Initialize local provider if enabled
    if (aiConfig.LOCAL.ENABLED) {
      console.log('Local provider configured');
    }
    
    return providers;
  }

  async generate(prompt, options = {}) {
    const {
      language = 'en-US',
      tone = 'casual',
      maxLength = 500,
      temperature = aiConfig.OPENAI.PARAMETERS.DEFAULT_TEMPERATURE,
      task = 'post_generation'
    } = options;

    // Check cache first
    const cacheKey = this.generateCacheKey(prompt, options);
    if (aiConfig.CACHE.ENABLED && this.cache.has(cacheKey)) {
      console.log('Cache hit for:', cacheKey.substring(0, 50));
      return this.cache.get(cacheKey);
    }

    // Select appropriate provider
    const provider = this.selectProvider(task, language);
    
    if (!provider) {
      console.warn('No AI provider available, using fallback');
      return this.getFallbackResponse(task, options);
    }

    try {
      const startTime = Date.now();
      
      let generatedText;
      
      switch (provider.name) {
        case 'OPENAI':
          generatedText = await this.generateWithOpenAI(prompt, {
            ...options,
            temperature,
            maxLength
          });
          break;
          
        case 'CLAUDE':
          generatedText = await this.generateWithClaude(prompt, options);
          break;
          
        case 'GEMINI':
          generatedText = await this.generateWithGemini(prompt, options);
          break;
          
        case 'LOCAL':
          generatedText = await this.generateWithLocal(prompt, options);
          break;
          
        default:
          generatedText = this.getFallbackResponse(task, options);
      }
      
      const latency = Date.now() - startTime;
      
      // Post-process the text
      generatedText = this.postProcessText(generatedText, language, tone);
      
      // Moderate the content
      const moderationResult = await ContentModerator.moderateContent(generatedText, {
        language,
        task
      });
      
      if (!moderationResult.approved) {
        console.warn('Generated content failed moderation:', moderationResult.violations);
        generatedText = this.sanitizeContent(generatedText, moderationResult.violations);
      }
      
      // Update metrics
      this.updateMetrics(provider.name, true, latency, this.estimateCost(provider.name, generatedText));
      
      // Cache the result
      if (aiConfig.CACHE.ENABLED && aiConfig.CACHE.CACHEABLE_TASKS.includes(task)) {
        this.cache.set(cacheKey, generatedText);
        this.manageCacheSize();
      }
      
      return generatedText;
      
    } catch (error) {
      console.error('Text generation error:', error.message);
      this.updateMetrics(provider.name, false, 0, 0);
      
      // Retry logic
      if (this.shouldRetry(error)) {
        return this.retryGeneration(prompt, options, error);
      }
      
      return this.getFallbackResponse(task, options);
    }
  }

  async generateWithOpenAI(prompt, options) {
    const openai = this.providers.OPENAI;
    if (!openai) {
      throw new Error('OpenAI provider not available');
    }
    
    const model = this.selectOpenAIModel(options.language);
    
    const response = await openai.createChatCompletion({
      model,
      messages: [
        {
          role: "system",
          content: "You are a human being having natural thoughts and conversations. Respond as a real person would, with imperfections, hesitations, and personality. Do not sound like an AI assistant."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: Math.floor(options.maxLength / 4),
      temperature: this.adjustTemperature(options.temperature, options.tone),
      presence_penalty: aiConfig.OPENAI.PARAMETERS.PRESENCE_PENALTY,
      frequency_penalty: aiConfig.OPENAI.PARAMETERS.FREQUENCY_PENALTY,
      n: 1,
      stop: null
    });

    let text = response.data.choices[0].message.content.trim();
    
    // Ensure it's not too long
    if (text.length > options.maxLength) {
      text = text.substring(0, options.maxLength - 3) + '...';
    }
    
    return text;
  }

  async generateWithClaude(prompt, options) {
    // Implementation for Claude API
    // This is a placeholder - actual implementation would use Claude SDK
    console.log('Claude generation requested (not implemented)');
    return this.getFallbackResponse(options.task, options);
  }

  async generateWithGemini(prompt, options) {
    // Implementation for Gemini API
    // This is a placeholder - actual implementation would use Gemini SDK
    console.log('Gemini generation requested (not implemented)');
    return this.getFallbackResponse(options.task, options);
  }

  async generateWithLocal(prompt, options) {
    // Implementation for local model API
    if (!aiConfig.LOCAL.ENABLED) {
      throw new Error('Local provider not enabled');
    }
    
    try {
      const response = await fetch(`${aiConfig.LOCAL.ENDPOINT}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${aiConfig.LOCAL.API_KEY}`
        },
        body: JSON.stringify({
          model: aiConfig.LOCAL.MODELS.TEXT_GENERATION,
          messages: [
            { role: 'system', content: 'You are a human in a social conversation.' },
            { role: 'user', content: prompt }
          ],
          max_tokens: Math.floor(options.maxLength / 4),
          temperature: options.temperature
        })
      });
      
      if (!response.ok) {
        throw new Error(`Local API error: ${response.status}`);
      }
      
      const data = await response.json();
      return data.choices[0].message.content.trim();
      
    } catch (error) {
      console.error('Local generation error:', error);
      throw error;
    }
  }

  selectProvider(task, language) {
    const selectionStrategy = aiConfig.PROVIDER_SELECTION.SELECTION_STRATEGY;
    
    switch (selectionStrategy) {
      case 'priority_based':
        return this.selectByPriority(task, language);
        
      case 'load_balanced':
        return this.selectByLoadBalance();
        
      case 'cost_optimized':
        return this.selectByCostOptimization(task);
        
      default:
        return this.selectByPriority(task, language);
    }
  }

  selectByPriority(task, language) {
    // Get priority list for this task and language
    let priorities = aiConfig.PROVIDER_SELECTION.TASK_PREFERENCES[task] || 
                    aiConfig.PROVIDER_SELECTION.LANGUAGE_PREFERENCES[language] ||
                    aiConfig.PROVIDER_SELECTION.PRIORITY;
    
    // Find first available provider
    for (const providerName of priorities) {
      if (this.isProviderAvailable(providerName)) {
        return {
          name: providerName,
          instance: this.providers[providerName]
        };
      }
    }
    
    return null;
  }

  isProviderAvailable(providerName) {
    switch (providerName) {
      case 'OPENAI':
        return !!this.providers.OPENAI && !!aiConfig.OPENAI.API_KEY;
        
      case 'CLAUDE':
        return !!aiConfig.CLAUDE.API_KEY;
        
      case 'GEMINI':
        return !!aiConfig.GEMINI.API_KEY;
        
      case 'LOCAL':
        return aiConfig.LOCAL.ENABLED;
        
      case 'FALLBACK':
        return true;
        
      default:
        return false;
    }
  }

  selectOpenAIModel(language) {
    const complexLanguages = ['zh-CN', 'ja-JP', 'ko-KR', 'ar-SA'];
    
    if (complexLanguages.includes(language)) {
      return aiConfig.OPENAI.MODELS.TEXT_GENERATION.COMPLEX_LANGUAGES;
    }
    
    return aiConfig.OPENAI.MODELS.TEXT_GENERATION.DEFAULT;
  }

  adjustTemperature(baseTemp, tone) {
    const adjustments = {
      'casual': 0.1,
      'humorous': 0.3,
      'reflective': -0.1,
      'serious': -0.2,
      'emotional': 0.2
    };
    
    const adjusted = baseTemp + (adjustments[tone] || 0);
    return Math.max(
      aiConfig.OPENAI.PARAMETERS.MIN_TEMPERATURE,
      Math.min(aiConfig.OPENAI.PARAMETERS.MAX_TEMPERATURE, adjusted)
    );
  }

  generateCacheKey(prompt, options) {
    const { language, tone, task, maxLength } = options;
    return `${task}:${language}:${tone}:${maxLength}:${prompt.substring(0, 100)}`;
  }

  manageCacheSize() {
    if (this.cache.size > aiConfig.CACHE.MAX_SIZE) {
      // Remove oldest entries (first inserted)
      const keys = Array.from(this.cache.keys());
      const keysToRemove = keys.slice(0, this.cache.size - aiConfig.CACHE.MAX_SIZE);
      
      keysToRemove.forEach(key => this.cache.delete(key));
    }
  }

  updateMetrics(providerName, success, latency, cost) {
    this.metrics.requests++;
    
    if (success) {
      this.metrics.successes++;
      this.metrics.latency.push(latency);
      
      // Keep only last 100 latency measurements
      if (this.metrics.latency.length > 100) {
        this.metrics.latency.shift();
      }
    } else {
      this.metrics.failures++;
    }
    
    this.metrics.totalCost += cost;
    
    // Log monitoring data
    if (aiConfig.MONITORING.LOG_REQUESTS) {
      console.log(`AI Request: provider=${providerName}, success=${success}, latency=${latency}ms, cost=$${cost.toFixed(6)}`);
    }
  }

  estimateCost(providerName, text) {
    // Rough estimate: 1 token ≈ 4 characters for English
    const tokenCount = text.length / 4;
    
    if (!aiConfig.COST_MANAGEMENT.COST_PER_THOUSAND_TOKENS[providerName]) {
      return 0;
    }
    
    const modelCosts = aiConfig.COST_MANAGEMENT.COST_PER_THOUSAND_TOKENS[providerName];
    const model = providerName === 'OPENAI' ? 'gpt-3.5-turbo' : 'default';
    const costPerThousand = modelCosts[model] || Object.values(modelCosts)[0] || 0;
    
    return (tokenCount / 1000) * costPerThousand;
  }

  shouldRetry(error) {
    const retryable = aiConfig.RETRY.RETRYABLE_ERRORS.some(pattern => 
      error.message.toLowerCase().includes(pattern.toLowerCase())
    );
    
    return retryable;
  }

  async retryGeneration(prompt, options, originalError) {
    const maxAttempts = aiConfig.RETRY.MAX_ATTEMPTS;
    let attempt = 1;
    let delay = aiConfig.RETRY.INITIAL_DELAY;
    
    while (attempt <= maxAttempts) {
      try {
        await new Promise(resolve => setTimeout(resolve, delay));
        console.log(`Retry attempt ${attempt} for generation`);
        
        // Try with fallback provider
        const fallbackProvider = this.selectProvider('fallback', options.language);
        if (fallbackProvider) {
          return await this.generateWithFallback(prompt, options);
        }
        
      } catch (retryError) {
        console.error(`Retry attempt ${attempt} failed:`, retryError.message);
      }
      
      delay *= aiConfig.RETRY.BACKOFF_MULTIPLIER;
      delay = Math.min(delay, aiConfig.RETRY.MAX_DELAY);
      attempt++;
    }
    
    throw originalError;
  }

  async generateWithFallback(prompt, options) {
    // Simple template-based generation as fallback
    const { task, tone } = options;
    
    if (task === 'post_generation') {
      const templates = {
        casual: ["Just thinking about {topic}.", "Today was {adjective}.", "Remember when {memory}?"],
        reflective: ["Reflecting on {topic} today.", "{Topic} has been on my mind.", "Thinking about how {thought}."],
        humorous: ["{Topic}? More like {joke}!", "Why did {silly_question}?", "{Funny_observation}"]
      };
      
      const templateList = templates[tone] || templates.casual;
      const template = templateList[Math.floor(Math.random() * templateList.length)];
      
      // Very simple variable replacement
      return template
        .replace('{topic}', 'things')
        .replace('{adjective}', 'interesting')
        .replace('{memory}', 'we used to do that')
        .replace('{thought}', 'things change')
        .replace('{joke}', 'topickle')
        .replace('{silly_question}', 'the chicken cross the road')
        .replace('{funny_observation}', 'life is like a box of chocolates');
    }
    
    return this.getFallbackResponse(task, options);
  }

  initializeFallbackResponses() {
    return {
      post_generation: aiConfig.FALLBACK.RESPONSE_POOL.POSTS,
      comment_generation: aiConfig.FALLBACK.RESPONSE_POOL.COMMENTS,
      message_generation: aiConfig.FALLBACK.RESPONSE_POOL.MESSAGES,
      default: ["Just thinking out loud.", "Interesting.", "Hmm."]
    };
  }

  getFallbackResponse(task, options) {
    const responses = this.fallbackResponses[task] || this.fallbackResponses.default;
    return responses[Math.floor(Math.random() * responses.length)];
  }

  postProcessText(text, language, tone) {
    // Original post-processing logic from previous implementation
    const aiPhrases = [
      "As an AI", "I'm designed to", "My purpose is",
      "According to my knowledge", "Based on my training"
    ];
    
    aiPhrases.forEach(phrase => {
      text = text.replace(new RegExp(phrase, 'gi'), '');
    });
    
    // Add language imperfections
    if (language !== 'en-US' && language !== 'en-GB') {
      text = this.addLanguageImperfections(text, language);
    }
    
    // Add tone-appropriate imperfections
    text = this.addToneImperfections(text, tone);
    
    // Remove excessive punctuation
    text = text.replace(/!{3,}/g, '!!');
    text = text.replace(/\?{3,}/g, '??');
    
    // Ensure it ends with proper punctuation
    if (!/[.!?]$/.test(text)) {
      text += '.';
    }
    
    return text.trim();
  }

  addLanguageImperfections(text, language) {
    if (Math.random() > 0.8) {
      const imperfections = {
        'es-ES': () => text.replace(/ el /gi, ' ').replace(/ la /gi, ' '),
        'fr-FR': () => text.replace(/ le /gi, ' ').replace(/ la /gi, ' '),
        'de-DE': () => text.replace(/ der /gi, ' ').replace(/ die /gi, ' ').replace(/ das /gi, ' ')
      };
      
      const imperfectionFn = imperfections[language];
      if (imperfectionFn) {
        return imperfectionFn();
      }
    }
    
    return text;
  }

  addToneImperfections(text, tone) {
    switch (tone) {
      case 'casual':
        if (Math.random() > 0.7) {
          const fillers = ['like', 'you know', 'I mean', 'sort of'];
          const filler = fillers[Math.floor(Math.random() * fillers.length)];
          const words = text.split(' ');
          if (words.length > 3) {
            const insertAt = Math.floor(Math.random() * (words.length - 2)) + 1;
            words.splice(insertAt, 0, filler);
            text = words.join(' ');
          }
        }
        break;
        
      case 'emotional':
        if (Math.random() > 0.8 && text.length < 100) {
          const lastSentence = text.split(/[.!?]/).filter(s => s.trim()).pop();
          if (lastSentence) {
            text = text.replace(/[.!?]$/, '') + '. ' + lastSentence.trim() + '...';
          }
        }
        break;
    }
    
    return text;
  }

  sanitizeContent(text, violations) {
    // Remove problematic content based on violations
    let sanitized = text;
    
    violations.forEach(violation => {
      if (violation.category === 'hateSpeech' || violation.category === 'violence') {
        // Replace with generic content
        sanitized = "I was going to say something, but never mind.";
      }
    });
    
    return sanitized;
  }

  getMetrics() {
    const successRate = this.metrics.requests > 0 ? 
      (this.metrics.successes / this.metrics.requests) * 100 : 0;
    
    const avgLatency = this.metrics.latency.length > 0 ?
      this.metrics.latency.reduce((a, b) => a + b, 0) / this.metrics.latency.length : 0;
    
    return {
      requests: this.metrics.requests,
      successes: this.metrics.successes,
      failures: this.metrics.failures,
      successRate: successRate.toFixed(2) + '%',
      averageLatency: avgLatency.toFixed(0) + 'ms',
      totalCost: '$' + this.metrics.totalCost.toFixed(4),
      cacheSize: this.cache.size,
      cacheHitRate: this.calculateCacheHitRate()
    };
  }

  calculateCacheHitRate() {
    const totalRequests = this.metrics.requests;
    const cacheHits = totalRequests - this.metrics.successes - this.metrics.failures;
    return totalRequests > 0 ? ((cacheHits / totalRequests) * 100).toFixed(2) + '%' : '0%';
  }

  clearCache() {
    this.cache.clear();
    console.log('AI generation cache cleared');
  }

  async generateMultiple(prompt, options, count = 3) {
    const generations = [];
    const batchSize = aiConfig.PERFORMANCE.BATCH_SIZE;
    
    for (let i = 0; i < count; i += batchSize) {
      const batchCount = Math.min(batchSize, count - i);
      const batchPromises = [];
      
      for (let j = 0; j < batchCount; j++) {
        // Slight variation for diversity
        const variedOptions = {
          ...options,
          temperature: options.temperature + (Math.random() - 0.5) * 0.2
        };
        
        batchPromises.push(this.generate(prompt, variedOptions));
      }
      
      const batchResults = await Promise.allSettled(batchPromises);
      batchResults.forEach(result => {
        if (result.status === 'fulfilled') {
          generations.push(result.value);
        }
      });
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < count) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return generations;
  }

  checkCostLimit() {
    const dailyBudget = aiConfig.COST_MANAGEMENT.BUDGET_PER_DAY;
    const alertThreshold = aiConfig.COST_MANAGEMENT.ALERT_THRESHOLD;
    
    if (this.metrics.totalCost >= dailyBudget * alertThreshold) {
      console.warn(`AI cost alert: $${this.metrics.totalCost.toFixed(2)} spent (${(this.metrics.totalCost / dailyBudget * 100).toFixed(1)}% of daily budget)`);
      
      if (this.metrics.totalCost >= dailyBudget) {
        console.error('Daily AI budget exceeded. Switching to fallback mode.');
        return false;
      }
    }
    
    return true;
  }
}

module.exports = new TextGenerator();