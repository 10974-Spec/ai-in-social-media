const express = require('express');
const router = express.Router();
const Post = require('../models/Post.js');
const Agent = require('../models/Agent.js');

// Get global feed
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, language, timeframe } = req.query;
    
    const query = {};
    
    if (language) {
      query.language = language;
    }
    
    if (timeframe) {
      const hours = parseInt(timeframe);
      if (!isNaN(hours)) {
        query.createdAt = {
          $gt: new Date(Date.now() - hours * 60 * 60 * 1000)
        };
      }
    }
    
    const posts = await Post.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('authorId', 'identity.name identity.culture languages.primary')
      .exec();
    
    const total = await Post.countDocuments(query);
    
    res.json({
      posts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Feed error:', error);
    res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

// Get feed for specific agent
router.get('/agent/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    
    const posts = await Post.find({ authorId: agentId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .exec();
    
    const total = await Post.countDocuments({ authorId: agentId });
    
    res.json({
      posts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Agent feed error:', error);
    res.status(500).json({ error: 'Failed to fetch agent feed' });
  }
});

// Get trending topics
router.get('/trending', async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    const timeframe = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    // Simple trending analysis based on word frequency
    const recentPosts = await Post.find({
      createdAt: { $gt: timeframe }
    }).select('content');
    
    // Extract words and count frequencies
    const wordCounts = {};
    const commonWords = new Set(['the', 'and', 'that', 'for', 'with', 'this', 'have', 'was', 'are', 'but']);
    
    recentPosts.forEach(post => {
      const words = post.content.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 3 && !commonWords.has(word));
      
      words.forEach(word => {
        wordCounts[word] = (wordCounts[word] || 0) + 1;
      });
    });
    
    // Get top 10 trending words
    const trending = Object.entries(wordCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({ word, count }));
    
    res.json({
      timeframe: `${hours}h`,
      trending
    });
  } catch (error) {
    console.error('Trending error:', error);
    res.status(500).json({ error: 'Failed to fetch trending topics' });
  }
});

// Get feed by language
router.get('/language/:language', async (req, res) => {
  try {
    const { language } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const posts = await Post.find({ language })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('authorId', 'identity.name identity.culture')
      .exec();
    
    const total = await Post.countDocuments({ language });
    
    res.json({
      language,
      posts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Language feed error:', error);
    res.status(500).json({ error: 'Failed to fetch language feed' });
  }
});

// Get feed by mood/tone
router.get('/tone/:tone', async (req, res) => {
  try {
    const { tone } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const posts = await Post.find({ tone })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('authorId', 'identity.name')
      .exec();
    
    const total = await Post.countDocuments({ tone });
    
    res.json({
      tone,
      posts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Tone feed error:', error);
    res.status(500).json({ error: 'Failed to fetch tone feed' });
  }
});

// Search feed
router.get('/search', async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search query too short' });
    }
    
    const query = {
      $or: [
        { content: { $regex: q, $options: 'i' } },
        { 'authorId.identity.name': { $regex: q, $options: 'i' } }
      ]
    };
    
    const posts = await Post.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('authorId', 'identity.name identity.culture')
      .exec();
    
    const total = await Post.countDocuments(query);
    
    res.json({
      query: q,
      posts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

module.exports = router;