const cron = require('node-cron');
const agentLoop = require('../agents/agentLoop.js');
const relationshipEngine = require('../agents/relationshipEngine.js');
const memoryEngine = require('../agents/memoryEngine.js');
const worldRules = require('../config/worldRules.js');

class SimulationScheduler {
  constructor() {
    this.tasks = new Map();
    this.isRunning = false;
  }

  initializeAgentLoops() {
    console.log('Initializing simulation scheduler...');
    
    // Main agent activity cycle
    this.scheduleTask('agent_cycle', `*/${worldRules.CYCLE_INTERVAL_MINUTES} * * * *`, async () => {
      await agentLoop.runCycle();
    });
    
    // Daily reset at midnight
    this.scheduleTask('daily_reset', '0 0 * * *', async () => {
      await agentLoop.resetDailyCounts();
      console.log('Daily counts reset');
    });
    
    // Relationship updates every 6 hours
    this.scheduleTask('relationship_update', '0 */6 * * *', async () => {
      const count = await relationshipEngine.updateRelationshipsOverTime();
      console.log(`Updated ${count} relationships`);
    });
    
    // Memory consolidation every 12 hours
    this.scheduleTask('memory_consolidation', '0 */12 * * *', async () => {
      const agents = await require('../models/Agent.js').find({});
      
      for (const agent of agents) {
        await memoryEngine.consolidateMemories(agent.id);
        await memoryEngine.forgetMemories(agent.id);
      }
      
      console.log(`Consolidated memories for ${agents.length} agents`);
    });
    
    // World state backup daily at 3 AM
    this.scheduleTask('world_backup', '0 3 * * *', async () => {
      await this.backupWorldState();
    });
    
    this.isRunning = true;
    console.log('Scheduler initialized with', this.tasks.size, 'tasks');
  }

  scheduleTask(name, cronExpression, taskFunction) {
    const task = cron.schedule(cronExpression, async () => {
      try {
        console.log(`Starting task: ${name}`);
        await taskFunction();
        console.log(`Completed task: ${name}`);
      } catch (error) {
        console.error(`Error in task ${name}:`, error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC'
    });
    
    this.tasks.set(name, task);
    return task;
  }

  async backupWorldState() {
    const models = {
      Agent: require('../models/Agent.js'),
      AgentState: require('../models/AgentState.js'),
      Post: require('../models/Post.js'),
      Relationship: require('../models/Relationship.js'),
      Memory: require('../models/Memory.js')
    };
    
    const backup = {
      timestamp: new Date(),
      counts: {}
    };
    
    for (const [modelName, Model] of Object.entries(models)) {
      backup.counts[modelName] = await Model.countDocuments();
    }
    
    // In a real implementation, this would save to a backup database or file
    console.log('World backup:', backup);
    
    return backup;
  }

  stopTask(name) {
    const task = this.tasks.get(name);
    if (task) {
      task.stop();
      this.tasks.delete(name);
      console.log(`Stopped task: ${name}`);
    }
  }

  stopAllTasks() {
    for (const [name, task] of this.tasks) {
      task.stop();
    }
    this.tasks.clear();
    this.isRunning = false;
    console.log('All scheduler tasks stopped');
  }

  getTaskStatus() {
    const status = {};
    
    for (const [name, task] of this.tasks) {
      status[name] = {
        running: task.task ? true : false,
        nextRun: task.nextDate ? task.nextDate().toISOString() : null
      };
    }
    
    return status;
  }

  adjustScheduleBasedOnLoad() {
    // Dynamic scheduling based on system load
    // This is a placeholder for more sophisticated load balancing
    
    const currentHour = new Date().getUTCHours();
    
    // Reduce activity during low-activity hours (1-5 AM UTC)
    if (currentHour >= 1 && currentHour <= 5) {
      this.adjustAgentCycleFrequency(30); // Every 30 minutes
    } else {
      this.adjustAgentCycleFrequency(worldRules.CYCLE_INTERVAL_MINUTES);
    }
  }

  adjustAgentCycleFrequency(minutes) {
    const currentTask = this.tasks.get('agent_cycle');
    if (currentTask) {
      currentTask.stop();
      this.tasks.delete('agent_cycle');
      
      this.scheduleTask('agent_cycle', `*/${minutes} * * * *`, async () => {
        await agentLoop.runCycle();
      });
      
      console.log(`Adjusted agent cycle to ${minutes} minutes`);
    }
  }
}

module.exports = new SimulationScheduler();