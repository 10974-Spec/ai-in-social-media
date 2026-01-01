module.exports = {
  MONGO_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/social_sim',
  
  // Connection settings
  CONNECTION_OPTIONS: {
    maxPoolSize: 50,
    minPoolSize: 10,
    socketTimeoutMS: 30000,
    serverSelectionTimeoutMS: 5000
  },
  
  // Collections
  COLLECTIONS: {
    AGENTS: 'agents',
    AGENT_STATES: 'agent_states',
    POSTS: 'posts',
    RELATIONSHIPS: 'relationships',
    MEMORIES: 'memories',
    GROUPS: 'groups'
  }
};