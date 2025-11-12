/**
 * Enhanced Logging Middleware
 * Logs all API requests with user info, operation details, and proper log levels
 */

const { getFirestore } = require('../config/firebase');
const { Timestamp } = require('firebase-admin/firestore');

// Log levels
const LOG_LEVELS = {
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  DEBUG: 'debug'
};

// Extract resource ID from path
const extractResourceId = (path) => {
  // Match UUID or alphanumeric ID patterns
  const matches = path.match(/\/([a-zA-Z0-9-_]{20,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/);
  return matches ? matches[1] : null;
};

// Operation types based on HTTP methods and endpoints
const getOperationType = (method, path) => {
  // Authentication operations
  if (path.includes('/auth/')) return 'authentication';
  
  // User operations
  if (path.includes('/users')) {
    if (method === 'GET') return 'user_view';
    if (method === 'PUT' || method === 'PATCH') return 'user_update';
    if (method === 'DELETE') return 'user_delete';
    if (method === 'POST') return 'user_create';
  }
  
  // Journey/Tracking operations
  if (path.includes('/journey')) {
    if (path.includes('/start')) return 'journey_start';
    if (path.includes('/steps')) return 'journey_step_add';
    if (path.includes('/complete')) return 'journey_complete';
    if (method === 'GET' && path.includes('/user')) return 'journey_list';
    if (method === 'GET') return 'journey_view';
    if (method === 'PUT' || method === 'PATCH') return 'journey_update';
    if (method === 'DELETE') return 'journey_delete';
  }
  
  // Document operations
  if (path.includes('/documents')) {
    if (path.includes('/tracking')) {
      if (path.includes('/receiving-status')) return 'tracking_receiving_update';
      if (path.includes('/steps')) return 'tracking_step_add';
      if (path.includes('/result-status')) return 'tracking_result_update';
      return 'tracking_view';
    }
    if (path.includes('/generate')) return 'document_generate';
    if (method === 'GET') return 'document_view';
    if (method === 'POST') return 'document_create';
    if (method === 'PUT' || method === 'PATCH') return 'document_update';
    if (method === 'DELETE') return 'document_delete';
  }
  
  // Template operations
  if (path.includes('/templates')) {
    if (path.includes('/download')) return 'template_download';
    if (path.includes('/upload')) return 'template_upload';
    if (method === 'GET') return 'template_view';
    if (method === 'POST') return 'template_create';
    if (method === 'PUT' || method === 'PATCH') return 'template_update';
    if (method === 'DELETE') return 'template_delete';
  }
  
  // Announcement operations
  if (path.includes('/announcements')) {
    if (method === 'GET') return 'announcement_view';
    if (method === 'POST') return 'announcement_create';
    if (method === 'PUT' || method === 'PATCH') return 'announcement_update';
    if (method === 'DELETE') return 'announcement_delete';
  }
  
  // Admin operations
  if (path.includes('/admin')) {
    if (path.includes('/stats')) return 'admin_stats_view';
    if (path.includes('/logs')) return 'admin_logs_view';
    return 'admin_operation';
  }
  
  // Default
  return 'api_request';
};

// Determine log level based on status code and operation
const getLogLevel = (statusCode, error = null) => {
  if (error) return LOG_LEVELS.ERROR;
  if (statusCode >= 500) return LOG_LEVELS.ERROR;
  if (statusCode >= 400) return LOG_LEVELS.WARN;
  if (statusCode >= 200 && statusCode < 300) return LOG_LEVELS.INFO;
  return LOG_LEVELS.DEBUG;
};

// Get user-friendly operation description
const getOperationDescription = (operationType, method, path, resourceDetails = null) => {
  const descriptions = {
    'authentication': 'User authentication',
    'user_view': 'Viewed user information',
    'user_update': 'Updated user information',
    'user_delete': 'Deleted user',
    'user_create': 'Created new user',
    'journey_start': 'Started document journey',
    'journey_view': 'Viewed journey details',
    'journey_list': 'Viewed journey list',
    'journey_step_add': 'Added journey step',
    'journey_update': 'Updated journey',
    'journey_complete': 'Completed journey',
    'journey_delete': 'Deleted journey',
    'document_view': 'Viewed document',
    'document_create': 'Created new document',
    'document_generate': 'Generated document',
    'document_update': 'Updated document',
    'document_delete': 'Deleted document',
    'tracking_receiving_update': 'Updated document receiving status',
    'tracking_step_add': 'Added tracking step',
    'tracking_result_update': 'Updated tracking result status',
    'tracking_view': 'Viewed tracking information',
    'template_view': 'Viewed template',
    'template_download': 'Downloaded template',
    'template_upload': 'Uploaded template',
    'template_create': 'Created new template',
    'template_update': 'Updated template',
    'template_delete': 'Deleted template',
    'announcement_view': 'Viewed announcement',
    'announcement_create': 'Created new announcement',
    'announcement_update': 'Updated announcement',
    'announcement_delete': 'Deleted announcement',
    'admin_stats_view': 'Viewed admin statistics',
    'admin_logs_view': 'Viewed system logs',
    'admin_operation': 'Performed admin operation',
    'api_request': `${method} ${path}`
  };
  
  let description = descriptions[operationType] || `${method} ${path}`;
  
  // Append resource details if available
  if (resourceDetails) {
    description += ` - ${resourceDetails}`;
  }
  
  return description;
};

/**
 * Middleware to log API requests
 */
async function logAPIRequest(req, res, next) {
  const startTime = Date.now();
  const { method, originalUrl, ip, headers, body, query, params } = req;
  const userAgent = headers['user-agent'] || 'Unknown';
  
  // Get user info (if authenticated)
  const userId = req.user?.uid || null;
  const userEmail = req.user?.email || null;
  const userName = req.user?.name || null;
  
  // Determine operation type
  const operationType = getOperationType(method, originalUrl);
  
  // Extract resource ID from URL
  const resourceId = extractResourceId(originalUrl);
  
  // Store original end function
  const originalEnd = res.end;
  
  // Override end function to log after response
  res.end = async function(...args) {
    const responseTime = Date.now() - startTime;
    const statusCode = res.statusCode;
    const level = getLogLevel(statusCode, res.error);
    
    // Get resource details from response or request
    let resourceDetails = null;
    try {
      const db = getFirestore();
      
      if (resourceId && statusCode >= 200 && statusCode < 300) {
        // Fetch resource details based on operation type
        if (operationType.includes('template')) {
          const templateDoc = await db.collection('templates').doc(resourceId).get();
          if (templateDoc.exists) {
            const templateData = templateDoc.data();
            resourceDetails = `Template: "${templateData.name}" (ID: ${resourceId})`;
          }
        } else if (operationType.includes('journey')) {
          const journeyDoc = await db.collection('journeys').doc(resourceId).get();
          if (journeyDoc.exists) {
            const journeyData = journeyDoc.data();
            // Get associated document details
            if (journeyData.documentId) {
              const docDoc = await db.collection('documents').doc(journeyData.documentId).get();
              if (docDoc.exists) {
                const docData = docDoc.data();
                resourceDetails = `Journey for Document: "${docData.data?.title || docData.title || 'Untitled'}" (Journey ID: ${resourceId})`;
              } else {
                resourceDetails = `Journey (ID: ${resourceId})`;
              }
            } else {
              resourceDetails = `Journey (ID: ${resourceId})`;
            }
          }
        } else if (operationType.includes('document')) {
          const docDoc = await db.collection('documents').doc(resourceId).get();
          if (docDoc.exists) {
            const docData = docDoc.data();
            resourceDetails = `Document: "${docData.data?.title || docData.title || 'Untitled'}" (ID: ${resourceId})`;
          }
        } else if (operationType.includes('announcement')) {
          const announcementDoc = await db.collection('announcements').doc(resourceId).get();
          if (announcementDoc.exists) {
            const announcementData = announcementDoc.data();
            resourceDetails = `Announcement: "${announcementData.title}" (ID: ${resourceId})`;
          }
        } else if (operationType.includes('user')) {
          const userDoc = await db.collection('users').doc(resourceId).get();
          if (userDoc.exists) {
            const userData = userDoc.data();
            resourceDetails = `User: "${userData.name || userData.email}" (ID: ${resourceId})`;
          }
        }
      }
      
      // For POST requests, try to get details from request body
      if (method === 'POST' && body) {
        if (operationType === 'journey_start' && body.documentId) {
          // Fetch document details for journey start
          const docDoc = await db.collection('documents').doc(body.documentId).get();
          if (docDoc.exists) {
            const docData = docDoc.data();
            resourceDetails = `Started Journey for Document: "${docData.data?.title || docData.title || 'Untitled'}"`;
          }
        } else if (operationType === 'document_create' && body.title) {
          resourceDetails = `New Document: "${body.title}"`;
        } else if (operationType === 'document_generate' && body.templateId) {
          // Fetch template details for document generation
          const templateDoc = await db.collection('templates').doc(body.templateId).get();
          if (templateDoc.exists) {
            const templateData = templateDoc.data();
            resourceDetails = `Generated Document from Template: "${templateData.name}"`;
          }
        } else if (operationType === 'template_create' && body.name) {
          resourceDetails = `New Template: "${body.name}"`;
        } else if (operationType === 'announcement_create' && body.title) {
          resourceDetails = `New Announcement: "${body.title}"`;
        }
      }
    } catch (error) {
      // Silently fail - don't break logging if resource fetch fails
      console.error('⚠️ Failed to fetch resource details for logging:', error.message);
    }
    
    const operation = getOperationDescription(operationType, method, originalUrl, resourceDetails);
    
    // Fetch user details from Firestore if userId exists
    let userDetails = null;
    if (userId) {
      try {
        const db = getFirestore();
        const userDoc = await db.collection('users').doc(userId).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          userDetails = {
            uid: userId,
            email: userData.email || userEmail,
            firstName: userData.firstName || '',
            middleName: userData.middleName || '',
            lastName: userData.lastName || '',
            name: userData.name || userName || `${userData.firstName || ''} ${userData.lastName || ''}`.trim()
          };
        } else {
          // Fallback to token data if user doc doesn't exist
          userDetails = {
            uid: userId,
            email: userEmail,
            name: userName
          };
        }
      } catch (error) {
        console.error('⚠️ Failed to fetch user details:', error.message);
        // Fallback to token data
        userDetails = {
          uid: userId,
          email: userEmail,
          name: userName
        };
      }
    }
    
    // Create log entry with enhanced details
    const logEntry = {
      timestamp: Timestamp.now(),
      level,
      method,
      endpoint: originalUrl,
      statusCode,
      responseTime: `${responseTime}ms`,
      operation,
      operationType,
      resourceId: resourceId || null,
      resourceDetails: resourceDetails || null,
      user: userDetails,
      ip,
      userAgent,
      queryParams: Object.keys(query || {}).length > 0 ? query : null,
      error: res.error || null
    };
    
    // Console log with color coding
    const levelColors = {
      [LOG_LEVELS.INFO]: '\x1b[32m',    // Green
      [LOG_LEVELS.WARN]: '\x1b[33m',    // Yellow
      [LOG_LEVELS.ERROR]: '\x1b[31m',   // Red
      [LOG_LEVELS.DEBUG]: '\x1b[36m'    // Cyan
    };
    const resetColor = '\x1b[0m';
    const color = levelColors[level] || resetColor;
    
    console.log(
      `${color}[${level.toUpperCase()}]${resetColor} ${method} ${originalUrl} - ` +
      `${statusCode} - ${responseTime}ms - ` +
      `${userDetails ? `User: ${userDetails.name || userDetails.email}` : 'Anonymous'} - ` +
      `${operation}`
    );
    
    // Save to Firestore (async, don't wait)
    try {
      const db = getFirestore();
      await db.collection('systemLogs').add(logEntry);
    } catch (error) {
      console.error('❌ Failed to save log to Firestore:', error.message);
    }
    
    // Call original end
    originalEnd.apply(res, args);
  };
  
  next();
}

/**
 * Error logging middleware
 */
function logError(err, req, res, next) {
  res.error = {
    message: err.message,
    stack: err.stack, // Always include stack trace for admin debugging
    name: err.name,
    code: err.code
  };
  next(err);
}

module.exports = {
  logAPIRequest,
  logError,
  LOG_LEVELS
};
