/**
 * Rate Limiter Middleware
 * Prevents duplicate API calls while a request is still being processed
 */

// Store for tracking ongoing requests
const ongoingRequests = new Map();

/**
 * Creates a unique key for a request based on user, endpoint, and body
 */
function createRequestKey(req) {
  const userId = req.user?.uid || 'anonymous';
  const endpoint = req.originalUrl || req.url;
  const method = req.method;
  
  // For POST/PUT requests, include body hash to differentiate different data
  let bodyHash = '';
  if ((method === 'POST' || method === 'PUT') && req.body) {
    bodyHash = JSON.stringify(req.body);
  }
  
  return `${userId}:${method}:${endpoint}:${bodyHash}`;
}

/**
 * Middleware to prevent duplicate requests
 * Returns 429 if the same request is already being processed
 */
function preventDuplicateRequests(req, res, next) {
  const requestKey = createRequestKey(req);
  
  // Check if this exact request is already being processed
  if (ongoingRequests.has(requestKey)) {
    console.log(`⚠️ Duplicate request blocked: ${requestKey}`);
    return res.status(429).json({
      error: 'Request already in progress',
      message: 'Please wait for the current request to complete before submitting again.'
    });
  }
  
  // Mark this request as ongoing
  ongoingRequests.set(requestKey, Date.now());
  console.log(`✅ Request started: ${requestKey}`);
  
  // Store original end function
  const originalEnd = res.end;
  
  // Override end function to clean up
  res.end = function(...args) {
    // Remove from ongoing requests
    ongoingRequests.delete(requestKey);
    console.log(`✅ Request completed: ${requestKey}`);
    
    // Call original end
    originalEnd.apply(res, args);
  };
  
  // Also clean up on error
  res.on('error', () => {
    ongoingRequests.delete(requestKey);
    console.log(`❌ Request error: ${requestKey}`);
  });
  
  // Timeout cleanup (30 seconds)
  setTimeout(() => {
    if (ongoingRequests.has(requestKey)) {
      ongoingRequests.delete(requestKey);
      console.log(`⏱️ Request timeout cleanup: ${requestKey}`);
    }
  }, 30000);
  
  next();
}

/**
 * Cleanup function to remove stale requests (older than 30 seconds)
 * Should be called periodically
 */
function cleanupStaleRequests() {
  const now = Date.now();
  const staleThreshold = 30000; // 30 seconds
  
  for (const [key, timestamp] of ongoingRequests.entries()) {
    if (now - timestamp > staleThreshold) {
      ongoingRequests.delete(key);
      console.log(`🧹 Cleaned up stale request: ${key}`);
    }
  }
}

// Run cleanup every minute
setInterval(cleanupStaleRequests, 60000);

module.exports = {
  preventDuplicateRequests,
  cleanupStaleRequests
};
