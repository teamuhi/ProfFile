const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const userService = require('../services/userService');
const loggingService = require('../services/loggingService');
const { getFirestore } = require('../config/firebase');

// Middleware to ensure only super admins can access these routes
router.use(authenticateToken);
router.use(requireRole(['admin', 'sadmin']));

// Get system statistics
router.get('/stats', async (req, res) => {
  try {
    const db = getFirestore();
    
    // Get user statistics
    const users = await userService.getAllUsers();
    const totalUsers = users.length;
    const facultyUsers = users.filter(user => user.role === 'user').length;
    const adminUsers = users.filter(user => user.role === 'admin' || user.role === 'sadmin').length;

    // Get document statistics
    const documentsSnapshot = await db.collection('documents').get();
    const totalDocuments = documentsSnapshot.size;

    // Get tracked documents statistics
    const trackedDocumentsSnapshot = await db.collection('documents').where('tracking', '!=', null).get();
    const totalTrackedDocuments = trackedDocumentsSnapshot.size;

    // Get today's date range (start of today to now)
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    
    // Query Firestore for logs from today
    const { Timestamp } = require('firebase-admin/firestore');
    const startOfTodayTimestamp = Timestamp.fromDate(startOfToday);
    
    const todayLogsSnapshot = await db.collection('systemLogs')
      .where('timestamp', '>=', startOfTodayTimestamp)
      .get();
    
    // Count actions today (all logs from today)
    const recentActions = todayLogsSnapshot.size;

    // Count errors today
    let errorsToday = 0;
    todayLogsSnapshot.forEach(doc => {
      const logData = doc.data();
      if (logData.level === 'error') {
        errorsToday++;
      }
    });
    
    // Get total errors (all time)
    const totalErrorsSnapshot = await db.collection('systemLogs')
      .where('level', '==', 'error')
      .get();
    const totalErrors = totalErrorsSnapshot.size;
    
    // Keep systemErrors for backward compatibility (same as errorsToday)
    const systemErrors = errorsToday;

    // Get template statistics
    const templatesSnapshot = await db.collection('templates').get();
    const totalTemplates = templatesSnapshot.size;

    // Get category statistics
    const categoriesSnapshot = await db.collection('categories').get();
    const totalCategories = categoriesSnapshot.size;

    // Get department statistics (unique departments from users)
    const departments = new Set();
    users.forEach(user => {
      if (user.department) {
        departments.add(user.department);
      }
    });
    const totalDepartments = departments.size;

    const stats = {
      facultyUsers,
      totalUsers,
      adminUsers,
      totalDocuments,
      totalTrackedDocuments,
      recentActions,
      systemErrors,
      errorsToday, // Errors from today
      totalErrors, // Total errors all time
      totalTemplates,
      totalCategories,
      totalDepartments
    };

    // Log the stats request
    await loggingService.logApiCall('GET', '/admin/stats', req.user, 200, 0, {
      statsRequested: true
    });

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error getting system stats:', error);
    
    // Log the error
    await loggingService.logApiCall('GET', '/admin/stats', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get system statistics',
      error: error.message
    });
  }
});

// Get system logs
router.get('/logs', async (req, res) => {
  try {
    const { limit = 100, level = null, errorsOnly = false } = req.query;
    
    let logs;
    if (errorsOnly === 'true') {
      // Get only error logs from the main log file
      logs = await loggingService.getLogs(parseInt(limit), 'error');
    } else {
      // Get all logs with optional level filtering
      logs = await loggingService.getLogs(parseInt(limit), level);
    }
    
    // Format logs for frontend display
    const formattedLogs = logs.map(log => ({
      id: log.timestamp + Math.random(), // Simple ID generation
      timestamp: log.timestamp,
      action: log.message,
      user: log.user || 'System',
      details: log.metadata ? JSON.stringify(log.metadata) : log.message,
      level: log.level
    }));

    // Log the logs request
    await loggingService.logApiCall('GET', '/admin/logs', req.user, 200, 0, {
      logsRequested: true,
      limit: parseInt(limit),
      level,
      errorsOnly: errorsOnly === 'true'
    });

    res.json({
      success: true,
      data: formattedLogs
    });
  } catch (error) {
    console.error('Error getting system logs:', error);
    
    // Log the error
    await loggingService.logApiCall('GET', '/admin/logs', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get system logs',
      error: error.message
    });
  }
});

