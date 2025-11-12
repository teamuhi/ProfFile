const express = require('express');
const router = express.Router();
const { verifyFirebaseToken } = require('../middleware/auth');
const { preventDuplicateRequests } = require('../middleware/rateLimiter');
const documentService = require('../services/documentService');
const userService = require('../services/userService');
const multer = require('multer');
const { bucket } = require('../config/firebase');

// Configure multer for attachment uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 2 // Maximum 2 files
  },
  fileFilter: (req, file, cb) => {
    // Accept common document types
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, Word, Excel, and image files are allowed.'));
    }
  }
});

// Middleware to verify token and get user info for all routes
router.use(verifyFirebaseToken);

// Validation middleware for document data
const validateDocumentData = (req, res, next) => {
  const { documentType, data } = req.body;
  
  if (!documentType) {
    return res.status(400).json({ 
      error: 'Document type is required' 
    });
  }
  
  if (!data || typeof data !== 'object') {
    return res.status(400).json({ 
      error: 'Document data is required and must be an object' 
    });
  }
  
  // Only allow template-based documents (new system)
  const isTemplateDocument = documentType.startsWith('TEMPLATE_');
  
  if (!isTemplateDocument) {
    return res.status(400).json({ 
      error: 'Only template-based documents are supported. Document type must start with "TEMPLATE_"' 
    });
  }
  
  next();
};

/**
 * POST /api/documents
 * Save a new document
 */
