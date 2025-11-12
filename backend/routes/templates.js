const express = require('express');
const router = express.Router();
const templateService = require('../services/templateService');
const { verifyFirebaseToken, verifyFirebaseTokenFlexible } = require('../middleware/auth');
const { getStorage } = require('../config/firebase');
const multer = require('multer');
const TemplateDebugger = require('../utils/template-debugger');
const { TemplateHandler } = require('easy-template-x');

// Configure multer for DOCX uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      cb(null, true);
    } else {
      cb(new Error('Only DOCX files are allowed'), false);
    }
  }
});

// Configure multer for image uploads (for template customization)
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for images
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

/**
 * POST /api/templates/debug-fill
 * Debug endpoint to test template filling without authentication
 * Send: { templateBuffer: base64, testData: {...} }
 */
router.post('/debug-fill', upload.single('template'), async (req, res) => {
  try {
    console.log('\n🧪 DEBUG FILL REQUEST RECEIVED');
    
    if (!req.file) {
      return res.status(400).json({ error: 'No template file uploaded' });
    }

    const templateBuffer = req.file.buffer;
    let testData = {};
    
    if (req.body.testData) {
      testData = JSON.parse(req.body.testData);
    }

    console.log('📊 Test data received:', JSON.stringify(testData, null, 2));

    // Step 1: Get tags from template
    console.log('\n[STEP 1] Extracting tags from template...');
    const handler = new TemplateHandler();
    const tags = await handler.getTags(templateBuffer);
    console.log('📋 Tags found:', tags);

    // Step 2: Check for match
    console.log('\n[STEP 2] Checking tag-data match...');
    const matchReport = {
      tagsInTemplate: tags || [],
      dataKeys: Object.keys(testData),
      matches: [],
      mismatches: []
    };

    (tags || []).forEach(tag => {
      if (testData.hasOwnProperty(tag)) {
        matchReport.matches.push(tag);
      } else {
        matchReport.mismatches.push({
          tag,
          available: Object.keys(testData)
        });
      }
    });

    console.log('✅ Matches:', matchReport.matches);
    console.log('❌ Mismatches:', matchReport.mismatches);

    // Step 3: Try to fill
    console.log('\n[STEP 3] Attempting to fill template...');
    let filledBuffer;
    let fillError = null;

    try {
      filledBuffer = await handler.process(templateBuffer, testData);
      console.log('✅ Fill successful:', filledBuffer.length, 'bytes');
    } catch (error) {
      console.error('❌ Fill failed:', error.message);
      fillError = error.message;
    }

    // Return results
    res.json({
      success: !fillError,
      analysis: {
        templateSize: templateBuffer.length,
        tagsFound: tags,
        testDataKeys: Object.keys(testData),
        dataStructure: testData,
        matchReport
      },
      fillResult: fillError ? { error: fillError } : { success: true, outputSize: filledBuffer.length },
      download: !fillError ? filledBuffer.toString('base64') : null
    });

  } catch (error) {
    console.error('❌ Debug endpoint error:', error);
    res.status(500).json({
      error: 'Debug test failed',
      message: error.message
    });
  }
});

/**
 * POST /api/templates/upload
 * Upload and analyze a DOCX template
 */