// Get document settings
router.get('/document-settings', async (req, res) => {
  try {
    const db = getFirestore();
    const settingsDoc = await db.collection('admin').doc('documentSettings').get();
    
    const settings = settingsDoc.exists ? settingsDoc.data() : {};

    // Log the request
    await loggingService.logApiCall('GET', '/admin/document-settings', req.user, 200, 0);

    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    console.error('Error getting document settings:', error);
    
    await loggingService.logApiCall('GET', '/admin/document-settings', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get document settings',
      error: error.message
    });
  }
});

// Update document settings
router.put('/document-settings/:documentType', async (req, res) => {
  try {
    const { documentType } = req.params;
    const settings = req.body;
    
    const db = getFirestore();
    const settingsRef = db.collection('admin').doc('documentSettings');
    
    // Get existing settings
    const existingDoc = await settingsRef.get();
    const existingSettings = existingDoc.exists ? existingDoc.data() : {};
    
    // Update the specific document type settings
    existingSettings[documentType] = {
      ...existingSettings[documentType],
      ...settings,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await settingsRef.set(existingSettings);

    // Log the update
    await loggingService.logUserAction('Update Document Settings', req.user, {
      documentType,
      settings
    });

    res.json({
      success: true,
      message: 'Document settings updated successfully',
      data: existingSettings[documentType]
    });
  } catch (error) {
    console.error('Error updating document settings:', error);
    
    await loggingService.logApiCall('PUT', '/admin/document-settings', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update document settings',
      error: error.message
    });
  }
});

// Update generation dates
router.put('/generation-dates/:documentType', async (req, res) => {
  try {
    const { documentType } = req.params;
    const dates = req.body;
    
    const db = getFirestore();
    const datesRef = db.collection('admin').doc('generationDates');
    
    // Get existing dates
    const existingDoc = await datesRef.get();
    const existingDates = existingDoc.exists ? existingDoc.data() : {};
    
    // Update the specific document type dates
    existingDates[documentType] = {
      ...existingDates[documentType],
      ...dates,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await datesRef.set(existingDates);

    // Log the update
    await loggingService.logUserAction('Update Generation Dates', req.user, {
      documentType,
      dates
    });

    res.json({
      success: true,
      message: 'Generation dates updated successfully',
      data: existingDates[documentType]
    });
  } catch (error) {
    console.error('Error updating generation dates:', error);
    
    await loggingService.logApiCall('PUT', '/admin/generation-dates', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update generation dates',
      error: error.message
    });
  }
});

// Update document restrictions
router.put('/restrictions/:department/:documentType', async (req, res) => {
  try {
    const { department, documentType } = req.params;
    const { allowed } = req.body;
    
    const db = getFirestore();
    const restrictionsRef = db.collection('admin').doc('documentRestrictions');
    
    // Get existing restrictions
    const existingDoc = await restrictionsRef.get();
    const existingRestrictions = existingDoc.exists ? existingDoc.data() : {};
    
    // Initialize department if it doesn't exist
    if (!existingRestrictions[department]) {
      existingRestrictions[department] = {};
    }
    
    // Update the specific restriction
    existingRestrictions[department][documentType] = {
      allowed,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await restrictionsRef.set(existingRestrictions);

    // Log the update
    await loggingService.logUserAction('Update Document Restrictions', req.user, {
      department,
      documentType,
      allowed
    });

    res.json({
      success: true,
      message: 'Document restrictions updated successfully',
      data: existingRestrictions[department][documentType]
    });
  } catch (error) {
    console.error('Error updating document restrictions:', error);
    
    await loggingService.logApiCall('PUT', '/admin/restrictions', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update document restrictions',
      error: error.message
    });
  }
});