router.post('/', validateDocumentData, async (req, res) => {
  try {
    const { documentType, data } = req.body;
    const userId = req.user.uid;
    
    console.log(`📄 Saving ${documentType} document for user: ${userId}`);
    
    const savedDocument = await documentService.saveDocument(userId, documentType, data);
    
    res.status(201).json({
      message: 'Document saved successfully',
      document: savedDocument
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents:', error);
    
    if (error.message === 'User not found') {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.status(500).json({ 
      error: 'Failed to save document',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents
 * Get all documents for the authenticated user
 * Query params: ?type=PDS (optional)
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.user.uid;
    const documentType = req.query.type;
    
    console.log(`📋 Getting documents for user: ${userId}${documentType ? ` (type: ${documentType})` : ''}`);
    
    const documents = await documentService.getUserDocuments(userId, documentType);
    
    // Debug: Log document structure
    console.log(`🔍 Backend - Found ${documents.length} documents`);
    documents.forEach((doc, index) => {
      console.log(`🔍 Backend - Document ${index}:`, {
        id: doc.id,
        documentType: doc.documentType,
        hasData: !!doc.data,
        dataKeys: doc.data ? Object.keys(doc.data) : [],
        dataTitle: doc.data?.title,
        dataTemplateName: doc.data?.templateName,
        hasTracking: !!doc.tracking
      });
    });
    
    res.json({
      message: 'Documents retrieved successfully',
      documents,
      count: documents.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve documents',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/stats
 * Get document statistics for the user
 */
router.get('/stats', async (req, res) => {
  try {
    const userId = req.user.uid;
    
    console.log(`📊 Getting document stats for user: ${userId}`);
    
    const allDocuments = await documentService.getUserDocuments(userId);
    
    // Calculate statistics
    const stats = {
      totalDocuments: allDocuments.length,
      totalDownloads: allDocuments.reduce((sum, doc) => sum + doc.timesDownloaded, 0),
      byType: {},
      byStatus: {
        draft: 0,
        finalized: 0,
        archived: 0
      },
      recentActivity: allDocuments
        .sort((a, b) => new Date(b.dateModified) - new Date(a.dateModified))
        .slice(0, 5)
        .map(doc => ({
          id: doc.id,
          documentType: doc.documentType,
          dateModified: doc.dateModified,
          status: doc.status
        }))
    };
    
    // Count by document type (use template name for analytics)
    allDocuments.forEach(doc => {
      // Priority: data.templateName > documentType (use template name for analytics, not custom titles)
      const displayName = doc.data?.templateName || doc.documentType;
      stats.byType[displayName] = (stats.byType[displayName] || 0) + 1;
      stats.byStatus[doc.status] = (stats.byStatus[doc.status] || 0) + 1;
    });
    
    res.json({
      message: 'Document statistics retrieved successfully',
      stats
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/stats:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve document statistics',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/recent/list
 * Get recent documents for the user (last 5 modified)
 */
router.get('/recent/list', async (req, res) => {
  try {
    const userId = req.user.uid;
    const limit = parseInt(req.query.limit) || 5;
    
    console.log(`📋 Getting recent ${limit} documents for user: ${userId}`);
    
    const allDocuments = await documentService.getUserDocuments(userId);
    
    // Sort by date modified (most recent first) and limit
    const recentDocuments = allDocuments
      .sort((a, b) => new Date(b.dateModified) - new Date(a.dateModified))
      .slice(0, limit)
      .map(doc => ({
        id: doc.id,
        documentType: doc.documentType,
        fileName: doc.data?.title || doc.data?.fileName || `${doc.documentType}-${doc.id}`,
        templateName: doc.data?.templateName || doc.documentType,
        dateCreated: doc.dateCreated,
        dateModified: doc.dateModified,
        status: doc.status,
        timesDownloaded: doc.timesDownloaded || 0,
        data: doc.data
      }));
    
    console.log(`✅ Found ${recentDocuments.length} recent documents`);
    
    res.json({
      message: 'Recent documents retrieved successfully',
      documents: recentDocuments,
      count: recentDocuments.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/recent/list:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve recent documents',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/:id
 * Get a specific document by ID
 */
router.get('/:id', async (req, res) => {
  try {
    // Set CORS headers explicitly
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    const { id } = req.params;
    const userId = req.user.uid;
    
    console.log(`📄 Getting document ${id} for user: ${userId}`);
    
    const document = await documentService.getDocument(id, userId);
    
    res.json({
      message: 'Document retrieved successfully',
      document
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/:id:', error);
    
    // Set CORS headers for error responses too
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to retrieve document',
      details: error.message 
    });
  }
});

/**
 * PUT /api/documents/:id
 * Update an existing document
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, status } = req.body;
    const userId = req.user.uid;
    
    // Allow updating just status without data
    if (!data && !status) {
      return res.status(400).json({ 
        error: 'Either document data or status is required' 
      });
    }
    
    console.log(`📝 Updating document ${id} for user: ${userId}`);
    
    let updatedDocument;
    if (status && !data) {
      // Update only status
      updatedDocument = await documentService.updateDocumentStatus(id, userId, status);
    } else {
      // Update document data
      if (typeof data !== 'object') {
        return res.status(400).json({ 
          error: 'Document data must be an object' 
        });
      }
      updatedDocument = await documentService.updateDocument(id, userId, data);
    }
    
    res.json({
      message: 'Document updated successfully',
      document: updatedDocument
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/documents/:id:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to update document',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/download
 * Increment download count for a document
 */
router.post('/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    
    console.log(`📊 Incrementing download count for document ${id}`);
    
    await documentService.incrementDownloadCount(id, userId);
    
    res.json({
      message: 'Download count updated successfully'
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/download:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to update download count',
      details: error.message 
    });
  }
});

/**
 * DELETE /api/documents/:id
 * Delete a document
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    
    console.log(`🗑️ Deleting document ${id} for user: ${userId}`);
    
    await documentService.deleteDocument(id, userId);
    
    res.json({
      message: 'Document deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/documents/:id:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to delete document',
      details: error.message 
    });
  }
});

/**
 * OPTIONS /api/documents/generate-pdf/:documentType
 * Handle CORS preflight requests
 */
router.options('/generate-pdf/:documentType', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.status(200).end();
});

/**
 * POST /api/documents/generate-pdf/:documentType
 * Generate PDF for a specific document type
 */
router.post('/generate-pdf/:documentType', async (req, res) => {
  try {
    const { documentType } = req.params;
    const { documentData } = req.body;
    const userId = req.user.uid;
    
    console.log(`🔄 PDF generation migrated to DOCX system - User: ${userId}`);
    
    // Return migration notice
    return res.status(410).json({
      error: 'PDF generation has been migrated to DOCX template system',
      message: 'Please use the new DOCX template upload system instead',
      migration: {
        oldSystem: 'PDF template generation',
        newSystem: 'DOCX template upload and customization',
        benefits: [
          'Better template editing capabilities',
          'Easier placeholder management',
          'Image upload and URI conversion',
          'Enhanced web preview functionality'
        ]
      }
    });
    
    let pdfBuffer;
    
    // Handle different document types
    switch (documentType.toUpperCase()) {
      case 'TRF':
        const TRFGenerator = require('../utils/TRFTemplateGenerator');
        const trfGenerator = new TRFGenerator();
        
        // Fetch document settings from Firestore
        console.log('🔍 Fetching TRF document settings for PDF generation...');
        const documentSettings = await documentService.getDocumentSettings('TRF');
        
        const generatedPDF = await trfGenerator.generatePDF(documentData, { 
          documentSettings, 
          userId 
        });
        pdfBuffer = Buffer.isBuffer(generatedPDF) ? generatedPDF : Buffer.from(generatedPDF);
        break;
        
      case 'LF':
        const LFGenerator = require('../utils/LFTemplateGenerator');
        const lfGenerator = new LFGenerator();
        
        // Fetch document settings from Firestore
        console.log('🔍 Fetching LF document settings for PDF generation...');
        const lfDocumentSettings = await documentService.getDocumentSettings('LF');
        
        const generatedLFPDF = await lfGenerator.generatePDF(documentData, { 
          documentSettings: lfDocumentSettings, 
          userId 
        });
        pdfBuffer = Buffer.isBuffer(generatedLFPDF) ? generatedLFPDF : Buffer.from(generatedLFPDF);
        break;
        
      // Add other document type generators here
      default:
        return res.status(400).json({ 
          error: `PDF generator not implemented for ${documentType}` 
        });
    }
    
    // Set CORS headers explicitly
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    // Set response headers for PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    
    // Check if this is for download (query parameter) or viewing
    const isDownload = req.query.download === 'true';
    if (isDownload) {
      res.setHeader('Content-Disposition', `attachment; filename="${documentType}-${userId}-${Date.now()}.pdf"`);
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${documentType}-${userId}-${Date.now()}.pdf"`);
    }
    
    // Send PDF buffer
    res.send(pdfBuffer);
    
    console.log(`✅ PDF generated successfully for ${documentType} (${pdfBuffer.length} bytes)`);
    
  } catch (error) {
    console.error(`❌ Error generating PDF for ${req.params.documentType}:`, error);
    
    // Set CORS headers for error response too
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    
    res.status(500).json({ 
      error: 'Failed to generate PDF',
      details: error.message 
    });
  }
});

/**
 * OPTIONS /api/documents/generate-html/:documentType
 * CORS preflight for HTML generation
 */
router.options('/generate-html/:documentType', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.status(200).end();
});

/**
 * POST /api/documents/generate-html/:documentType
 * Generate HTML preview for a specific document type
 */
router.post('/generate-html/:documentType', async (req, res) => {
  try {
    const { documentType } = req.params;
    const { documentData } = req.body;
    const userId = req.user.uid; // Get from authenticated user
    
    console.log(`🔄 HTML generation migrated to DOCX system - User: ${userId}`);
    
    // Return migration notice
    return res.status(410).json({
      error: 'HTML generation has been migrated to DOCX template system',
      message: 'Please use the new DOCX template upload system instead',
      migration: {
        oldSystem: 'HTML generation from document types',
        newSystem: 'DOCX template conversion to HTML',
        benefits: [
          'Direct DOCX to HTML conversion',
          'Better template customization',
          'Image URI support',
          'Enhanced web preview functionality'
        ]
      }
    });
    
    // Validate document data
    if (!documentData) {
      return res.status(400).json({ 
        error: 'Document data is required for HTML generation' 
      });
    }
    
    let htmlContent;
    
    // Handle different document types
    switch (documentType.toUpperCase()) {
      case 'TRF':
        const TRFGenerator = require('../utils/TRFTemplateGenerator');
        const trfGenerator = new TRFGenerator();
        
        // Fetch document settings from Firestore
        console.log('🔍 Fetching TRF document settings for HTML generation...');
        const documentSettings = await documentService.getDocumentSettings('TRF');
        
        htmlContent = await trfGenerator.generateHTML(documentData, { 
          documentSettings, 
          userId 
        });
        break;
        
      case 'LF':
        const LFGenerator = require('../utils/LFTemplateGenerator');
        const lfGenerator = new LFGenerator();
        
        // Fetch document settings from Firestore
        console.log('🔍 Fetching LF document settings for HTML generation...');
        const lfDocumentSettings = await documentService.getDocumentSettings('LF');
        
        htmlContent = await lfGenerator.generateHTML(documentData, { 
          documentSettings: lfDocumentSettings, 
          userId 
        });
        break;
        
      // Add other document type generators here
      default:
        return res.status(400).json({ 
          error: `HTML generator not implemented for ${documentType}` 
        });
    }
    
    // Set CORS headers explicitly
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    // Set response headers for HTML
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    
    // Send HTML content
    res.send(htmlContent);
    
    console.log(`✅ HTML generated successfully for ${documentType}`);
    
  } catch (error) {
    console.error(`❌ Error generating HTML for ${req.params.documentType}:`, error);
    
    // Set CORS headers for error response too
    res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:5173');
    
    res.status(500).json({ 
      error: 'Failed to generate HTML',
      details: error.message 
    });
  }
});

// ===== DOCUMENT TRACKING ENDPOINTS =====

/**
 * POST /api/documents/:id/start-tracking
 * Start tracking for a document
 */
router.post('/:id/start-tracking', async (req, res) => {
  try {
    const { id } = req.params;
    const { mode = 'admin' } = req.body;
    const userId = req.user.uid;
    
    console.log(`📋 Starting document tracking for document ${id} by user: ${userId} in ${mode} mode`);
    
    const result = await documentService.startDocumentTracking(id, userId, mode);
    
    res.status(201).json({
      message: 'Document tracking started successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/start-tracking:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message === 'Document tracking already started') {
      return res.status(409).json({ error: 'Document tracking already started' });
    }
    
    if (error.message.includes('Invalid tracking mode')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to start document tracking',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/:id/tracking
 * Get document tracking information
 */
router.get('/:id/tracking', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    
    console.log(`📋 Getting tracking info for document ${id} by user: ${userId}`);
    
    const result = await documentService.getDocumentTracking(id, userId);
    
    res.json({
      message: 'Document tracking retrieved successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/:id/tracking:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to retrieve document tracking',
      details: error.message 
    });
  }
});

/**
 * PUT /api/documents/:id/tracking/receiving-status
 * Update receiving status (Admin only)
 * Requires file upload (receiving copy)
 */
router.put('/:id/tracking/receiving-status', preventDuplicateRequests, upload.single('receivingCopy'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;
    const adminId = req.user.uid;
    
    // Validate that file is provided
    if (!req.file) {
      return res.status(400).json({ 
        error: 'Receiving copy file is required',
        details: 'Please upload an image or PDF file (max 10MB)'
      });
    }
    
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }
    
    console.log(`📋 Updating receiving status for document ${id} to ${status} by admin: ${adminId}`);
    console.log(`📎 File received: ${req.file.originalname} (${req.file.mimetype})`);
    
    const result = await documentService.updateReceivingStatus(id, adminId, status, comment, req.file);
    
    res.json({
      message: 'Receiving status updated successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/documents/:id/tracking/receiving-status:', error);
    
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        error: 'File too large',
        details: 'File size must be less than 10MB'
      });
    }
    
    if (error.message.includes('Only image and PDF files')) {
      return res.status(400).json({ error: error.message });
    }
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message.includes('Invalid receiving status')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to update receiving status',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/tracking/steps
 * Add a step to document tracking with optional file attachment (Admin only)
 */
router.post('/:id/tracking/steps', preventDuplicateRequests, upload.single('attachment'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description } = req.body;
    const adminId = req.user.uid;
    const file = req.file;
    
    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required' });
    }
    
    console.log(`📋 Adding step to document ${id} by admin: ${adminId}`);
    
    // Handle file upload if present
    let attachmentUrl = null;
    if (file) {
      try {
        const fileName = `${Date.now()}_${file.originalname}`;
        const filePath = `tracking-attachments/${id}/${fileName}`;
        const fileUpload = bucket.file(filePath);
        
        const stream = fileUpload.createWriteStream({
          metadata: {
            contentType: file.mimetype,
            metadata: {
              originalName: file.originalname,
              uploadedBy: adminId
            }
          }
        });

        await new Promise((resolve, reject) => {
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end(file.buffer);
        });

        // Make file publicly accessible
        await fileUpload.makePublic();
        attachmentUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
        
        console.log(`✅ File uploaded: ${filePath}`);
      } catch (uploadError) {
        console.error('❌ Error uploading file:', uploadError);
        return res.status(500).json({ error: 'Failed to upload attachment' });
      }
    }
    
    const result = await documentService.addTrackingStep(id, adminId, title, description, attachmentUrl);
    
    res.status(201).json({
      message: 'Step added successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/tracking/steps:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message === 'Receiving status must be set before adding steps') {
      return res.status(409).json({ error: 'Receiving status must be set before adding steps' });
    }
    
    res.status(500).json({ 
      error: 'Failed to add tracking step',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/tracking/attachments
 * Upload attachments to document tracking (Admin only)
 */
router.post('/:id/tracking/attachments', upload.array('attachments', 2), async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user.uid;
    const files = req.files;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files provided' });
    }

    console.log(`📎 Uploading ${files.length} attachment(s) for document ${id}`);

    // Get current tracking to check attachment limit
    const document = await documentService.getDocumentById(id);
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const currentAttachments = document.tracking?.attachments || [];
    if (currentAttachments.length + files.length > 2) {
      return res.status(400).json({ 
        error: `Cannot upload ${files.length} files. Maximum 2 attachments allowed. Currently ${currentAttachments.length} attached.` 
      });
    }

    // Upload files to Firebase Storage
    const uploadPromises = files.map(async (file) => {
      const fileName = `tracking-attachments/${id}/${Date.now()}_${file.originalname}`;
      const fileUpload = bucket.file(fileName);

      await fileUpload.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
          metadata: {
            uploadedBy: adminId,
            documentId: id,
            originalName: file.originalname
          }
        }
      });

      // Make file publicly accessible
      await fileUpload.makePublic();

      return {
        name: file.originalname,
        url: `https://storage.googleapis.com/${bucket.name}/${fileName}`,
        size: file.size,
        type: file.mimetype,
        uploadedAt: new Date().toISOString(),
        uploadedBy: adminId
      };
    });

    const uploadedAttachments = await Promise.all(uploadPromises);

    // Update document tracking with new attachments
    const result = await documentService.addTrackingAttachments(id, uploadedAttachments);

    res.json({
      message: 'Attachments uploaded successfully',
      tracking: result.tracking,
      attachments: uploadedAttachments
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/tracking/attachments:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    res.status(500).json({ 
      error: 'Failed to upload attachments',
      details: error.message 
    });
  }
});

/**
 * PUT /api/documents/:id/tracking/result-status
 * Update result status with optional file attachment (Admin only)
 */
router.put('/:id/tracking/result-status', preventDuplicateRequests, upload.single('attachment'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;
    const adminId = req.user.uid;
    const file = req.file;
    
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }
    
    if (!file) {
      return res.status(400).json({ error: 'Receiving copy file is required (image or PDF)' });
    }
    
    console.log(`📋 Updating result status for document ${id} to ${status} by admin: ${adminId}`);
    
    // Handle file upload (required)
    let attachmentUrl = null;
    if (file) {
      try {
        const fileName = `${Date.now()}_${file.originalname}`;
        const filePath = `tracking-result/${id}/${fileName}`;
        const fileUpload = bucket.file(filePath);
        
        const stream = fileUpload.createWriteStream({
          metadata: {
            contentType: file.mimetype,
            metadata: {
              originalName: file.originalname,
              uploadedBy: adminId
            }
          }
        });

        await new Promise((resolve, reject) => {
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end(file.buffer);
        });

        // Make file publicly accessible
        await fileUpload.makePublic();
        attachmentUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
        
        console.log(`✅ Result file uploaded: ${filePath}`);
      } catch (uploadError) {
        console.error('❌ Error uploading file:', uploadError);
        return res.status(500).json({ error: 'Failed to upload attachment' });
      }
    }
    
    const result = await documentService.updateResultStatus(id, adminId, status, comment, attachmentUrl);
    
    res.json({
      message: 'Result status updated successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/documents/:id/tracking/result-status:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message.includes('Invalid result status')) {
      return res.status(400).json({ error: error.message });
    }
    
    if (error.message.includes('Done status is only applicable')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to update result status',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/tracking/all
 * Get all tracked documents (Admin only)
 */
router.get('/tracking/all', async (req, res) => {
  try {
    const adminId = req.user.uid;
    
    console.log(`📋 Getting all tracked documents for admin: ${adminId}`);
    
    // Note: In a production app, you might want to verify the user has admin role
    // For now, we'll trust the frontend role-based routing
    
    const documents = await documentService.getAllTrackedDocuments(adminId);
    
    // Debug: Log document structure
    console.log(`🔍 Backend - Found ${documents.length} tracked documents`);
    documents.forEach((doc, index) => {
      console.log(`🔍 Backend Tracking - Document ${index}:`, {
        id: doc.id,
        documentType: doc.documentType,
        hasData: !!doc.data,
        dataKeys: doc.data ? Object.keys(doc.data) : [],
        dataTitle: doc.data?.title,
        dataTemplateName: doc.data?.templateName,
        hasTracking: !!doc.tracking
      });
    });
    
    res.json({
      message: 'Tracked documents retrieved successfully',
      documents,
      count: documents.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/tracking/all:', error);
    
    res.status(500).json({ 
      error: 'Failed to retrieve tracked documents',
      details: error.message 
    });
  }
});

// ===== SELF-TRACKING ENDPOINTS =====

/**
 * POST /api/documents/:id/self-tracking/steps
 * Add a custom step to self-tracking
 */
router.post('/:id/self-tracking/steps', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description } = req.body;
    const userId = req.user.uid;
    
    console.log(`📋 Adding self-tracking step for document ${id} by user: ${userId}`);
    
    const result = await documentService.addSelfTrackingStep(id, userId, title, description);
    
    res.status(201).json({
      message: 'Step added successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/self-tracking/steps:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message.includes('This method is only for self-tracking mode')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to add self-tracking step',
      details: error.message 
    });
  }
});

/**
 * PUT /api/documents/:id/self-tracking/steps/:stepId/status
 * Update step status in self-tracking
 */
router.put('/:id/self-tracking/steps/:stepId/status', async (req, res) => {
  try {
    const { id, stepId } = req.params;
    const { status, comment } = req.body;
    const userId = req.user.uid;
    
    console.log(`📋 Updating self-tracking step status for document ${id}, step ${stepId} by user: ${userId}`);
    
    const result = await documentService.updateSelfTrackingStepStatus(id, userId, stepId, status, comment);
    
    res.json({
      message: 'Step status updated successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in PUT /api/documents/:id/self-tracking/steps/:stepId/status:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message === 'Step not found') {
      return res.status(404).json({ error: 'Step not found' });
    }
    
    if (error.message.includes('Invalid status')) {
      return res.status(400).json({ error: error.message });
    }
    
    if (error.message.includes('This method is only for self-tracking mode')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to update step status',
      details: error.message 
    });
  }
});

/**
 * DELETE /api/documents/:id/self-tracking/steps/:stepId
 * Delete a custom step from self-tracking
 */
router.delete('/:id/self-tracking/steps/:stepId', async (req, res) => {
  try {
    const { id, stepId } = req.params;
    const userId = req.user.uid;
    
    console.log(`📋 Deleting self-tracking step for document ${id}, step ${stepId} by user: ${userId}`);
    
    const result = await documentService.deleteSelfTrackingStep(id, userId, stepId);
    
    res.json({
      message: 'Step deleted successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/documents/:id/self-tracking/steps/:stepId:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message === 'Step not found') {
      return res.status(404).json({ error: 'Step not found' });
    }
    
    if (error.message.includes('This method is only for self-tracking mode')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to delete step',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/self-tracking/complete
 * Complete self-tracking (mark as finished)
 */
router.post('/:id/self-tracking/complete', async (req, res) => {
  try {
    const { id } = req.params;
    const { finalComment } = req.body;
    const userId = req.user.uid;
    
    console.log(`📋 Completing self-tracking for document ${id} by user: ${userId}`);
    
    const result = await documentService.completeSelfTracking(id, userId, finalComment);
    
    res.json({
      message: 'Self-tracking completed successfully',
      ...result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/self-tracking/complete:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message === 'Document tracking not active') {
      return res.status(409).json({ error: 'Document tracking not active' });
    }
    
    if (error.message.includes('This method is only for self-tracking mode')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to complete self-tracking',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/check-template-compatibility
 * Check if a document is compatible with the current template version
 */
router.post('/:id/check-template-compatibility', async (req, res) => {
  try {
    const { id } = req.params;
    const { templateData } = req.body;
    const userId = req.user.uid;
    
    if (!templateData || !templateData.id) {
      return res.status(400).json({ 
        error: 'Template data is required for compatibility check' 
      });
    }
    
    console.log(`🔍 Checking template compatibility for document ${id} with template ${templateData.id}`);
    
    const compatibilityResult = await documentService.checkTemplateVersionCompatibility(
      id, 
      userId, 
      templateData
    );
    
    res.json({
      message: 'Template compatibility check completed',
      compatibility: compatibilityResult
    });
    
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/check-template-compatibility:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.status(500).json({ 
      error: 'Failed to check template compatibility',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/:id/preview
 * Generate and return a PDF preview of a template-based document
 */
router.get('/:id/preview', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    
    // Generate the PDF preview
    const previewResult = await documentService.generateDocumentPreview(id, userId);
    
    if (previewResult.url) {
      res.json({
        message: 'Preview generated successfully',
        previewUrl: previewResult.url,
        fileName: previewResult.fileName,
        cached: previewResult.cached || false
      });
    } else {
      throw new Error('Failed to generate preview URL');
    }
    
  } catch (error) {
    console.error('Error in GET /api/documents/:id/preview:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message && error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (error.message && error.message.includes('not a template-based document')) {
      return res.status(400).json({ error: 'Preview is only available for template-based documents' });
    }
    
    if (error.message && error.message.includes('Template not found')) {
      return res.status(404).json({ error: 'Associated template not found' });
    }
    
    res.status(500).json({ 
      error: 'Failed to generate document preview',
      details: error.message 
    });
  }
});

/**
 * POST /api/documents/:id/tag-users
 * Tag users to a document (grant them view access)
 */
router.post('/:id/tag-users', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    const { userIds } = req.body;
    
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'userIds array is required and must not be empty' });
    }
    
    console.log(`👥 Tagging ${userIds.length} users to document ${id}`);
    
    const result = await documentService.tagUsersToDocument(id, userId, userIds);
    
    res.json({
      message: 'Users tagged successfully',
      document: result
    });
  } catch (error) {
    console.error('❌ Error in POST /api/documents/:id/tag-users:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: error.message });
    }
    
    if (error.message.includes('User not found')) {
      return res.status(404).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to tag users',
      details: error.message 
    });
  }
});

/**
 * DELETE /api/documents/:id/tag-users
 * Remove tagged users from a document
 */
router.delete('/:id/tag-users', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    const { userIds } = req.body;
    
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'userIds array is required and must not be empty' });
    }
    
    console.log(`👥 Removing ${userIds.length} tagged users from document ${id}`);
    
    const result = await documentService.removeTaggedUsers(id, userId, userIds);
    
    res.json({
      message: 'Tagged users removed successfully',
      document: result
    });
  } catch (error) {
    console.error('❌ Error in DELETE /api/documents/:id/tag-users:', error);
    
    if (error.message === 'Document not found') {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ error: error.message });
    }
    
    res.status(500).json({ 
      error: 'Failed to remove tagged users',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/tagged/all
 * Get all documents where user is tagged (has view access)
 */
router.get('/tagged/all', async (req, res) => {
  try {
    const userId = req.user.uid;
    
    console.log(`📋 Getting tagged documents for user: ${userId}`);
    
    const documents = await documentService.getTaggedDocuments(userId);
    
    res.json({
      message: 'Tagged documents retrieved successfully',
      documents,
      count: documents.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/tagged/all:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve tagged documents',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/accessible/all
 * Get all documents accessible by user (owned + tagged)
 */
router.get('/accessible/all', async (req, res) => {
  try {
    const userId = req.user.uid;
    const documentType = req.query.type;
    
    console.log(`📋 Getting all accessible documents for user: ${userId}${documentType ? ` (type: ${documentType})` : ''}`);
    
    const documents = await documentService.getAllAccessibleDocuments(userId, documentType);
    
    res.json({
      message: 'Accessible documents retrieved successfully',
      documents,
      count: documents.length
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/accessible/all:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve accessible documents',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/:id/access
 * Check if user has access to a document
 */
router.get('/:id/access', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    
    const hasAccess = await documentService.hasDocumentAccess(id, userId);
    
    res.json({
      message: 'Access check completed',
      hasAccess,
      documentId: id
    });
  } catch (error) {
    console.error('❌ Error in GET /api/documents/:id/access:', error);
    res.status(500).json({ 
      error: 'Failed to check document access',
      details: error.message 
    });
  }
});

/**
 * GET /api/documents/users/search-for-tagging
 * Search users for document tagging (returns minimal user data, no admin required)
 * @query q - Search query (email, name, etc.)
 */
router.get('/users/search-for-tagging', async (req, res) => {
  try {
    const currentUserId = req.user.uid;
    const searchQuery = (req.query.q || '').toLowerCase();
    
    console.log(`🔍 Searching users for tagging by user ${currentUserId}, query: "${searchQuery}"`);
    
    // Get all users
    const allUsers = await userService.getAllUsers();
    
    // Filter out current user
    let filteredUsers = allUsers.filter(user => user.uid !== currentUserId);
    
    // Apply search filter if query provided
    if (searchQuery) {
      filteredUsers = filteredUsers.filter(user => {
        const googleDisplayName = (user.GoogleDisplayName || '').toLowerCase();
        const email = (user.email || '').toLowerCase();
        const firstName = (user.firstName || '').toLowerCase();
        const middleName = (user.middleName || '').toLowerCase();
        const lastName = (user.lastName || '').toLowerCase();
        const fullName = `${firstName} ${middleName} ${lastName}`.trim().toLowerCase();
        
        return googleDisplayName.includes(searchQuery) || 
               email.includes(searchQuery) || 
               firstName.includes(searchQuery) || 
               middleName.includes(searchQuery) || 
               lastName.includes(searchQuery) ||
               fullName.includes(searchQuery);
      });
    }
    
    // Return only minimal, necessary user info for tagging
    const usersForTagging = filteredUsers.map(user => ({
      uid: user.uid,
      displayName: user.GoogleDisplayName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User',
      photoURL: user.GoogleProfilePictureURL || null,
      email: user.email || null,
      firstName: user.firstName || null,
      middleName: user.middleName || null,
      lastName: user.lastName || null
    }));
    
    console.log(`✅ Found ${usersForTagging.length} users matching query`);
    
    res.status(200).json({
      success: true,
      data: usersForTagging,
      count: usersForTagging.length
    });

  } catch (error) {
    console.error('❌ Error searching users for tagging:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to search users',
      details: error.message
    });
  }
});

/**
 * PUT /api/documents/:id/star
 * Toggle star status for a document
 */
router.put('/:id/star', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.uid;
    const { isStarred } = req.body;
    
    console.log(`⭐ ${isStarred ? 'Starring' : 'Unstarring'} document ${id} for user ${userId}`);
    
    // Check if user has access to this document (owner or tagged)
    const hasAccess = await documentService.hasDocumentAccess(id, userId);
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'You do not have access to this document' });
    }
    
    // Update the document's starred status for this user
    const updatedDocument = await documentService.toggleStarDocument(id, userId, isStarred);
    
    res.status(200).json({
      success: true,
      message: isStarred ? 'Document starred successfully' : 'Document unstarred successfully',
      document: updatedDocument
    });
    
  } catch (error) {
    console.error('❌ Error toggling star status:', error);
    res.status(500).json({
      error: 'Failed to update star status',
      details: error.message
    });
  }
});

module.exports = router;