router.post('/upload', verifyFirebaseToken, upload.single('template'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No DOCX file uploaded' });
    }

    if (!req.body.name) {
      return res.status(400).json({ error: 'Template name is required' });
    }

    const userId = req.user.uid;
    const templateData = {
      name: req.body.name,
      description: req.body.description || ''
    };

    console.log(`📄 Uploading template "${templateData.name}" for user: ${userId}`);

    const result = await templateService.uploadAndAnalyzeTemplate(
      req.file,
      userId,
      templateData
    );

    res.status(201).json({
      success: true,
      message: 'Template uploaded and analyzed successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/upload:', error);

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }

    if (error.message.includes('Only DOCX files are allowed')) {
      return res.status(400).json({ error: 'Only DOCX files are allowed' });
    }

    // Check for specific autofill validation errors
    if (error.message.includes('Error Generating Template:')) {
      return res.status(400).json({ 
        error: 'Template validation failed',
        details: error.message
      });
    }

    // Check for Firebase/authentication errors
    if (error.code === 'auth/argument-error' || error.code === 'auth/invalid-token') {
      return res.status(401).json({ 
        error: 'Authentication failed',
        details: 'Please log in again'
      });
    }

    // Check for Firestore errors
    if (error.code === 'permission-denied') {
      return res.status(403).json({ 
        error: 'Permission denied',
        details: 'You do not have permission to upload templates'
      });
    }

    // Generic error with detailed message
    res.status(500).json({
      error: 'Failed to upload template',
      details: error.message || 'An unexpected error occurred'
    });
  }
});

/**
 * GET /api/templates
 * Get all templates for the authenticated user
 */