// ===== CATEGORIES MANAGEMENT =====

// Get all categories
router.get('/categories', async (req, res) => {
  try {
    const db = getFirestore();
    const categoriesSnapshot = await db.collection('admin').doc('documentCategories').get();
    
    console.log('📂 GET /admin/categories - Document exists:', categoriesSnapshot.exists);
    if (categoriesSnapshot.exists) {
      console.log('📂 GET /admin/categories - Raw data keys:', Object.keys(categoriesSnapshot.data()));
      console.log('📂 GET /admin/categories - Categories count:', Object.keys(categoriesSnapshot.data()).length);
    }
    
    const categories = categoriesSnapshot.exists ? Object.values(categoriesSnapshot.data()) : [];
    console.log('📂 GET /admin/categories - Returning categories:', categories.length);

    await loggingService.logApiCall('GET', '/admin/categories', req.user, 200, 0);

    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error getting categories:', error);
    
    await loggingService.logApiCall('GET', '/admin/categories', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get categories',
      error: error.message
    });
  }
});

// Create new category
router.post('/categories', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    console.log('✨ Creating category:', { name, description });
    
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required'
      });
    }

    const db = getFirestore();
    const categoriesRef = db.collection('admin').doc('documentCategories');
    
    // Generate unique ID
    const categoryId = `cat_${Date.now()}`;
    
    const newCategory = {
      id: categoryId,
      name,
      description: description || '',
      createdAt: new Date().toISOString(),
      createdBy: req.user.uid
    };
    
    console.log('✨ New category object:', newCategory);
    
    // Get existing categories
    const existingDoc = await categoriesRef.get();
    const existingCategories = existingDoc.exists ? existingDoc.data() : {};
    
    console.log('✨ Existing categories count:', Object.keys(existingCategories).length);
    
    // Add new category
    existingCategories[categoryId] = newCategory;
    
    console.log('✨ Total categories after add:', Object.keys(existingCategories).length);
    
    // Save to Firestore
    await categoriesRef.set(existingCategories);
    
    console.log('✅ Category saved successfully:', categoryId);

    await loggingService.logUserAction('Create Category', req.user, { categoryId, name });

    res.json({
      success: true,
      message: 'Category created successfully',
      data: newCategory
    });
  } catch (error) {
    console.error('Error creating category:', error);
    
    await loggingService.logApiCall('POST', '/admin/categories', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to create category',
      error: error.message
    });
  }
});

// Update category
router.put('/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, description } = req.body;
    
    const db = getFirestore();
    const categoriesRef = db.collection('admin').doc('documentCategories');
    
    // Get existing categories
    const existingDoc = await categoriesRef.get();
    const existingCategories = existingDoc.exists ? existingDoc.data() : {};
    
    if (!existingCategories[categoryId]) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    // Update category
    existingCategories[categoryId] = {
      ...existingCategories[categoryId],
      name: name || existingCategories[categoryId].name,
      description: description !== undefined ? description : existingCategories[categoryId].description,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await categoriesRef.set(existingCategories);

    await loggingService.logUserAction('Update Category', req.user, { categoryId, name });

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: existingCategories[categoryId]
    });
  } catch (error) {
    console.error('Error updating category:', error);
    
    await loggingService.logApiCall('PUT', '/admin/categories', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update category',
      error: error.message
    });
  }
});

// Delete category
router.delete('/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    
    const db = getFirestore();
    const categoriesRef = db.collection('admin').doc('documentCategories');
    
    // Get existing categories
    const existingDoc = await categoriesRef.get();
    const existingCategories = existingDoc.exists ? existingDoc.data() : {};
    
    if (!existingCategories[categoryId]) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    // Delete category
    delete existingCategories[categoryId];
    
    // Save to Firestore
    await categoriesRef.set(existingCategories);

    await loggingService.logUserAction('Delete Category', req.user, { categoryId });

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting category:', error);
    
    await loggingService.logApiCall('DELETE', '/admin/categories', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to delete category',
      error: error.message
    });
  }
});

