const express = require('express');
const router = express.Router();
const Agent = require('../models/Agent.js');
const AgentState = require('../models/AgentState.js');
const Post = require('../models/Post.js');
const Relationship = require('../models/Relationship.js');
const Memory = require('../models/Memory.js');

// Get all agents (with pagination)
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50, culture, language, minAge, maxAge } = req.query;
    
    const query = {};
    
    if (culture) {
      query['identity.culture'] = culture;
    }
    
    if (language) {
      query['languages.primary'] = language;
    }
    
    if (minAge || maxAge) {
      query['identity.age'] = {};
      if (minAge) query['identity.age'].$gte = parseInt(minAge);
      if (maxAge) query['identity.age'].$lte = parseInt(maxAge);
    }
    
    const agents = await Agent.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .select('-__v')
      .exec();
    
    const total = await Agent.countDocuments(query);
    
    res.json({
      agents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get agents error:', error);
    res.status(500).json({ error: 'Failed to fetch agents' });
  }
});

// Get single agent by ID
router.get('/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    
    const agent = await Agent.findOne({ id: agentId }).select('-__v').exec();
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }
    
    const [state, postCount, memoryCount] = await Promise.all([
      AgentState.findOne({ agentId }).select('-__v').exec(),
      Post.countDocuments({ authorId: agentId }),
      Memory.countDocuments({ agentId })
    ]);
    
    res.json({
      agent,
      state: state || {},
      stats: {
        posts: postCount,
        memories: memoryCount,
        created: agent.createdAt
      }
    });
  } catch (error) {
    console.error('Get agent error:', error);
    res.status(500).json({ error: 'Failed to fetch agent' });
  }
});

// Get agent's relationships
router.get('/:agentId/relationships', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { type } = req.query;
    
    const query = {
      $or: [{ agentA: agentId }, { agentB: agentId }]
    };
    
    if (type === 'positive') {
      query.affection = { $gt: 0.3 };
      query.resentment = { $lt: 0.4 };
    } else if (type === 'negative') {
      query.resentment = { $gt: 0.6 };
    } else if (type === 'close') {
      query.affection = { $gt: 0.7 };
      query.trust = { $gt: 0.8 };
    }
    
    const relationships = await Relationship.find(query).exec();
    
    // Get agent details for each relationship
    const detailedRelationships = await Promise.all(
      relationships.map(async (rel) => {
        const otherAgentId = rel.agentA === agentId ? rel.agentB : rel.agentA;
        const otherAgent = await Agent.findOne({ id: otherAgentId })
          .select('identity.name identity.culture identity.age')
          .exec();
        
        return {
          relationship: rel,
          otherAgent
        };
      })
    );
    
    res.json({
      agentId,
      relationships: detailedRelationships,
      count: relationships.length
    });
  } catch (error) {
    console.error('Get relationships error:', error);
    res.status(500).json({ error: 'Failed to fetch relationships' });
  }
});

// Get agent's memories
router.get('/:agentId/memories', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { type, emotionalImpact, limit = 20 } = req.query;
    
    const query = { agentId };
    
    if (type) {
      query.type = type;
    }
    
    if (emotionalImpact) {
      query.emotionalImpact = emotionalImpact;
    }
    
    const memories = await Memory.find(query)
      .sort({ importance: -1, createdAt: -1 })
      .limit(parseInt(limit))
      .exec();
    
    res.json({
      agentId,
      memories,
      count: memories.length
    });
  } catch (error) {
    console.error('Get memories error:', error);
    res.status(500).json({ error: 'Failed to fetch memories' });
  }
});

// Get agent's activity statistics
router.get('/:agentId/stats', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { days = 30 } = req.query;
    
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const [postStats, memoryStats, state] = await Promise.all([
      // Post frequency
      Post.aggregate([
        {
          $match: {
            authorId: agentId,
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
              day: { $dayOfMonth: '$createdAt' }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1 } }
      ]),
      
      // Memory distribution
      Memory.aggregate([
        {
          $match: { agentId }
        },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            avgImportance: { $avg: '$importance' }
          }
        }
      ]),
      
      // Current state
      AgentState.findOne({ agentId }).exec()
    ]);
    
    res.json({
      agentId,
      period: `${days} days`,
      postActivity: postStats,
      memoryDistribution: memoryStats,
      currentState: state || {}
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Get agent's social network
router.get('/:agentId/network', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { depth = 2 } = req.query;
    
    const network = await this.buildSocialNetwork(agentId, parseInt(depth));
    
    res.json({
      agentId,
      depth,
      network
    });
  } catch (error) {
    console.error('Get network error:', error);
    res.status(500).json({ error: 'Failed to fetch social network' });
  }
});

// Helper method to build social network
async function buildSocialNetwork(agentId, depth) {
  const visited = new Set([agentId]);
  const network = { nodes: [], links: [] };
  
  await addConnections(agentId, depth);
  
  async function addConnections(currentId, remainingDepth) {
    if (remainingDepth < 0) return;
    
    // Get relationships for current agent
    const relationships = await Relationship.find({
      $or: [{ agentA: currentId }, { agentB: currentId }]
    }).exec();
    
    // Add current agent to nodes if not already present
    if (!network.nodes.some(n => n.id === currentId)) {
      const agent = await Agent.findOne({ id: currentId })
        .select('identity.name identity.culture')
        .exec();
      
      network.nodes.push({
        id: currentId,
        name: agent?.identity.name || 'Unknown',
        culture: agent?.identity.culture || 'Unknown',
        depth: depth - remainingDepth
      });
    }
    
    // Process each relationship
    for (const rel of relationships) {
      const otherId = rel.agentA === currentId ? rel.agentB : rel.agentA;
      
      // Add link
      network.links.push({
        source: currentId,
        target: otherId,
        affection: rel.affection,
        trust: rel.trust,
        type: rel.affection > 0.7 ? 'close' : rel.affection > 0.3 ? 'positive' : 'neutral'
      });
      
      // Recursively add connections if not visited and depth allows
      if (!visited.has(otherId) && remainingDepth > 0) {
        visited.add(otherId);
        await addConnections(otherId, remainingDepth - 1);
      }
    }
  }
  
  return network;
}

// Get similar agents
router.get('/:agentId/similar', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { limit = 10 } = req.query;
    
    const agent = await Agent.findOne({ id: agentId }).exec();
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }
    
    // Find agents with similar characteristics
    const similarAgents = await Agent.find({
      id: { $ne: agentId },
      $or: [
        { 'identity.culture': agent.identity.culture },
        { 'identity.age': { $gte: agent.identity.age - 5, $lte: agent.identity.age + 5 } },
        { 'languages.primary': agent.languages.primary }
      ]
    })
    .limit(parseInt(limit))
    .select('identity.name identity.age identity.culture languages.primary')
    .exec();
    
    res.json({
      agentId,
      similarAgents,
      count: similarAgents.length
    });
  } catch (error) {
    console.error('Get similar agents error:', error);
    res.status(500).json({ error: 'Failed to find similar agents' });
  }
});

module.exports = router;