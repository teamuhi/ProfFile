const express = require('express');
const router = express.Router();
const { verifyFirebaseToken } = require('../middleware/auth');
const { getFirestore } = require('../config/firebase');

// Middleware to verify token for all routes
router.use(verifyFirebaseToken);

/**
 * GET /api/logs
 * Get system logs with filtering options
 * Query params:
 * - level: Filter by log level (info, warn, error, debug)
 * - limit: Number of logs to return (default: 100, max: 500)
 * - startDate: Filter logs after this date
 * - endDate: Filter logs before this date
 * - userId: Filter by specific user
 * - operationType: Filter by operation type
 */
router.get('/', async (req, res) => {
  try {
    const { 
      level, 
      limit = 100, 
      startDate, 
      endDate, 
      userId, 
      operationType 
    } = req.query;
    
    const db = getFirestore();
    let query = db.collection('systemLogs').orderBy('timestamp', 'desc');
    
    // Apply filters
    if (level) {
      query = query.where('level', '==', level);
    }
    
    if (userId) {
      query = query.where('user.uid', '==', userId);
    }
    
    if (operationType) {
      query = query.where('operationType', '==', operationType);
    }
    
    if (startDate) {
      const startTimestamp = new Date(startDate);
      query = query.where('timestamp', '>=', startTimestamp);
    }
    
    if (endDate) {
      const endTimestamp = new Date(endDate);
      query = query.where('timestamp', '<=', endTimestamp);
    }
    
    // Limit results
    const maxLimit = Math.min(parseInt(limit), 500);
    query = query.limit(maxLimit);
    
    const snapshot = await query.get();
    
    const logs = [];
    snapshot.forEach(doc => {
      logs.push({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate?.() || doc.data().timestamp
      });
    });
    
    console.log(`📋 Retrieved ${logs.length} system logs`);
    
    res.json({
      success: true,
      logs,
      count: logs.length,
      filters: { level, userId, operationType, startDate, endDate }
    });
  } catch (error) {
    console.error('❌ Error fetching system logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch system logs',
      details: error.message
    });
  }
});

/**
 * GET /api/logs/stats
 * Get log statistics
 */
router.get('/stats', async (req, res) => {
  try {
    const db = getFirestore();
    const logsRef = db.collection('systemLogs');
    
    // Get logs from last 24 hours
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentLogsSnapshot = await logsRef
      .where('timestamp', '>=', oneDayAgo)
      .get();
    
    const stats = {
      total: 0,
      byLevel: {
        info: 0,
        warn: 0,
        error: 0,
        debug: 0
      },
      byOperation: {},
      recentErrors: [],
      topUsers: {}
    };
    
    recentLogsSnapshot.forEach(doc => {
      const log = doc.data();
      stats.total++;
      
      // Count by level
      if (log.level) {
        stats.byLevel[log.level] = (stats.byLevel[log.level] || 0) + 1;
      }
      
      // Count by operation type
      if (log.operationType) {
        stats.byOperation[log.operationType] = (stats.byOperation[log.operationType] || 0) + 1;
      }
      
      // Track errors
      if (log.level === 'error' && stats.recentErrors.length < 10) {
        stats.recentErrors.push({
          id: doc.id,
          timestamp: log.timestamp?.toDate?.() || log.timestamp,
          operation: log.operation,
          error: log.error,
          user: log.user
        });
      }
      
      // Count by user
      if (log.user?.uid) {
        const userKey = log.user.uid;
        stats.topUsers[userKey] = {
          count: (stats.topUsers[userKey]?.count || 0) + 1,
          name: log.user.name || log.user.email,
          email: log.user.email
        };
      }
    });
    
    // Convert topUsers to array and sort
    stats.topUsers = Object.entries(stats.topUsers)
      .map(([uid, data]) => ({ uid, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    res.json({
      success: true,
      stats,
      period: '24 hours'
    });
  } catch (error) {
    console.error('❌ Error fetching log stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch log statistics',
      details: error.message
    });
  }
});

/**
 * DELETE /api/logs/clear
 * Clear old logs (admin only)
 * Query params:
 * - olderThan: Delete logs older than this many days (default: 30)
 */
router.delete('/clear', async (req, res) => {
  try {
    const { olderThan = 30 } = req.query;
    const db = getFirestore();
    
    const cutoffDate = new Date(Date.now() - olderThan * 24 * 60 * 60 * 1000);
    
    const oldLogsSnapshot = await db.collection('systemLogs')
      .where('timestamp', '<', cutoffDate)
      .get();
    
    const batch = db.batch();
    let count = 0;
    
    oldLogsSnapshot.forEach(doc => {
      batch.delete(doc.ref);
      count++;
    });
    
    await batch.commit();
    
    console.log(`🗑️ Deleted ${count} old logs (older than ${olderThan} days)`);
    
    res.json({
      success: true,
      message: `Deleted ${count} logs older than ${olderThan} days`,
      deletedCount: count
    });
  } catch (error) {
    console.error('❌ Error clearing old logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clear old logs',
      details: error.message
    });
  }
});

module.exports = router;