// ===== DEPARTMENTS MANAGEMENT =====

// Get all departments
router.get('/departments', async (req, res) => {
  try {
    const db = getFirestore();
    const departmentsSnapshot = await db.collection('admin').doc('departments').get();
    
    const departments = departmentsSnapshot.exists ? Object.values(departmentsSnapshot.data()) : [];

    await loggingService.logApiCall('GET', '/admin/departments', req.user, 200, 0);

    res.json({
      success: true,
      data: departments
    });
  } catch (error) {
    console.error('Error getting departments:', error);
    
    await loggingService.logApiCall('GET', '/admin/departments', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get departments',
      error: error.message
    });
  }
});

// Create new department
router.post('/departments', async (req, res) => {
  try {
    const { code, name, description } = req.body;
    
    if (!code || !name) {
      return res.status(400).json({
        success: false,
        message: 'Department code and name are required'
      });
    }

    const db = getFirestore();
    const departmentsRef = db.collection('admin').doc('departments');
    
    // Generate unique ID
    const departmentId = `dept_${Date.now()}`;
    
    const newDepartment = {
      id: departmentId,
      code: code.toUpperCase(),
      name,
      description: description || '',
      createdAt: new Date().toISOString(),
      createdBy: req.user.uid
    };
    
    // Get existing departments
    const existingDoc = await departmentsRef.get();
    const existingDepartments = existingDoc.exists ? existingDoc.data() : {};
    
    // Check if code already exists
    const codeExists = Object.values(existingDepartments).some(dept => dept.code === newDepartment.code);
    if (codeExists) {
      return res.status(400).json({
        success: false,
        message: 'Department code already exists'
      });
    }
    
    // Add new department
    existingDepartments[departmentId] = newDepartment;
    
    // Save to Firestore
    await departmentsRef.set(existingDepartments);

    await loggingService.logUserAction('Create Department', req.user, { departmentId, code, name });

    res.json({
      success: true,
      message: 'Department created successfully',
      data: newDepartment
    });
  } catch (error) {
    console.error('Error creating department:', error);
    
    await loggingService.logApiCall('POST', '/admin/departments', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to create department',
      error: error.message
    });
  }
});

// Update department
router.put('/departments/:departmentId', async (req, res) => {
  try {
    const { departmentId } = req.params;
    const { code, name, description } = req.body;
    
    const db = getFirestore();
    const departmentsRef = db.collection('admin').doc('departments');
    
    // Get existing departments
    const existingDoc = await departmentsRef.get();
    const existingDepartments = existingDoc.exists ? existingDoc.data() : {};
    
    if (!existingDepartments[departmentId]) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }
    
    // Check if new code conflicts with other departments
    if (code) {
      const codeExists = Object.entries(existingDepartments).some(
        ([id, dept]) => id !== departmentId && dept.code === code.toUpperCase()
      );
      if (codeExists) {
        return res.status(400).json({
          success: false,
          message: 'Department code already exists'
        });
      }
    }
    
    // Update department
    existingDepartments[departmentId] = {
      ...existingDepartments[departmentId],
      code: code ? code.toUpperCase() : existingDepartments[departmentId].code,
      name: name || existingDepartments[departmentId].name,
      description: description !== undefined ? description : existingDepartments[departmentId].description,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await departmentsRef.set(existingDepartments);

    await loggingService.logUserAction('Update Department', req.user, { departmentId, code, name });

    res.json({
      success: true,
      message: 'Department updated successfully',
      data: existingDepartments[departmentId]
    });
  } catch (error) {
    console.error('Error updating department:', error);
    
    await loggingService.logApiCall('PUT', '/admin/departments', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update department',
      error: error.message
    });
  }
});

