const express = require('express');
const router = express.Router();
const { verifyFirebaseToken } = require('../middleware/auth');
const chatbotService = require('../services/chatbotService');
const multer = require('multer');

// Configure multer for image uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for context'), false);
    }
  },
});

// All routes require authentication
router.use(verifyFirebaseToken);

/**
 * POST /api/chatbot/message
 * Send a message to the chatbot and get a response
 */
router.post('/message', upload.single('image'), async (req, res) => {
  try {
    const userId = req.user.uid;
    const { message } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        error: 'Message is required and must be a non-empty string',
      });
    }

    console.log(`💬 Chat message from user ${userId}: ${message.substring(0, 50)}...`);

    // Handle image if provided
    let imageData = null;
    if (req.file) {
      imageData = {
        mimeType: req.file.mimetype,
        data: req.file.buffer.toString('base64'),
      };
      console.log(`🖼️ Image attached to message: ${req.file.mimetype}`);
    }

    // Load conversation history (last 10 exchanges = 20 messages)
    // Only load simple user/model text exchanges, not function call details
    const fullHistory = await chatbotService.getConversationHistory(userId, 20);
    
    // Filter history to only include successful user/model exchanges
    // This avoids loading malformed function call data from previous sessions
    const history = fullHistory.filter(msg => {
      // Only include messages with simple text content
      // Skip any messages that might contain function call artifacts
      return msg.role === 'user' || msg.role === 'model';
    });
    
    console.log(`📚 Loaded ${history.length} messages from history (filtered from ${fullHistory.length})`);

    // Process the message
    const response = await chatbotService.chat(userId, message, history, imageData);

    res.json({
      success: true,
      data: {
        message: response.message,
        functionCalls: response.functionCalls,
        actionData: response.actionData, // Pass structured action data to frontend
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('❌ Error in POST /api/chatbot/message:', error);

    res.status(500).json({
      error: 'Failed to process message',
      details: error.message,
    });
  }
});

/**
 * GET /api/chatbot/history
 * Get conversation history for the authenticated user
 */
router.get('/history', async (req, res) => {
  try {
    const userId = req.user.uid;
    const limit = parseInt(req.query.limit) || 50;

    console.log(`📜 Getting chat history for user ${userId} (limit: ${limit})`);

    const history = await chatbotService.getConversationHistory(userId, limit);

    res.json({
      success: true,
      data: {
        messages: history,
        count: history.length,
      },
    });
  } catch (error) {
    console.error('❌ Error in GET /api/chatbot/history:', error);

    res.status(500).json({
      error: 'Failed to get conversation history',
      details: error.message,
    });
  }
});

/**
 * DELETE /api/chatbot/history
 * Clear conversation history for the authenticated user
 */
router.delete('/history', async (req, res) => {
  try {
    const userId = req.user.uid;

    console.log(`🗑️ Clearing chat history for user ${userId}`);

    await chatbotService.clearConversationHistory(userId);

    res.json({
      success: true,
      message: 'Conversation history cleared successfully',
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/chatbot/history:', error);

    res.status(500).json({
      error: 'Failed to clear conversation history',
      details: error.message,
    });
  }
});

/**
 * POST /api/chatbot/memory
 * Save a memory/preference for the user
 */
router.post('/memory', async (req, res) => {
  try {
    const userId = req.user.uid;
    const { key, value } = req.body;

    if (!key || typeof key !== 'string') {
      return res.status(400).json({
        error: 'Key is required and must be a string',
      });
    }

    if (value === undefined) {
      return res.status(400).json({
        error: 'Value is required',
      });
    }

    console.log(`🧠 Saving memory for user ${userId}: ${key}`);

    const result = await chatbotService.saveMemory(userId, key, value);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('❌ Error in POST /api/chatbot/memory:', error);

    res.status(500).json({
      error: 'Failed to save memory',
      details: error.message,
    });
  }
});

/**
 * GET /api/chatbot/memory/:key
 * Get a specific memory for the user
 */
router.get('/memory/:key', async (req, res) => {
  try {
    const userId = req.user.uid;
    const { key } = req.params;

    console.log(`🧠 Getting memory for user ${userId}: ${key}`);

    const value = await chatbotService.getMemory(userId, key);

    if (value === null) {
      return res.status(404).json({
        error: 'Memory not found',
      });
    }

    res.json({
      success: true,
      data: {
        key,
        value,
      },
    });
  } catch (error) {
    console.error('❌ Error in GET /api/chatbot/memory/:key:', error);

    res.status(500).json({
      error: 'Failed to get memory',
      details: error.message,
    });
  }
});

/**
 * GET /api/chatbot/stats
 * Get conversation statistics for the user
 */
router.get('/stats', async (req, res) => {
  try {
    const userId = req.user.uid;

    console.log(`📊 Getting chat stats for user ${userId}`);

    const chatMemoryService = require('../services/chatMemoryService');
    const stats = await chatMemoryService.getConversationStats(userId);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('❌ Error in GET /api/chatbot/stats:', error);

    res.status(500).json({
      error: 'Failed to get conversation statistics',
      details: error.message,
    });
  }
});

/**
 * GET /api/chatbot/health
 * Health check for chatbot service
 */
router.get('/health', async (req, res) => {
  try {
    const geminiConfigured = !!process.env.GEMINI_API_KEY;

    res.json({
      success: true,
      data: {
        status: geminiConfigured ? 'operational' : 'misconfigured',
        geminiConfigured,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('❌ Error in GET /api/chatbot/health:', error);

    res.status(500).json({
      error: 'Health check failed',
      details: error.message,
    });
  }
});

/**
 * POST /api/chatbot/journey/:journeyId/add-step
 * Add a step to a journey directly from chatbot with file upload
 * This endpoint handles the complete step creation from the chatbot
 */
router.post('/journey/:journeyId/add-step', upload.single('image'), async (req, res) => {
  try {
    const userId = req.user.uid;
    const journeyId = req.params.journeyId;
    const { title, description } = req.body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: 'Step title is required' });
    }

    console.log(`➕ Adding step from chatbot to journey ${journeyId} by user ${userId}`);

    const journeyService = require('../services/journeyService');

    // Check if this is the first step - if so, file is required
    const journey = await journeyService.getJourney(journeyId, userId);
    const isFirstStep = !journey.steps || journey.steps.length === 0;

    if (isFirstStep && !req.file) {
      return res.status(400).json({
        error: 'File required for first step',
        details: 'The first step must include an attachment (image or PDF, max 10MB)'
      });
    }

    const stepData = {
      title: title.trim(),
      description: (description || '').trim()
    };

    const updatedJourney = await journeyService.addJourneyStep(
      journeyId,
      userId,
      stepData,
      req.file
    );

    res.json({
      success: true,
      message: 'Step added successfully from chatbot',
      data: updatedJourney
    });
  } catch (error) {
    console.error('❌ Error in POST /api/chatbot/journey/:journeyId/add-step:', error);

    if (error.message === 'Journey not found') {
      return res.status(404).json({ error: 'Journey not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this journey' });
    }

    if (error.message === 'Journey is not active') {
      return res.status(400).json({ error: 'Journey is not active or already completed' });
    }

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size must be less than 10MB.' });
    }

    res.status(500).json({
      error: 'Failed to add step',
      details: error.message
    });
  }
});

module.exports = router;
