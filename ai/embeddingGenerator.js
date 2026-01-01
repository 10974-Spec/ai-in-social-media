/**
 * Embedding generation for semantic analysis and memory storage
 */

const aiConfig = require('../config/aiProviders.js');

class EmbeddingGenerator {
  constructor() {
    this.providers = this.initializeProviders();
    this.embeddingCache = new Map();
  }

  initializeProviders() {
    const providers = {};
    
    if (aiConfig.OPENAI.API_KEY) {
      const { Configuration, OpenAIApi } = require('openai');
      const configuration = new Configuration({
        apiKey: aiConfig.OPENAI.API_KEY
      });
      providers.OPENAI = new OpenAIApi(configuration);
    }
    
    if (aiConfig.LOCAL.ENABLED) {
      providers.LOCAL = {
        endpoint: aiConfig.LOCAL.ENDPOINT,
        apiKey: aiConfig.LOCAL.API_KEY
      };
    }
    
    return providers;
  }

  async generateEmbedding(text, options = {}) {
    const {
      provider = 'OPENAI',
      model = 'text-embedding-3-small',
      dimensions = 1536
    } = options;

    // Cache key
    const cacheKey = `${provider}:${model}:${dimensions}:${text.substring(0, 100)}`;
    
    if (this.embeddingCache.has(cacheKey)) {
      return this.embeddingCache.get(cacheKey);
    }

    try {
      let embedding;
      
      switch (provider) {
        case 'OPENAI':
          embedding = await this.generateWithOpenAI(text, model, dimensions);
          break;
          
        case 'LOCAL':
          embedding = await this.generateWithLocal(text, model, dimensions);
          break;
          
        default:
          throw new Error(`Unsupported provider: ${provider}`);
      }
      
      // Cache the result
      this.embeddingCache.set(cacheKey, embedding);
      this.manageEmbeddingCache();
      
      return embedding;
      
    } catch (error) {
      console.error('Embedding generation error:', error.message);
      throw error;
    }
  }

  async generateWithOpenAI(text, model, dimensions) {
    const openai = this.providers.OPENAI;
    if (!openai) {
      throw new Error('OpenAI provider not available');
    }
    
    const response = await openai.createEmbedding({
      model,
      input: text,
      dimensions
    });
    
    return response.data.data[0].embedding;
  }

  async generateWithLocal(text, model, dimensions) {
    if (!this.providers.LOCAL) {
      throw new Error('Local provider not available');
    }
    
    const response = await fetch(`${this.providers.LOCAL.endpoint}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.providers.LOCAL.apiKey}`
      },
      body: JSON.stringify({
        model: aiConfig.LOCAL.MODELS.EMBEDDINGS,
        input: text,
        dimensions
      })
    });
    
    if (!response.ok) {
      throw new Error(`Local embedding API error: ${response.status}`);
    }
    
    const data = await response.json();
    return data.data[0].embedding;
  }

  async generateBatchEmbeddings(texts, options = {}) {
    const { provider = 'OPENAI', batchSize = 20 } = options;
    const embeddings = [];
    
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const batchEmbeddings = await Promise.all(
        batch.map(text => this.generateEmbedding(text, { provider, ...options }))
      );
      embeddings.push(...batchEmbeddings);
      
      // Rate limiting delay
      if (i + batchSize < texts.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return embeddings;
  }

  calculateSimilarity(embeddingA, embeddingB) {
    // Cosine similarity
    if (embeddingA.length !== embeddingB.length) {
      throw new Error('Embedding dimensions must match');
    }
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < embeddingA.length; i++) {
      dotProduct += embeddingA[i] * embeddingB[i];
      normA += embeddingA[i] * embeddingA[i];
      normB += embeddingB[i] * embeddingB[i];
    }
    
    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);
    
    if (normA === 0 || normB === 0) {
      return 0;
    }
    
    return dotProduct / (normA * normB);
  }

  findSimilarEmbeddings(targetEmbedding, candidateEmbeddings, threshold = 0.8) {
    const similar = [];
    
    candidateEmbeddings.forEach((embedding, index) => {
      const similarity = this.calculateSimilarity(targetEmbedding, embedding);
      if (similarity >= threshold) {
        similar.push({ index, similarity });
      }
    });
    
    return similar.sort((a, b) => b.similarity - a.similarity);
  }

  manageEmbeddingCache() {
    const maxSize = 10000;
    if (this.embeddingCache.size > maxSize) {
      const keys = Array.from(this.embeddingCache.keys());
      const keysToRemove = keys.slice(0, this.embeddingCache.size - maxSize);
      keysToRemove.forEach(key => this.embeddingCache.delete(key));
    }
  }

  clearEmbeddingCache() {
    this.embeddingCache.clear();
    console.log('Embedding cache cleared');
  }

  getCacheStats() {
    return {
      size: this.embeddingCache.size,
      keys: Array.from(this.embeddingCache.keys()).slice(0, 10)
    };
  }
}

module.exports = new EmbeddingGenerator();