// Delete department
router.delete('/departments/:departmentId', async (req, res) => {
  try {
    const { departmentId } = req.params;
    
    const db = getFirestore();
    const departmentsRef = db.collection('admin').doc('departments');
    
    // Get existing departments
    const existingDoc = await departmentsRef.get();
    const existingDepartments = existingDoc.exists ? existingDoc.data() : {};
    
    if (!existingDepartments[departmentId]) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }
    
    // Delete department
    delete existingDepartments[departmentId];
    
    // Save to Firestore
    await departmentsRef.set(existingDepartments);

    await loggingService.logUserAction('Delete Department', req.user, { departmentId });

    res.json({
      success: true,
      message: 'Department deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting department:', error);
    
    await loggingService.logApiCall('DELETE', '/admin/departments', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to delete department',
      error: error.message
    });
  }
});

// ===== TEMPLATE ACCESS RESTRICTIONS =====

// Get template access restrictions
router.get('/template-access/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const db = getFirestore();
    const accessRef = db.collection('admin').doc('templateAccessRestrictions');
    
    const accessDoc = await accessRef.get();
    const accessData = accessDoc.exists ? accessDoc.data() : {};
    
    const templateAccess = accessData[templateId] || { allowedDepartments: [] };

    await loggingService.logApiCall('GET', `/admin/template-access/${templateId}`, req.user, 200, 0);

    res.json({
      success: true,
      data: templateAccess
    });
  } catch (error) {
    console.error('Error getting template access:', error);
    
    await loggingService.logApiCall('GET', '/admin/template-access', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get template access restrictions',
      error: error.message
    });
  }
});

// Update template access restrictions
router.put('/template-access/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const { allowedDepartments } = req.body;
    
    if (!Array.isArray(allowedDepartments)) {
      return res.status(400).json({
        success: false,
        message: 'allowedDepartments must be an array'
      });
    }

    const db = getFirestore();
    const accessRef = db.collection('admin').doc('templateAccessRestrictions');
    
    // Get existing access restrictions
    const existingDoc = await accessRef.get();
    const existingAccess = existingDoc.exists ? existingDoc.data() : {};
    
    // Update template access
    existingAccess[templateId] = {
      allowedDepartments,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid
    };
    
    // Save to Firestore
    await accessRef.set(existingAccess);

    await loggingService.logUserAction('Update Template Access', req.user, { 
      templateId, 
      allowedDepartments 
    });

    res.json({
      success: true,
      message: 'Template access restrictions updated successfully',
      data: existingAccess[templateId]
    });
  } catch (error) {
    console.error('Error updating template access:', error);
    
    await loggingService.logApiCall('PUT', '/admin/template-access', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to update template access restrictions',
      error: error.message
    });
  }
});


// ===== ADMIN DELETE AND LIST UTILITIES =====
const { FieldValue } = require('firebase-admin/firestore');
const templateService = require('../services/templateService');

// List all documents with optional filters: owner (uid), templateId, search, hasTracking
router.get('/documents', async (req, res) => {
  try {
    const db = getFirestore();
    const { owner, templateId, search = '', hasTracking } = req.query;

    const snapshot = await db.collection('documents').get();
    const searchLower = (search || '').toLowerCase();

    const documents = [];

    for (const doc of snapshot.docs) {
      const data = doc.data();

      const ownerRef = data.owner;
      const ownerId = ownerRef?.id || null;

      // Basic in-memory filters
      if (owner && ownerId !== owner) continue;
      if (templateId && data?.data?.templateId !== templateId) continue;
      if (hasTracking === 'true' && !data.tracking) continue;
      if (hasTracking === 'false' && data.tracking) continue;

      // Search by title or templateName or documentType
      const title = data?.data?.title || '';
      const tName = data?.data?.templateName || '';
      const dtype = data?.documentType || '';
      const matchesSearch = !searchLower ||
        title.toLowerCase().includes(searchLower) ||
        tName.toLowerCase().includes(searchLower) ||
        dtype.toLowerCase().includes(searchLower);
      if (!matchesSearch) continue;

      documents.push({
        id: doc.id,
        documentType: data.documentType,
        data: {
          title: data?.data?.title || null,
          templateName: data?.data?.templateName || null,
          templateId: data?.data?.templateId || null,
        },
        ownerId,
        journeyId: data.journeyId || null,
        hasTracking: !!data.tracking,
        dateCreated: data.dateCreated?.toDate?.() || null,
        dateModified: data.dateModified?.toDate?.() || null,
      });
    }

    res.json({ success: true, count: documents.length, data: documents });
  } catch (error) {
    console.error('Error listing documents (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to list documents', error: error.message });
  }
});

