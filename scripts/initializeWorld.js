#!/usr/bin/env node

const mongoose = require('mongoose');
const config = require('../config/db.js');
const Agent = require('../models/Agent.js');
const AgentGenerator = require('../meta-agent/generator.js');
const worldRules = require('../config/worldRules.js');

async function initializeWorld() {
  console.log('Initializing Social Simulation World...');
  
  try {
    // Connect to database
    await mongoose.connect(config.MONGO_URI);
    console.log('Connected to database');
    
    // Check existing agents
    const existingCount = await Agent.countDocuments();
    console.log(`Found ${existingCount} existing agents`);
    
    // Generate initial agents if needed
    if (existingCount < worldRules.MIN_INITIAL_AGENTS) {
      const needed = worldRules.MIN_INITIAL_AGENTS - existingCount;
      console.log(`Generating ${needed} new agents...`);
      
      for (let i = 0; i < needed; i++) {
        try {
          const agent = await AgentGenerator.generateAgent();
          await agent.save();
          
          // Create initial state for agent
          const AgentState = require('../models/AgentState.js');
          const state = new AgentState({
            agentId: agent.id,
            current_mood: 'neutral'
          });
          await state.save();
          
          console.log(`Created agent: ${agent.identity.name} (${agent.identity.culture})`);
          
          // Small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (error) {
          console.error(`Error creating agent ${i + 1}:`, error.message);
        }
      }
      
      console.log('Agent generation complete');
    }
    
    // Initialize some relationships
    await initializeRelationships();
    
    // Create some initial groups
    await initializeGroups();
    
    console.log('World initialization complete!');
    console.log('Run "npm start" to begin the simulation.');
    
  } catch (error) {
    console.error('World initialization failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

async function initializeRelationships() {
  const Relationship = require('../models/Relationship.js');
  const Agent = require('../models/Agent.js');
  const RelationshipEngine = require('../agents/relationshipEngine.js');
  
  console.log('Initializing relationships...');
  
  const agents = await Agent.find({}).limit(20);
  
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < Math.min(agents.length, i + 5); j++) {
      // Random chance of having a relationship
      if (Math.random() > 0.7) {
        try {
          await RelationshipEngine.initializeRelationship(agents[i].id, agents[j].id);
        } catch (error) {
          // Relationship may already exist
        }
      }
    }
  }
  
  console.log('Relationships initialized');
}

async function initializeGroups() {
  const Group = require('../models/Group.js');
  const Agent = require('../models/Agent.js');
  
  console.log('Creating initial groups...');
  
  const groups = [
    {
      name: 'Coffee Lovers',
      topic: 'All things coffee - brewing, tasting, cafe reviews',
      vibe: 'casual',
      rules: ['Be respectful', 'No spam', 'Share your coffee experiences']
    },
    {
      name: 'Book Club',
      topic: 'Reading recommendations and discussions',
      vibe: 'academic',
      rules: ['Spoiler warnings', 'Respect different opinions', 'Weekly discussions']
    },
    {
      name: 'Music Discovery',
      topic: 'Sharing new music finds and recommendations',
      vibe: 'casual',
      rules: ['Share links when possible', 'No piracy discussion', 'Genre diversity encouraged']
    }
  ];
  
  const agents = await Agent.find({}).limit(30);
  
  for (const groupData of groups) {
    const group = new Group(groupData);
    
    // Add random members
    const memberCount = 5 + Math.floor(Math.random() * 10);
    const shuffledAgents = [...agents].sort(() => Math.random() - 0.5);
    
    group.members = shuffledAgents.slice(0, memberCount).map(agent => ({
      agentId: agent.id,
      role: 'member'
    }));
    
    await group.save();
    console.log(`Created group: ${group.name} with ${group.members.length} members`);
  }
}

// Run initialization
if (require.main === module) {
  initializeWorld();
}

module.exports = { initializeWorld };