router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;
    console.log(`📋 Getting templates for user: ${userId}`);

    const templates = await templateService.getTemplates(userId);

    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates:', error);
    res.status(500).json({
      error: 'Failed to get templates',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/active
 * Get all active templates (for users to fill out)
 * IMPORTANT: Must be before /:id route
 */
router.get('/active', verifyFirebaseToken, async (req, res) => {
  try {
    console.log('🚀 GET /api/templates/active - Starting request');
    console.log('👤 User ID:', req.user.uid);
    console.log('📋 Getting active templates for users');

    const templates = await templateService.getActiveTemplates();

    console.log('✅ Templates retrieved successfully');
    console.log('📊 Returning templates count:', templates.length);

    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/active:', error);
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      error: 'Failed to get active templates',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/autofill-keys
 * Get available autofill keys
 * IMPORTANT: Must be before /:id route
 */
router.get('/autofill-keys', verifyFirebaseToken, async (req, res) => {
  try {
    const autofillKeys = templateService.getAvailableAutofillKeys();

    res.json({
      success: true,
      data: autofillKeys
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/autofill-keys:', error);
    res.status(500).json({
      error: 'Failed to get autofill keys',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/test
 * Test endpoint to verify connection
 * IMPORTANT: Must be before /:id route
 */
router.get('/test', (req, res) => {
  res.json({ 
    message: 'Template API is working!', 
    timestamp: new Date().toISOString() 
  });
});

/**
 * GET /api/templates/categories
 * Get all document categories (public endpoint for all authenticated users)
 * IMPORTANT: This route MUST come BEFORE /:id to avoid being matched as an ID
 */
router.get('/categories', verifyFirebaseToken, async (req, res) => {
  try {
    const { getFirestore } = require('../config/firebase');
    const db = getFirestore();
    
    const categoriesSnapshot = await db.collection('admin').doc('documentCategories').get();
    
    console.log('📂 GET /templates/categories - Document exists:', categoriesSnapshot.exists);
    if (categoriesSnapshot.exists) {
      console.log('📂 GET /templates/categories - Raw data keys:', Object.keys(categoriesSnapshot.data()));
      console.log('📂 GET /templates/categories - Categories count:', Object.keys(categoriesSnapshot.data()).length);
    }
    
    const categories = categoriesSnapshot.exists ? Object.values(categoriesSnapshot.data()) : [];
    console.log('📂 GET /templates/categories - Returning categories:', categories.length);
    
    res.status(200).json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error getting categories:', error);
    res.status(500).json({
      error: 'Failed to get categories',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id
 * Get a specific template
 */
router.get('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📄 Getting template ${templateId} for user: ${userId}`);

    const template = await templateService.getTemplate(templateId, userId);

    res.json({
      success: true,
      data: template
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to get template',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/active/:id
 * Get a specific active template (for users to fill out)
 */
router.get('/active/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;

    console.log(`📄 Getting active template ${templateId}`);

    const template = await templateService.getActiveTemplate(templateId);

    res.json({
      success: true,
      data: template
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/active/:id:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message === 'Template is not active') {
      return res.status(403).json({ error: 'Template is not active' });
    }

    res.status(500).json({
      error: 'Failed to get active template',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/placeholders
 * Update template placeholders
 */
router.put('/:id/placeholders', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const { placeholders } = req.body;

    console.log(`⚙️ Updating placeholders for template ${templateId}`);

    const updatedTemplate = await templateService.updateTemplatePlaceholders(
      templateId,
      userId,
      placeholders
    );

    res.json({
      success: true,
      message: 'Template placeholders updated successfully',
      data: updatedTemplate
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/placeholders:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to update template placeholders',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/configuration
 * Update template configuration
 */
router.put('/:id/configuration', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const configuration = req.body;

    console.log(`⚙️ Updating configuration for template ${templateId}`);

    const updatedTemplate = await templateService.updateTemplateConfiguration(
      templateId,
      userId,
      configuration
    );

    res.json({
      success: true,
      message: 'Template configuration updated successfully',
      data: updatedTemplate
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/configuration:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to update template configuration',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/placeholders/:placeholderName
 * Update configuration for a specific placeholder
 */
router.put('/:id/placeholders/:placeholderName', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const placeholderName = req.params.placeholderName;
    const userId = req.user.uid;
    const { isRequired, dataType, options } = req.body;

    if (isRequired === undefined && !dataType && options === undefined) {
      return res.status(400).json({ error: 'At least one configuration parameter (isRequired, dataType, options) is required' });
    }

    console.log(`⚙️ Updating placeholder "${placeholderName}" for template ${templateId}`);

    const result = await templateService.updatePlaceholderConfig(
      templateId,
      userId,
      placeholderName,
      { isRequired, dataType, options }
    );

    res.json({
      success: true,
      message: 'Placeholder configuration updated successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/placeholders/:placeholderName:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    if (error.message.includes('not found in template') || error.message.includes('not an input type')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({
      error: 'Failed to update placeholder configuration',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/formbuilder
 * Update form builder configuration (categories)
 */
router.put('/:id/formbuilder', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const { categories } = req.body;

    if (!categories || !Array.isArray(categories)) {
      return res.status(400).json({ error: 'Categories array is required' });
    }

    // Validate categories structure
    for (const category of categories) {
      if (!category.name || !category.fields || !Array.isArray(category.fields)) {
        return res.status(400).json({ 
          error: 'Invalid category structure. Each category must have "name" and "fields" array' 
        });
      }
    }

    console.log(`📝 Updating form builder for template ${templateId} with ${categories.length} categories`);

    const result = await templateService.updateFormBuilderConfig(
      templateId,
      userId,
      categories
    );

    res.json({
      success: true,
      message: 'Form builder configuration updated successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/formbuilder:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    if (error.message.includes('does not exist in template')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({
      error: 'Failed to update form builder configuration',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/configure-placeholders
 * Configure placeholder settings for a template
 */
router.post('/:id/configure-placeholders', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const { placeholderConfigs } = req.body;

    if (!placeholderConfigs || typeof placeholderConfigs !== 'object') {
      return res.status(400).json({ error: 'Placeholder configurations are required' });
    }

    console.log(`⚙️ Configuring placeholders for template ${templateId}`);

    const result = await templateService.configurePlaceholders(
      templateId,
      userId,
      placeholderConfigs
    );

    res.json({
      success: true,
      message: 'Placeholder configurations saved successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/configure-placeholders:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to configure placeholders',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/images
 * Upload image for template customization
 */
router.post('/:id/images', verifyFirebaseToken, imageUpload.single('image'), async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const placeholderName = req.body.placeholderName;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    
    if (!placeholderName) {
      return res.status(400).json({ error: 'Placeholder name is required' });
    }

    console.log(`🖼️ Uploading image for template ${templateId}, placeholder: ${placeholderName}`);

    const result = await templateService.uploadTemplateImage(
      req.file,
      templateId,
      userId,
      placeholderName
    );

    res.json({
      success: true,
      message: 'Image uploaded and converted to URI successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/images:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    if (error.message.includes('Only image files are allowed')) {
      return res.status(400).json({ error: 'Only image files are allowed' });
    }

    res.status(500).json({
      error: 'Failed to upload template image',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/inputs
 * Save user input values for template customization
 */
router.put('/:id/inputs', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const inputValues = req.body.inputs || req.body;
    
    if (!inputValues || typeof inputValues !== 'object') {
      return res.status(400).json({ error: 'Input values are required' });
    }

    console.log(`📝 Saving user inputs for template ${templateId}`);

    const updatedTemplate = await templateService.saveUserInputs(
      templateId,
      userId,
      inputValues
    );

    res.json({
      success: true,
      message: 'User inputs saved successfully',
      data: updatedTemplate
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/inputs:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to save user inputs',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id/final
 * Generate final template with user inputs and images
 */
router.get('/:id/final', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`🔧 Generating final template ${templateId}`);

    const finalHTML = await templateService.generateFinalTemplate(templateId, userId);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(finalHTML);
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id/final:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to generate final template',
      details: error.message
    });
  }
});

/**
 * PUT /api/templates/:id/save
 * Save template as active
 */
router.put('/:id/save', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const finalData = req.body;

    console.log(`💾 Saving template ${templateId} as active`);

    const savedTemplate = await templateService.saveTemplate(
      templateId,
      userId,
      finalData
    );

    res.json({
      success: true,
      message: 'Template saved successfully',
      data: savedTemplate
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/templates/:id/save:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to save template',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id/pdf-info
 * Get PDF generation info without downloading
 */
router.get('/:id/pdf-info', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📄 Getting PDF info for template ${templateId}`);

    const result = await templateService.generatePDFFromDOCX(templateId, userId);

    res.json({
      success: true,
      templateName: result.templateName,
      pdfSize: result.pdfBuffer.length,
      generatedAt: result.generatedAt,
      bufferType: typeof result.pdfBuffer,
      bufferLength: result.pdfBuffer.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id/pdf-info:', error);
    res.status(500).json({
      error: 'Failed to get PDF info',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id/pdf-guid
 * Generate and download PDF from DOCX template
 */
router.get('/:id/pdf', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📄 Generating PDF from DOCX template ${templateId}`);

    const result = await templateService.generatePDFFromDOCX(templateId, userId);

    // Sanitize filename for download
    const sanitizedFilename = result.templateName
      .replace(/[^a-zA-Z0-9\s\-_]/g, '') // Remove special characters
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .substring(0, 50); // Limit length
    
    // Disable helmet for PDF responses
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('X-Content-Type-Options');
    res.removeHeader('X-Frame-Options');
    res.removeHeader('X-XSS-Protection');
    
    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizedFilename}.pdf"`);
    res.setHeader('Content-Length', result.pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-cache');
    
    console.log(`📄 Sending PDF response: ${result.pdfBuffer.length} bytes, filename: ${sanitizedFilename}.pdf`);
    
    // Send PDF buffer directly without any processing
    res.end(result.pdfBuffer);
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id/pdf:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to generate PDF from template',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id/preview
 * Generate and preview PDF from DOCX template (inline display)
 */
router.get('/:id/preview', verifyFirebaseTokenFlexible, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📄 Generating PDF preview for template ${templateId}`);

    const result = await templateService.generatePDFFromDOCX(templateId, userId);

    // Sanitize filename for preview
    const sanitizedFilename = result.templateName
      .replace(/[^a-zA-Z0-9\s\-_]/g, '') // Remove special characters
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .substring(0, 50); // Limit length
    
    // Disable helmet for PDF responses
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('X-Content-Type-Options');
    res.removeHeader('X-Frame-Options');
    res.removeHeader('X-XSS-Protection');
    
    // Set response headers for PDF inline display (not download)
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${sanitizedFilename}-preview.pdf"`);
    res.setHeader('Content-Length', result.pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Accept-Ranges', 'bytes');
    
    console.log(`📄 Sending PDF preview: ${result.pdfBuffer.length} bytes, filename: ${sanitizedFilename}-preview.pdf`);
    
    // Send PDF buffer for inline display
    res.end(result.pdfBuffer);
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id/preview:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to generate PDF preview',
      details: error.message
    });
  }
});

/**
 * DELETE /api/templates/:id
 * Delete a template
 */
router.delete('/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`🗑️ Deleting template ${templateId}`);

    await templateService.deleteTemplate(templateId, userId);

    res.json({
      success: true,
      message: 'Template deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/templates/:id:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to delete template',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/deactivate
 * Deactivate a template
 */
router.post('/:id/deactivate', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`⏸️ Deactivating template ${templateId}`);

    await templateService.deactivateTemplate(templateId, userId);

    res.json({
      success: true,
      message: 'Template deactivated successfully'
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/deactivate:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to deactivate template',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/generate-document
 * Generate document with user data using style-preserving method
 */
router.post('/:id/generate-document', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const userData = req.body;

    console.log(`📄 Generating document for template ${templateId} with user data`);

    // First save the user inputs
    await templateService.saveUserInputs(templateId, userId, userData);

    // Then generate the PDF
    const result = await templateService.generatePDFFromDOCX(templateId, userId);

    // Sanitize filename for download
    const sanitizedFilename = result.templateName
      .replace(/[^a-zA-Z0-9\s\-_]/g, '') // Remove special characters
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .substring(0, 50); // Limit length
    
    // Disable helmet for PDF responses
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('X-Content-Type-Options');
    res.removeHeader('X-Frame-Options');
    res.removeHeader('X-XSS-Protection');
    
    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizedFilename}.pdf"`);
    res.setHeader('Content-Length', result.pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-cache');
    
    console.log(`📄 Sending PDF response: ${result.pdfBuffer.length} bytes, filename: ${sanitizedFilename}.pdf`);
    
    // Send PDF buffer directly
    res.end(result.pdfBuffer);
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/generate-document:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to generate document',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/generate-filled-docx
 * Generate a filled DOCX document with user form data
 */
router.post('/:id/generate-filled-docx', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;
    const { formData } = req.body;

    console.log(`📄 Generating filled DOCX for template ${templateId} with form data`);
    console.log('📊 Form data received:', JSON.stringify(formData, null, 2));

    if (!formData) {
      return res.status(400).json({ error: 'Form data is required' });
    }

    // Import necessary modules
    const { getStorage } = require('../config/firebase');
    const DocumentProcessor = require('../utils/documentProcessor');

    // Step 1: Get template metadata
    const template = await templateService.getTemplate(templateId, userId);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    console.log(`✅ Template found: ${template.name}`);

    // Step 2: Download template DOCX from storage
    const storage = getStorage();
    const bucket = storage.bucket();
    const storagePath = `templates/${templateId}/${template.latestVersion}.docx`;
    const file = bucket.file(storagePath);

    console.log(`📥 Downloading template from: ${storagePath}`);

    const [exists] = await file.exists();
    if (!exists) {
      return res.status(404).json({ 
        error: 'Template file not found',
        details: `File not found at: ${storagePath}`
      });
    }

    const [templateBuffer] = await file.download();
    console.log(`✅ Template downloaded: ${templateBuffer.length} bytes`);

    // Step 3: Process the template with form data
    console.log('🔄 Filling template with form data using easy-template-x...');
    const filledBuffer = await DocumentProcessor.fillTemplate(templateBuffer, formData);
    console.log(`✅ Document filled: ${filledBuffer.length} bytes`);

    // Step 4: Send the filled DOCX as response
    const sanitizedFilename = template.name
      .replace(/[^a-zA-Z0-9\s\-_]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 50);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizedFilename}_filled.docx"`);
    res.setHeader('Content-Length', filledBuffer.length);
    res.setHeader('Cache-Control', 'no-cache');

    console.log(`📄 Sending filled DOCX: ${filledBuffer.length} bytes, filename: ${sanitizedFilename}_filled.docx`);
    
    res.end(filledBuffer);

  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/generate-filled-docx:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to generate filled document',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/versions
 * Upload a new version of an existing template
 */
router.post('/:id/versions', verifyFirebaseToken, upload.single('template'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No DOCX file uploaded' });
    }

    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📄 Uploading new version for template "${templateId}" by user: ${userId}`);

    const result = await templateService.uploadNewTemplateVersion(
      templateId,
      req.file,
      userId
    );

    res.status(200).json({
      success: true,
      message: 'New template version uploaded successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/versions:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }

    if (error.message.includes('Only DOCX files are allowed')) {
      return res.status(400).json({ error: 'Only DOCX files are allowed' });
    }

    if (error.message.includes('Error Generating Template:')) {
      return res.status(400).json({ 
        error: 'Template validation failed',
        details: error.message
      });
    }

    res.status(500).json({
      error: 'Failed to upload new template version',
      details: error.message || 'An unexpected error occurred'
    });
  }
});

/**
 * GET /api/templates/:id/versions
 * Get version history for a template
 */
router.get('/:id/versions', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const userId = req.user.uid;

    console.log(`📋 Getting version history for template: ${templateId}`);

    const versions = await templateService.getTemplateVersions(templateId, userId);

    res.json({
      success: true,
      data: versions
    });
  } catch (error) {
    console.error('❌ Error in GET /api/templates/:id/versions:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to get template versions',
      details: error.message
    });
  }
});

/**
 * POST /api/templates/:id/versions/:versionNumber/restore
 * Restore a previous version of a template
 */
router.post('/:id/versions/:versionNumber/restore', verifyFirebaseToken, async (req, res) => {
  try {
    const templateId = req.params.id;
    const versionNumber = parseInt(req.params.versionNumber);
    const userId = req.user.uid;

    console.log(`🔄 Restoring template ${templateId} to version ${versionNumber}`);

    const result = await templateService.restoreTemplateVersion(
      templateId,
      versionNumber,
      userId
    );

    res.json({
      success: true,
      message: `Template restored to version ${versionNumber}`,
      data: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/templates/:id/versions/:versionNumber/restore:', error);

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Version') && error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    res.status(500).json({
      error: 'Failed to restore template version',
      details: error.message
    });
  }
});

/**
 * GET /api/templates/:id/download
 * Download the original template file from Firebase Storage
 */
router.get('/:id/download', verifyFirebaseToken, async (req, res) => {
  const templateId = req.params.id;
  const userId = req.user.uid;
  const userEmail = req.user.email;

  console.log('\n' + '='.repeat(80));
  console.log('📥 TEMPLATE DOWNLOAD REQUEST');
  console.log('='.repeat(80));
  console.log(`Template ID: ${templateId}`);
  console.log(`User ID: ${userId}`);
  console.log(`User Email: ${userEmail}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);

  try {
    // Step 1: Get template metadata from Firestore
    console.log('\n[STEP 1] Fetching template metadata from Firestore...');
    const template = await templateService.getTemplate(templateId, userId);

    if (!template) {
      console.error('❌ Template not found in Firestore');
      return res.status(404).json({ error: 'Template not found' });
    }

    console.log('✅ Template metadata retrieved:');
    console.log(`   - Name: ${template.name}`);
    console.log(`   - File Name: ${template.fileName || 'Not specified'}`);
    console.log(`   - Latest Version: ${template.latestVersion || 'Not specified'}`);
    console.log(`   - DOCX URL: ${template.docxUrl || 'Not specified'}`);
    console.log(`   - Storage Path: ${template.storagePath || 'Not specified'}`);

    // Step 2: Determine the correct storage path using latestVersion
    console.log('\n[STEP 2] Determining Firebase Storage path using latestVersion...');
    
    if (!template.latestVersion) {
      console.error('❌ Template does not have a latestVersion field');
      return res.status(404).json({ 
        error: 'Template file reference not found',
        details: 'The template does not have a latestVersion field'
      });
    }

    // Construct the storage path: /templates/{templateId}/{latestVersion}.docx
    const storagePath = `templates/${templateId}/${template.latestVersion}.docx`;
    console.log(`   ✅ Storage path constructed: ${storagePath}`);

    // Step 3: Access Firebase Storage
    console.log('\n[STEP 3] Accessing Firebase Storage...');
    const storage = getStorage();
    const bucket = storage.bucket();
    console.log(`   Bucket: ${bucket.name}`);

    const file = bucket.file(storagePath);
    console.log(`   File path: ${storagePath}`);

    // Step 4: Check if file exists
    console.log('\n[STEP 4] Checking if file exists in storage...');
    const [exists] = await file.exists();
    
    if (!exists) {
      console.error('❌ File not found in storage!');
      console.error(`   Expected path: ${storagePath}`);
      console.error(`   Template ID: ${templateId}`);
      console.error(`   Latest Version: ${template.latestVersion}`);
      return res.status(404).json({ 
        error: 'Template file not found in storage',
        details: `File not found at path: ${storagePath}`,
        templateId: templateId,
        latestVersion: template.latestVersion
      });
    }
    
    console.log('✅ File exists in storage');

    // Step 5: Get file metadata
    console.log('\n[STEP 5] Retrieving file metadata...');
    const [metadata] = await file.getMetadata();
    console.log(`   Content Type: ${metadata.contentType}`);
    console.log(`   Size: ${(metadata.size / 1024).toFixed(2)} KB`);
    console.log(`   Updated: ${metadata.updated}`);

    // Step 6: Set response headers
    console.log('\n[STEP 6] Setting response headers...');
    const contentType = metadata.contentType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const fileName = `${template.name.replace(/[^a-zA-Z0-9-_]/g, '_')}.docx`;
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', metadata.size);
    res.setHeader('Cache-Control', 'no-cache');
    
    console.log(`   Content-Type: ${contentType}`);
    console.log(`   Filename: ${fileName}`);
    console.log(`   Size: ${metadata.size} bytes`);

    // Step 7: Stream the file
    console.log('\n[STEP 7] Starting file stream...');
    const stream = file.createReadStream();
    
    let bytesStreamed = 0;
    
    stream.on('data', (chunk) => {
      bytesStreamed += chunk.length;
    });
    
    stream.on('error', (error) => {
      console.error('\n❌ ERROR DURING FILE STREAMING:');
      console.error(`   Error: ${error.message}`);
      console.error(`   Stack: ${error.stack}`);
      console.error(`   Bytes streamed before error: ${bytesStreamed}`);
      
      if (!res.headersSent) {
        res.status(500).json({ 
          error: 'Failed to stream template file',
          details: error.message
        });
      }
    });

    stream.on('end', () => {
      console.log('\n✅ FILE STREAM COMPLETED');
      console.log(`   Total bytes streamed: ${bytesStreamed}`);
      console.log(`   Expected size: ${metadata.size}`);
      console.log(`   Match: ${bytesStreamed === metadata.size ? 'YES' : 'NO'}`);
      console.log('='.repeat(80) + '\n');
    });

    stream.pipe(res);

    console.log('✅ Download initiated successfully');

  } catch (error) {
    console.error('\n' + '❌'.repeat(40));
    console.error('CRITICAL ERROR IN TEMPLATE DOWNLOAD:');
    console.error('❌'.repeat(40));
    console.error(`Error Type: ${error.constructor.name}`);
    console.error(`Error Message: ${error.message}`);
    console.error(`Stack Trace:\n${error.stack}`);
    console.error('='.repeat(80) + '\n');

    if (error.message === 'Template not found') {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Unauthorized access to template' });
    }

    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to download template',
        details: error.message,
        templateId: templateId
      });
    }
  }
});

/**
 * GET /api/templates/categories
 * Get all document categories (public endpoint for all authenticated users)
 */
module.exports = router;