// Delete a document (admin). Optional query: deleteTracking, deleteJourney
router.delete('/documents/:id', async (req, res) => {
  try {
    const db = getFirestore();
    const { id } = req.params;
    const { deleteTracking = 'false', deleteJourney = 'false' } = req.query;

    const docRef = db.collection('documents').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    const data = docSnap.data();

    // Delete tracking only if requested and document is not being deleted separately
    if (deleteTracking === 'true' && data.tracking) {
      await docRef.update({
        tracking: FieldValue.delete(),
        dateModified: new Date().toISOString(),
        'metadata.lastModifiedBy': req.user.uid,
      });
    }

    // Delete associated journey if requested
    if (deleteJourney === 'true' && data.journeyId) {
      await db.collection('journeys').doc(data.journeyId).delete().catch(() => {});
    }

    // Finally delete the document
    await docRef.delete();

    res.json({ success: true, message: 'Document deleted successfully', id });
  } catch (error) {
    console.error('Error deleting document (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to delete document', error: error.message });
  }
});

// Clear tracking for a document (admin)
router.delete('/tracking/:documentId', async (req, res) => {
  try {
    const db = getFirestore();
    const { documentId } = req.params;

    const docRef = db.collection('documents').doc(documentId);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    await docRef.update({
      tracking: FieldValue.delete(),
      dateModified: new Date().toISOString(),
      'metadata.lastModifiedBy': req.user.uid,
    });

    res.json({ success: true, message: 'Tracking removed successfully', documentId });
  } catch (error) {
    console.error('Error clearing tracking (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to clear tracking', error: error.message });
  }
});

// List all tracked documents (admin) with optional filters
router.get('/tracking', async (req, res) => {
  try {
    const db = getFirestore();
    const { owner, templateId, search = '' } = req.query;
    const searchLower = (search || '').toLowerCase();

    const snapshot = await db.collection('documents').where('tracking', '!=', null).get();
    const results = [];

    for (const d of snapshot.docs) {
      const data = d.data();
      const ownerId = data.owner?.id || null;

      if (owner && ownerId !== owner) continue;
      if (templateId && data?.data?.templateId !== templateId) continue;

      const title = data?.data?.title || '';
      const tName = data?.data?.templateName || '';
      const dtype = data?.documentType || '';
      const matchesSearch = !searchLower ||
        title.toLowerCase().includes(searchLower) ||
        tName.toLowerCase().includes(searchLower) ||
        dtype.toLowerCase().includes(searchLower);
      if (!matchesSearch) continue;

      results.push({
        id: d.id,
        documentType: data.documentType,
        data: {
          title: data?.data?.title || null,
          templateName: data?.data?.templateName || null,
          templateId: data?.data?.templateId || null,
        },
        ownerId,
        tracking: data.tracking || null,
        dateCreated: data.dateCreated?.toDate?.() || null,
        dateModified: data.dateModified?.toDate?.() || null,
      });
    }

    res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    console.error('Error listing tracking (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to list tracking', error: error.message });
  }
});

