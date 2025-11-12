const fs = require('fs');
const path = require('path');

class LoggingService {
  constructor() {
    this.logsDir = path.join(__dirname, '..', 'logs');
    this.logFile = path.join(this.logsDir, 'system.log');
    this.errorFile = path.join(this.logsDir, 'errors.log');
    this.maxLogSize = 10 * 1024 * 1024; // 10MB
    this.maxLogFiles = 5;
    
    // Check if running in serverless environment
    this.isServerless = process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || !fs.existsSync(path.dirname(this.logsDir));
    
    // Ensure logs directory exists (skip for serverless)
    if (!this.isServerless) {
      this.ensureLogsDirectory();
    }
  }

  ensureLogsDirectory() {
    try {
      if (!fs.existsSync(this.logsDir)) {
        fs.mkdirSync(this.logsDir, { recursive: true });
      }
    } catch (error) {
      console.warn('Warning: Could not create logs directory. Running in serverless/read-only environment.');
      this.isServerless = true;
    }
  }

  formatTimestamp() {
    return new Date().toISOString();
  }

  formatLogEntry(level, message, metadata = {}) {
    const timestamp = this.formatTimestamp();
    const logEntry = {
      timestamp,
      level,
      message,
      ...metadata
    };
    
    return JSON.stringify(logEntry);
  }

  async writeLog(level, message, metadata = {}) {
    try {
      const logEntry = this.formatLogEntry(level, message, metadata);
      
      // In serverless environment, only log to console
      if (this.isServerless) {
        console.log(`[${level.toUpperCase()}] ${message}`, metadata);
        return;
      }
      
      // Check if log file needs rotation
      await this.rotateLogIfNeeded();
      
      // Write to main log file
      try {
        fs.appendFileSync(this.logFile, logEntry + '\n');
      } catch (error) {
        console.error('Failed to write to log file:', error);
      }
      
      // Write errors to separate error file
      if (level === 'error') {
        await this.rotateErrorLogIfNeeded();
        try {
          fs.appendFileSync(this.errorFile, logEntry + '\n');
        } catch (error) {
          console.error('Failed to write to error file:', error);
        }
      }
      
      // Also log to console in development
      if (process.env.NODE_ENV === 'development') {
        console.log(`[${level.toUpperCase()}] ${message}`, metadata);
      }
    } catch (error) {
      console.error('Failed to log:', error);
    }
  }

  async rotateLogIfNeeded() {
    if (this.isServerless) return;
    
    try {
      if (!fs.existsSync(this.logFile)) {
        return;
      }

      const stats = fs.statSync(this.logFile);
      if (stats.size > this.maxLogSize) {
        // Rotate log files
        for (let i = this.maxLogFiles - 1; i > 0; i--) {
          const oldFile = `${this.logFile}.${i}`;
          const newFile = `${this.logFile}.${i + 1}`;
          
          if (fs.existsSync(oldFile)) {
            if (i === this.maxLogFiles - 1) {
              fs.unlinkSync(oldFile); // Delete oldest log
            } else {
              fs.renameSync(oldFile, newFile);
            }
          }
        }
        
        // Move current log to .1
        fs.renameSync(this.logFile, `${this.logFile}.1`);
      }
    } catch (error) {
      console.error('Failed to rotate log:', error);
    }
  }

  async rotateErrorLogIfNeeded() {
    if (this.isServerless) return;
    
    try {
      if (!fs.existsSync(this.errorFile)) {
        return;
      }

      const stats = fs.statSync(this.errorFile);
      if (stats.size > this.maxLogSize) {
        // Rotate error log files
        for (let i = this.maxLogFiles - 1; i > 0; i--) {
          const oldFile = `${this.errorFile}.${i}`;
          const newFile = `${this.errorFile}.${i + 1}`;
          
          if (fs.existsSync(oldFile)) {
            if (i === this.maxLogFiles - 1) {
              fs.unlinkSync(oldFile); // Delete oldest error log
            } else {
              fs.renameSync(oldFile, newFile);
            }
          }
        }
        
        // Move current error log to .1
        fs.renameSync(this.errorFile, `${this.errorFile}.1`);
      }
    } catch (error) {
      console.error('Failed to rotate error log:', error);
    }
  }

  async getLogs(limit = 100, level = null) {
    try {
      if (!fs.existsSync(this.logFile)) {
        return [];
      }

      const logContent = fs.readFileSync(this.logFile, 'utf8');
      const lines = logContent.trim().split('\n').filter(line => line.trim());
      
      let logs = lines.map(line => {
        try {
          return JSON.parse(line);
        } catch (error) {
          // Handle malformed log entries
          return {
            timestamp: new Date().toISOString(),
            level: 'error',
            message: 'Malformed log entry',
            raw: line
          };
        }
      });

      // Filter by level if specified
      if (level) {
        logs = logs.filter(log => log.level === level);
      }

      // Sort by timestamp (newest first) and limit
      logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return logs.slice(0, limit);
    } catch (error) {
      console.error('Failed to read logs:', error);
      return [];
    }
  }

  async getErrorLogs(limit = 100) {
    try {
      if (!fs.existsSync(this.errorFile)) {
        return [];
      }

      const errorContent = fs.readFileSync(this.errorFile, 'utf8');
      const lines = errorContent.trim().split('\n').filter(line => line.trim());
      
      let errorLogs = lines.map(line => {
        try {
          return JSON.parse(line);
        } catch (error) {
          // Handle malformed log entries
          return {
            timestamp: new Date().toISOString(),
            level: 'error',
            message: 'Malformed error log entry',
            raw: line
          };
        }
      });

      // Sort by timestamp (newest first) and limit
      errorLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return errorLogs.slice(0, limit);
    } catch (error) {
      console.error('Failed to read error logs:', error);
      return [];
    }
  }

  // Convenience methods for different log levels
  async info(message, metadata = {}) {
    await this.writeLog('info', message, metadata);
  }

  async warn(message, metadata = {}) {
    await this.writeLog('warn', message, metadata);
  }

  async error(message, metadata = {}) {
    await this.writeLog('error', message, metadata);
  }

  async debug(message, metadata = {}) {
    await this.writeLog('debug', message, metadata);
  }

  // API-specific logging methods
  async logApiCall(method, endpoint, user, statusCode, responseTime, metadata = {}) {
    await this.info(`API Call: ${method} ${endpoint}`, {
      method,
      endpoint,
      user: user ? user.uid || user.email : 'anonymous',
      statusCode,
      responseTime: `${responseTime}ms`,
      ...metadata
    });
  }

  async logUserAction(action, user, details = {}) {
    await this.info(`User Action: ${action}`, {
      action,
      user: user ? user.uid || user.email : 'anonymous',
      ...details
    });
  }

  async logSystemEvent(event, details = {}) {
    await this.info(`System Event: ${event}`, {
      event,
      ...details
    });
  }

  async logSecurityEvent(event, user, details = {}) {
    await this.warn(`Security Event: ${event}`, {
      event,
      user: user ? user.uid || user.email : 'anonymous',
      ...details
    });
  }
}

// Create singleton instance
const loggingService = new LoggingService();

module.exports = loggingService;
