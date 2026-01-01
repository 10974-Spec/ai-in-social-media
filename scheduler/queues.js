const Queue = require('bull');
const redis = require('redis');

class TaskQueue {
  constructor() {
    this.queues = new Map();
    this.redisClient = null;
    this.initializeQueues();
  }

  initializeQueues() {
    // Main processing queue
    this.createQueue('agent_actions', {
      limiter: {
        max: 100,
        duration: 60000 // 100 jobs per minute
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000
        },
        removeOnComplete: 100,
        removeOnFail: 1000
      }
    });
    
    // Priority queue for time-sensitive actions
    this.createQueue('priority_actions', {
      limiter: {
        max: 50,
        duration: 60000
      },
      defaultJobOptions: {
        priority: 1,
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 500
        }
      }
    });
    
    // Background processing queue
    this.createQueue('background_tasks', {
      limiter: {
        max: 10,
        duration: 60000
      },
      defaultJobOptions: {
        priority: 3,
        attempts: 2,
        timeout: 300000 // 5 minutes
      }
    });
  }

  createQueue(name, options = {}) {
    const queue = new Queue(name, {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379
      },
      ...options
    });
    
    // Set up event listeners
    queue.on('completed', (job) => {
      console.log(`Job ${job.id} completed in queue ${name}`);
    });
    
    queue.on('failed', (job, err) => {
      console.error(`Job ${job.id} failed in queue ${name}:`, err);
    });
    
    queue.on('stalled', (job) => {
      console.warn(`Job ${job.id} stalled in queue ${name}`);
    });
    
    this.queues.set(name, queue);
    return queue;
  }

  async addJob(queueName, jobData, options = {}) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }
    
    const job = await queue.add(jobData, options);
    return job.id;
  }

  async processQueue(queueName, processor) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }
    
    queue.process(async (job) => {
      try {
        return await processor(job.data);
      } catch (error) {
        console.error(`Error processing job in ${queueName}:`, error);
        throw error;
      }
    });
  }

  async getQueueStats(queueName) {
    const queue = this.queues.get(queueName);
    if (!queue) return null;
    
    const [
      waiting,
      active,
      completed,
      failed,
      delayed
    ] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount()
    ]);
    
    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed
    };
  }

  async getAllStats() {
    const stats = {};
    
    for (const [name, queue] of this.queues) {
      stats[name] = await this.getQueueStats(name);
    }
    
    return stats;
  }

  async cleanupOldJobs(queueName, maxAgeHours = 24) {
    const queue = this.queues.get(queueName);
    if (!queue) return;
    
    const maxAge = maxAgeHours * 60 * 60 * 1000;
    const cutoff = Date.now() - maxAge;
    
    // Clean completed jobs
    await queue.clean(cutoff, 'completed');
    
    // Clean failed jobs
    await queue.clean(cutoff, 'failed');
    
    console.log(`Cleaned old jobs from ${queueName}`);
  }

  async pauseQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.pause();
      console.log(`Queue ${queueName} paused`);
    }
  }

  async resumeQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.resume();
      console.log(`Queue ${queueName} resumed`);
    }
  }

  async closeAll() {
    for (const [name, queue] of this.queues) {
      await queue.close();
    }
    this.queues.clear();
    console.log('All queues closed');
  }
}

// Initialize queues for different agent actions
const agentQueues = new TaskQueue();

// Set up queue processors
agentQueues.processQueue('agent_actions', async (jobData) => {
  const { action, agentId, context } = jobData;
  
  switch (action) {
    case 'create_post':
      const agentLoop = require('../agents/agentLoop.js');
      // Process post creation
      break;
      
    case 'process_interaction':
      const relationshipEngine = require('../agents/relationshipEngine.js');
      await relationshipEngine.processInteraction(
        jobData.agentAId,
        jobData.agentBId,
        jobData.interaction
      );
      break;
      
    default:
      console.log(`Processing ${action} for agent ${agentId}`);
  }
  
  return { success: true, processedAt: new Date() };
});

agentQueues.processQueue('background_tasks', async (jobData) => {
  const { task } = jobData;
  
  switch (task) {
    case 'update_relationships':
      const relationshipEngine = require('../agents/relationshipEngine.js');
      await relationshipEngine.updateRelationshipsOverTime();
      break;
      
    case 'cleanup_old_data':
      // Clean up old posts, memories, etc.
      break;
      
    case 'generate_statistics':
      // Generate world statistics
      break;
  }
  
  return { completed: true };
});

module.exports = agentQueues;