// List journeys (admin) with optional filters: owner, templateId, search
router.get('/journeys', async (req, res) => {
  try {
    const db = getFirestore();
    const { owner, templateId, search = '' } = req.query;
    const searchLower = (search || '').toLowerCase();

    const snapshot = await db.collection('journeys').orderBy('lastUpdated', 'desc').get();
    const results = [];

    for (const j of snapshot.docs) {
      const jdata = j.data();
      // fetch associated document for filters and titles
      let docData = null;
      let ownerId = null;
      if (jdata.documentId) {
        try {
          const docSnap = await db.collection('documents').doc(jdata.documentId).get();
          if (docSnap.exists) {
            const ddata = docSnap.data();
            ownerId = ddata.owner?.id || null;
            docData = {
              title: ddata?.data?.title || null,
              templateName: ddata?.data?.templateName || null,
              templateId: ddata?.data?.templateId || null,
              documentType: ddata?.documentType || null,
            };
            // Apply filters
            if (owner && ownerId !== owner) continue;
            if (templateId && docData.templateId !== templateId) continue;
            const matchesSearch = !searchLower ||
              (docData.title || '').toLowerCase().includes(searchLower) ||
              (docData.templateName || '').toLowerCase().includes(searchLower) ||
              (docData.documentType || '').toLowerCase().includes(searchLower);
            if (!matchesSearch) continue;
          }
        } catch {}
      }

      results.push({
        id: j.id,
        ...jdata,
        ownerId,
        document: docData,
        dateStarted: jdata.dateStarted?.toDate?.() || null,
        lastUpdated: jdata.lastUpdated?.toDate?.() || null,
        dateCompleted: jdata.dateCompleted?.toDate?.() || null,
      });
    }

    res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    console.error('Error listing journeys (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to list journeys', error: error.message });
  }
});

// Delete a journey (admin)
router.delete('/journeys/:id', async (req, res) => {
  try {
    const db = getFirestore();
    const { id } = req.params;

    const jRef = db.collection('journeys').doc(id);
    const jSnap = await jRef.get();
    if (!jSnap.exists) {
      return res.status(404).json({ success: false, message: 'Journey not found' });
    }

    const jdata = jSnap.data();

    // Delete journey
    await jRef.delete();

    // Remove journeyId from associated document if present
    if (jdata.documentId) {
      await db.collection('documents').doc(jdata.documentId).update({
        journeyId: FieldValue.delete(),
        dateModified: new Date().toISOString(),
        'metadata.lastModifiedBy': req.user.uid,
      }).catch(() => {});
    }

    res.json({ success: true, message: 'Journey deleted successfully', id });
  } catch (error) {
    console.error('Error deleting journey (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to delete journey', error: error.message });
  }
});

// Delete a template (admin). Optional ?cascadeDocuments=true to delete related documents (and their tracking/journey)
router.delete('/templates/:id', async (req, res) => {
  try {
    const db = getFirestore();
    const { id } = req.params;
    const { cascadeDocuments = 'false' } = req.query;

    let cascadeCount = 0;
    let journeyCount = 0;

    if (cascadeDocuments === 'true') {
      const docsSnap = await db.collection('documents').where('data.templateId', '==', id).get();
      for (const d of docsSnap.docs) {
        const data = d.data();
        // delete journey if exists
        if (data.journeyId) {
          await db.collection('journeys').doc(data.journeyId).delete().catch(() => {});
          journeyCount++;
        }
        // delete the document itself
        await db.collection('documents').doc(d.id).delete().catch(() => {});
        cascadeCount++;
      }
    }

    // Delete the template via service to ensure storage cleanup
    await templateService.deleteTemplate(id, req.user.uid);

    res.json({ success: true, message: 'Template deleted successfully', templateId: id, cascadedDocuments: cascadeCount, cascadedJourneys: journeyCount });
  } catch (error) {
    console.error('Error deleting template (admin):', error);
    res.status(500).json({ success: false, message: 'Failed to delete template', error: error.message });
  }
});

module.exports = router;
