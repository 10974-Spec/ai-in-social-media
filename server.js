const express = require('express');
const mongoose = require('mongoose');
const config = require('./config/db.js');
const worldRules = require('./config/worldRules.js');
const scheduler = require('./scheduler/cron.js');

class SimulationServer {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3000;
    this.worldActive = false;
    this.agentCount = 0;
    this.maxAgents = worldRules.MAX_AGENTS_PER_WORLD;
  }

  async initialize() {
    // Database connection
    await mongoose.connect(config.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    // Middleware
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Routes
    const feedRoutes = require('./routes/feed.routes.js');
    const agentRoutes = require('./routes/agent.routes.js');
    const groupRoutes = require('./routes/group.routes.js');
    
    this.app.use('/api/feed', feedRoutes);
    this.app.use('/api/agents', agentRoutes);
    this.app.use('/api/groups', groupRoutes);

    // Initialize world
    await this.initializeWorld();

    // Start scheduler
    scheduler.initializeAgentLoops();

    this.app.listen(this.port, () => {
      console.log(`World Engine running on port ${this.port}`);
      console.log(`Agents active: ${this.agentCount}/${this.maxAgents}`);
    });
  }

  async initializeWorld() {
    // Check for existing agents
    const Agent = require('./models/Agent.js');
    this.agentCount = await Agent.countDocuments();
    
    // Generate initial agents if needed
    if (this.agentCount < worldRules.MIN_INITIAL_AGENTS) {
      await this.generateInitialAgents();
    }
    
    this.worldActive = true;
  }

  async generateInitialAgents() {
    const generator = require('./meta-agent/generator.js');
    const agentsNeeded = worldRules.MIN_INITIAL_AGENTS - this.agentCount;
    
    for (let i = 0; i < agentsNeeded; i++) {
      const agent = await generator.generateAgent();
      await agent.save();
      this.agentCount++;
    }
  }
}

module.exports = SimulationServer;