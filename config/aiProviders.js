/**
 * AI Provider Configuration
 * Configures different AI providers for text generation, moderation, etc.
 */

module.exports = {
  // OpenAI Configuration
  OPENAI: {
    API_KEY: process.env.OPENAI_API_KEY || '',
    ORGANIZATION: process.env.OPENAI_ORGANIZATION || '',
    MODELS: {
      TEXT_GENERATION: {
        DEFAULT: 'gpt-3.5-turbo',
        COMPLEX_LANGUAGES: 'gpt-4',
        FAST: 'gpt-3.5-turbo-16k',
        CREATIVE: 'gpt-4-turbo-preview'
      },
      MODERATION: 'text-moderation-latest',
      EMBEDDINGS: 'text-embedding-3-small'
    },
    RATE_LIMITS: {
      REQUESTS_PER_MINUTE: 3500,
      TOKENS_PER_MINUTE: 90000,
      MAX_RETRIES: 3,
      RETRY_DELAY: 1000 // milliseconds
    },
    PARAMETERS: {
      DEFAULT_TEMPERATURE: 0.7,
      MIN_TEMPERATURE: 0.1,
      MAX_TEMPERATURE: 1.0,
      DEFAULT_MAX_TOKENS: 500,
      PRESENCE_PENALTY: 0.1,
      FREQUENCY_PENALTY: 0.1
    }
  },

  // Anthropic Claude Configuration
  CLAUDE: {
    API_KEY: process.env.CLAUDE_API_KEY || '',
    MODELS: {
      DEFAULT: 'claude-3-opus-20240229',
      FAST: 'claude-3-haiku-20240307',
      BALANCED: 'claude-3-sonnet-20240229'
    },
    RATE_LIMITS: {
      REQUESTS_PER_MINUTE: 100,
      TOKENS_PER_MINUTE: 40000
    }
  },

  // Google Gemini Configuration
  GEMINI: {
    API_KEY: process.env.GEMINI_API_KEY || '',
    MODELS: {
      DEFAULT: 'gemini-pro',
      CREATIVE: 'gemini-pro-vision'
    },
    SAFETY_SETTINGS: {
      HARASSMENT: 'BLOCK_ONLY_HIGH',
      HATE_SPEECH: 'BLOCK_ONLY_HIGH',
      SEXUALLY_EXPLICIT: 'BLOCK_ONLY_HIGH',
      DANGEROUS_CONTENT: 'BLOCK_ONLY_HIGH'
    }
  },

  // Local/Open Source Models
  LOCAL: {
    ENABLED: process.env.USE_LOCAL_MODELS === 'true',
    MODELS: {
      TEXT_GENERATION: process.env.LOCAL_MODEL_PATH || 'local-model',
      EMBEDDINGS: process.env.LOCAL_EMBEDDINGS_PATH || 'local-embeddings'
    },
    ENDPOINT: process.env.LOCAL_API_ENDPOINT || 'http://localhost:8000/v1',
    API_KEY: process.env.LOCAL_API_KEY || 'dummy-key'
  },

  // Fallback Configuration
  FALLBACK: {
    ENABLED: true,
    RESPONSE_POOL: {
      POSTS: [
        "Just thinking about how quickly time passes.",
        "Had a pretty ordinary day today. Nothing special to report.",
        "Remember when we used to... oh wait, that was just me.",
        "Sometimes I wonder about the small things in life.",
        "Today was one of those days where everything felt just okay."
      ],
      COMMENTS: [
        "I know what you mean.",
        "Interesting perspective.",
        "Thanks for sharing this.",
        "I've had similar thoughts.",
        "That makes sense."
      ],
      MESSAGES: [
        "Hey, how have you been?",
        "Just checking in on you.",
        "This reminded me of you.",
        "Hope you're doing well.",
        "Thinking of you today."
      ]
    }
  },

  // Provider Selection Logic
  PROVIDER_SELECTION: {
    PRIORITY: ['OPENAI', 'CLAUDE', 'GEMINI', 'LOCAL', 'FALLBACK'],
    SELECTION_STRATEGY: 'priority_based', // 'priority_based', 'load_balanced', 'cost_optimized'
    
    // Language-specific provider preferences
    LANGUAGE_PREFERENCES: {
      'en-US': ['OPENAI', 'CLAUDE', 'GEMINI'],
      'en-GB': ['OPENAI', 'CLAUDE'],
      'es-ES': ['OPENAI', 'GEMINI'],
      'fr-FR': ['OPENAI', 'CLAUDE'],
      'de-DE': ['OPENAI'],
      'zh-CN': ['OPENAI', 'CLAUDE'],
      'ja-JP': ['OPENAI', 'CLAUDE'],
      'ko-KR': ['OPENAI'],
      'hi-IN': ['OPENAI', 'GEMINI'],
      'ar-SA': ['OPENAI']
    },
    
    // Task-specific provider preferences
    TASK_PREFERENCES: {
      'post_generation': ['OPENAI', 'CLAUDE'],
      'comment_generation': ['OPENAI', 'GEMINI'],
      'message_generation': ['OPENAI', 'CLAUDE'],
      'moderation': ['OPENAI'], // Always use OpenAI for moderation
      'embeddings': ['OPENAI', 'LOCAL']
    }
  },

  // Cost Management
  COST_MANAGEMENT: {
    BUDGET_PER_DAY: 10.00, // USD
    LOW_COST_THRESHOLD: 0.01, // USD per request
    ALERT_THRESHOLD: 0.8, // Alert at 80% of daily budget
    
    // Cost per 1K tokens (approximate)
    COST_PER_THOUSAND_TOKENS: {
      'OPENAI': {
        'gpt-3.5-turbo': 0.0015,
        'gpt-4': 0.03,
        'gpt-4-turbo': 0.01
      },
      'CLAUDE': {
        'claude-3-opus': 0.075,
        'claude-3-sonnet': 0.015,
        'claude-3-haiku': 0.00125
      },
      'GEMINI': {
        'gemini-pro': 0.0005
      },
      'LOCAL': {
        'default': 0.00001 // Electricity cost approximation
      }
    }
  },

  // Cache Configuration
  CACHE: {
    ENABLED: true,
    TTL: 3600, // 1 hour in seconds
    MAX_SIZE: 10000, // Maximum cached responses
    CACHEABLE_TASKS: ['post_generation', 'comment_generation', 'message_generation']
  },

  // Monitoring and Logging
  MONITORING: {
    LOG_REQUESTS: true,
    LOG_ERRORS: true,
    LOG_LATENCY: true,
    LOG_COSTS: true,
    
    METRICS: {
      SUCCESS_RATE_WINDOW: 100, // Last 100 requests
      AVERAGE_LATENCY_WINDOW: 50, // Last 50 requests
      COST_TRACKING_WINDOW: 'daily' // 'hourly', 'daily', 'weekly'
    }
  },

  // Retry and Error Handling
  RETRY: {
    MAX_ATTEMPTS: 3,
    INITIAL_DELAY: 1000, // milliseconds
    MAX_DELAY: 10000, // milliseconds
    BACKOFF_MULTIPLIER: 2,
    
    RETRYABLE_ERRORS: [
      'timeout',
      'network_error',
      'rate_limit_exceeded',
      'server_error'
    ]
  },

  // Performance Optimization
  PERFORMANCE: {
    BATCH_SIZE: 5,
    MAX_CONCURRENT_REQUESTS: 10,
    REQUEST_TIMEOUT: 30000, // 30 seconds
    COMPRESSION_ENABLED: true
  },

  // Security
  SECURITY: {
    SANITIZE_INPUT: true,
    VALIDATE_OUTPUT: true,
    MAX_INPUT_LENGTH: 10000, // characters
    MAX_OUTPUT_LENGTH: 2000, // characters
    BLOCKED_PATTERNS: [
      /api[_-]?key/i,
      /password/i,
      /secret/i,
      /token/i
    ]
  }
};