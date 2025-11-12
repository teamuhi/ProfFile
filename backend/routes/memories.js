const express = require('express');
const router = express.Router();
const userMemoryService = require('../services/userMemoryService');
const { verifyFirebaseToken } = require('../middleware/auth');

/**
 * GET /api/memories
 * Get all memories for the authenticated user
 */
router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    console.log(`📚 Getting memories for user: ${userId}`);

    const memories = await userMemoryService.getUserMemories(userId);

    res.json({
      success: true,
      data: memories,
      count: memories.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/memories:', error);
    res.status(500).json({
      error: 'Failed to get memories',
      details: error.message
    });
  }
});

/**
 * GET /api/memories/category/:category
 * Get memories by category for the authenticated user
 */
router.get('/category/:category', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const category = req.params.category;
    console.log(`📚 Getting ${category} memories for user: ${userId}`);

    const memories = await userMemoryService.getMemoriesByCategory(userId, category);

    res.json({
      success: true,
      data: memories,
      count: memories.length,
      category
    });
  } catch (error) {
    console.error('❌ Error in GET /api/memories/category/:category:', error);
    res.status(500).json({
      error: 'Failed to get memories by category',
      details: error.message
    });
  }
});

/**
 * DELETE /api/memories/:memoryId
 * Delete a specific memory
 */
router.delete('/:memoryId', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const memoryId = req.params.memoryId;
    console.log(`🗑️ Deleting memory ${memoryId} for user: ${userId}`);

    await userMemoryService.deleteMemory(userId, memoryId);

    res.json({
      success: true,
      message: 'Memory deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/memories/:memoryId:', error);
    res.status(500).json({
      error: 'Failed to delete memory',
      details: error.message
    });
  }
});

/**
 * POST /api/memories
 * Manually add a memory
 */
router.post('/', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const { type, category, key, value, context } = req.body;

    if (!type || !category || !key || !value) {
      return res.status(400).json({
        error: 'Missing required fields: type, category, key, value'
      });
    }

    console.log(`💾 Manually adding memory for user: ${userId}`);

    const memory = {
      type,
      category,
      key,
      value,
      context: context || 'Manually added'
    };

    const savedMemory = await userMemoryService.saveMemory(userId, memory);

    res.status(201).json({
      success: true,
      message: 'Memory saved successfully',
      data: savedMemory
    });
  } catch (error) {
    console.error('❌ Error in POST /api/memories:', error);
    res.status(500).json({
      error: 'Failed to save memory',
      details: error.message
    });
  }
});

module.exports = router;
