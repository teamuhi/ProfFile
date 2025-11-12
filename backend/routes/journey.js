const express = require('express');
const router = express.Router();
const journeyService = require('../services/journeyService');
const { verifyFirebaseToken } = require('../middleware/auth');
const multer = require('multer');

// Configure multer for image uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for images and PDFs
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only image and PDF files are allowed'), false);
    }
  }
});

/**
 * POST /api/journey/start
 * Start a journey for a document
 */
router.post('/start', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const { documentId } = req.body;

    if (!documentId) {
      return res.status(400).json({ error: 'Document ID is required' });
    }

    console.log(`🚀 Starting journey for document ${documentId} by user: ${userId}`);

    const journey = await journeyService.startJourney(documentId, userId);

    res.status(201).json({
      success: true,
      message: 'Tracing started successfully',
      data: journey
    });
  } catch (error) {
    console.error('❌ Error in POST /api/journey/start:', error);

    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this document' });
    }

    if (error.message === 'Journey already started for this document') {
      return res.status(409).json({ error: 'Journey already started for this document' });
    }

    res.status(500).json({
      error: 'Failed to start journey',
      details: error.message
    });
  }
});

/**
 * GET /api/journey/user
 * Get all journeys for the authenticated user
 */
router.get('/user', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;

    console.log(`📋 Getting journeys for user: ${userId}`);

    const journeys = await journeyService.getUserJourneys(userId);

    res.json({
      success: true,
      data: journeys
    });
  } catch (error) {
    console.error('❌ Error in GET /api/journey/user:', error);

    res.status(500).json({
      error: 'Failed to get journeys',
      details: error.message
    });
  }
});

/**
 * GET /api/journey/:id
 * Get a specific journey
 */
router.get('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const journeyId = req.params.id;

    console.log(`📄 Getting journey ${journeyId} for user: ${userId}`);

    const journey = await journeyService.getJourney(journeyId, userId);

    res.json({
      success: true,
      data: journey
    });
  } catch (error) {
    console.error('❌ Error in GET /api/journey/:id:', error);

    if (error.message === 'Journey not found') {
      return res.status(404).json({ error: 'Journey not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this journey' });
    }

    res.status(500).json({
      error: 'Failed to get journey',
      details: error.message
    });
  }
});

/**
 * POST /api/journey/:id/steps
 * Add a step to a journey
 */
router.post('/:id/steps', verifyFirebaseToken, upload.single('image'), async (req, res) => {
  try {
    const userId = req.user.uid;
    const journeyId = req.params.id;
    const { title, description } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Step title is required' });
    }

    console.log(`➕ Adding step to journey ${journeyId}`);

    // Check if this is the first step - if so, file is required
    const journey = await journeyService.getJourney(journeyId, userId);
    const isFirstStep = !journey.steps || journey.steps.length === 0;

    if (isFirstStep && !req.file) {
      return res.status(400).json({ 
        error: 'File required for first step',
        details: 'The first step must include a receiving copy (image or PDF, max 10MB)'
      });
    }

    const stepData = {
      title,
      description: description || ''
    };

    const updatedJourney = await journeyService.addJourneyStep(
      journeyId,
      userId,
      stepData,
      req.file
    );

    res.json({
      success: true,
      message: 'Step added successfully',
      data: updatedJourney
    });
  } catch (error) {
    console.error('❌ Error in POST /api/journey/:id/steps:', error);

    if (error.message === 'Journey not found') {
      return res.status(404).json({ error: 'Journey not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this journey' });
    }

    if (error.message === 'Journey is not active') {
      return res.status(400).json({ error: 'Journey is not active' });
    }

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size must be less than 10MB.' });
    }

    if (error.message.includes('Only image and PDF files are allowed')) {
      return res.status(400).json({ error: 'Only image and PDF files are allowed' });
    }

    res.status(500).json({
      error: 'Failed to add step',
      details: error.message
    });
  }
});

/**
 * POST /api/journey/:id/complete
 * Complete a journey
 */
router.post('/:id/complete', verifyFirebaseToken, upload.single('completionProof'), async (req, res) => {
  try {
    const userId = req.user.uid;
    const journeyId = req.params.id;
    const { notes } = req.body;

    // Validate that file is provided
    if (!req.file) {
      return res.status(400).json({ 
        error: 'Completion proof file is required',
        details: 'Please upload an image or PDF file showing journey completion (max 10MB)'
      });
    }

    console.log(`✅ Completing journey ${journeyId}`);
    console.log(`📎 Completion file received: ${req.file.originalname} (${req.file.mimetype})`);

    const journey = await journeyService.completeJourney(journeyId, userId, notes, req.file);

    res.json({
      success: true,
      message: 'Journey completed successfully',
      data: journey
    });
  } catch (error) {
    console.error('❌ Error in POST /api/journey/:id/complete:', error);

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        error: 'File too large',
        details: 'File size must be less than 10MB'
      });
    }

    if (error.message.includes('Only image and PDF files')) {
      return res.status(400).json({ error: error.message });
    }

    if (error.message === 'Journey not found') {
      return res.status(404).json({ error: 'Journey not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this journey' });
    }

    if (error.message.includes('already completed or inactive')) {
      return res.status(400).json({ error: 'Journey is already completed or inactive' });
    }

    res.status(500).json({
      error: 'Failed to complete journey',
      details: error.message
    });
  }
});

/**
 * DELETE /api/journey/:id
 * Delete a journey
 */
router.delete('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    const journeyId = req.params.id;

    console.log(`🗑️ Deleting journey ${journeyId}`);

    await journeyService.deleteJourney(journeyId, userId);

    res.json({
      success: true,
      message: 'Journey deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/journey/:id:', error);

    if (error.message === 'Journey not found') {
      return res.status(404).json({ error: 'Journey not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this journey' });
    }

    res.status(500).json({
      error: 'Failed to delete journey',
      details: error.message
    });
  }
});

module.exports = router;
