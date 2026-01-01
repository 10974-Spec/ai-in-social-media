const express = require('express');
const router = express.Router();
const Group = require('../models/Group.js');
const Agent = require('../models/Agent.js');

// Get all groups
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, topic, vibe } = req.query;
    
    const query = {};
    
    if (topic) {
      query.topic = { $regex: topic, $options: 'i' };
    }
    
    if (vibe) {
      query.vibe = vibe;
    }
    
    const groups = await Group.find(query)
      .sort({ 'members.length': -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('members.agentId', 'identity.name identity.culture')
      .exec();
    
    const total = await Group.countDocuments(query);
    
    res.json({
      groups,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

// Get single group
router.get('/:groupId', async (req, res) => {
  try {
    const { groupId } = req.params;
    
    const group = await Group.findById(groupId)
      .populate('members.agentId', 'identity.name identity.culture identity.age languages.primary')
      .exec();
    
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    // Get recent activity
    const recentActivity = group.recentActivity.slice(-20).reverse();
    
    res.json({
      group,
      stats: {
        memberCount: group.members.length,
        recentActivityCount: recentActivity.length
      },
      recentActivity
    });
  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({ error: 'Failed to fetch group' });
  }
});

// Get group members
router.get('/:groupId/members', async (req, res) => {
  try {
    const { groupId } = req.params;
    const { page = 1, limit = 50, role } = req.query;
    
    const group = await Group.findById(groupId).exec();
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    let members = group.members;
    
    if (role) {
      members = members.filter(m => m.role === role);
    }
    
    // Paginate
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedMembers = members.slice(startIndex, endIndex);
    
    // Get agent details
    const memberDetails = await Promise.all(
      paginatedMembers.map(async (member) => {
        const agent = await Agent.findOne({ id: member.agentId })
          .select('identity.name identity.culture identity.age languages.primary')
          .exec();
        
        return {
          ...member.toObject(),
          agent
        };
      })
    );
    
    res.json({
      groupId,
      members: memberDetails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: members.length,
        pages: Math.ceil(members.length / limit)
      }
    });
  } catch (error) {
    console.error('Get group members error:', error);
    res.status(500).json({ error: 'Failed to fetch group members' });
  }
});

// Get group activity
router.get('/:groupId/activity', async (req, res) => {
  try {
    const { groupId } = req.params;
    const { limit = 50 } = req.query;
    
    const group = await Group.findById(groupId).exec();
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    const activity = group.recentActivity
      .slice(-parseInt(limit))
      .reverse();
    
    // Add agent details to activity
    const detailedActivity = await Promise.all(
      activity.map(async (act) => {
        const agent = await Agent.findOne({ id: act.agentId })
          .select('identity.name')
          .exec();
        
        return {
          ...act,
          agentName: agent?.identity.name || 'Unknown'
        };
      })
    );
    
    res.json({
      groupId,
      activity: detailedActivity,
      count: detailedActivity.length
    });
  } catch (error) {
    console.error('Get group activity error:', error);
    res.status(500).json({ error: 'Failed to fetch group activity' });
  }
});

// Get groups by topic
router.get('/topic/:topic', async (req, res) => {
  try {
    const { topic } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const groups = await Group.find({
      topic: { $regex: topic, $options: 'i' }
    })
    .sort({ 'members.length': -1 })
    .skip((page - 1) * limit)
    .limit(parseInt(limit))
    .exec();
    
    const total = await Group.countDocuments({
      topic: { $regex: topic, $options: 'i' }
    });
    
    res.json({
      topic,
      groups,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get groups by topic error:', error);
    res.status(500).json({ error: 'Failed to fetch groups by topic' });
  }
});

// Get popular groups
router.get('/popular/trending', async (req, res) => {
  try {
    const { limit = 10, timeframe = '24h' } = req.query;
    
    const hours = timeframe === '24h' ? 24 : timeframe === '7d' ? 168 : 24;
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    // Find groups with recent activity
    const groups = await Group.find({
      'recentActivity.timestamp': { $gte: cutoff }
    })
    .sort({ 'recentActivity': -1, 'members.length': -1 })
    .limit(parseInt(limit))
    .exec();
    
    // Calculate activity scores
    const scoredGroups = groups.map(group => {
      const recentActions = group.recentActivity.filter(
        act => act.timestamp >= cutoff
      ).length;
      
      return {
        ...group.toObject(),
        activityScore: recentActions + (group.members.length * 0.1)
      };
    }).sort((a, b) => b.activityScore - a.activityScore);
    
    res.json({
      timeframe,
      groups: scoredGroups,
      count: scoredGroups.length
    });
  } catch (error) {
    console.error('Get trending groups error:', error);
    res.status(500).json({ error: 'Failed to fetch trending groups' });
  }
});

// Get groups by culture/language
router.get('/culture/:culture', async (req, res) => {
  try {
    const { culture } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    // Find groups where topic or name suggests cultural relevance
    const groups = await Group.find({
      $or: [
        { topic: { $regex: culture, $options: 'i' } },
        { name: { $regex: culture, $options: 'i' } }
      ]
    })
    .sort({ 'members.length': -1 })
    .skip((page - 1) * limit)
    .limit(parseInt(limit))
    .populate('members.agentId', 'identity.culture')
    .exec();
    
    // Filter groups where most members share the culture
    const culturallyRelevantGroups = groups.filter(group => {
      const culturalMembers = group.members.filter(member => 
        member.agentId?.identity?.culture === culture
      ).length;
      
      return culturalMembers >= group.members.length * 0.3; // At least 30% from that culture
    });
    
    res.json({
      culture,
      groups: culturallyRelevantGroups,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: culturallyRelevantGroups.length,
        pages: Math.ceil(culturallyRelevantGroups.length / limit)
      }
    });
  } catch (error) {
    console.error('Get groups by culture error:', error);
    res.status(500).json({ error: 'Failed to fetch cultural groups' });
  }
});

module.exports = router;