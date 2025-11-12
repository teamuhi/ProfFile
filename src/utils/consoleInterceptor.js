/**
 * Global Console Interceptor
 * Intercepts all console calls and controls visibility based on logging setting
 * - console.log() - Respects logging toggle (disabled by default)
 * - console.warn() - Always shown (critical)
 * - console.error() - Always shown (critical)
 * - console.debug() - Respects logging toggle (disabled by default)
 * - console.info() - Respects logging toggle (disabled by default)
 */

const LOGGING_KEY = 'proffile_debug_logging_enabled';

/**
 * Check if debug logging is enabled
 */
const isDebugLoggingEnabled = () => {
  return localStorage.getItem(LOGGING_KEY) === 'true';
};

/**
 * Initialize global console interceptor
 * Must be called in main.jsx or App.jsx before any other code
 */
export const initializeConsoleInterceptor = () => {
  // Store original console methods
  const originalLog = console.log;
  const originalDebug = console.debug;
  const originalInfo = console.info;
  const originalWarn = console.warn;
  const originalError = console.error;

  // Override console.log - respects logging toggle
  console.log = (...args) => {
    if (isDebugLoggingEnabled()) {
      originalLog.apply(console, args);
    }
  };

  // Override console.debug - respects logging toggle
  console.debug = (...args) => {
    if (isDebugLoggingEnabled()) {
      originalDebug.apply(console, args);
    }
  };

  // Override console.info - respects logging toggle
  console.info = (...args) => {
    if (isDebugLoggingEnabled()) {
      originalInfo.apply(console, args);
    }
  };

  // Override console.warn - ALWAYS shown (critical)
  console.warn = (...args) => {
    originalWarn.apply(console, args);
  };

  // Override console.error - ALWAYS shown (critical)
  console.error = (...args) => {
    originalError.apply(console, args);
  };

  // Log initialization
  const isEnabled = isDebugLoggingEnabled();
  const method = isEnabled ? originalLog : originalInfo;
  method(
    `%c🔧 Console Interceptor Initialized`,
    'color: #4CAF50; font-weight: bold; font-size: 12px;'
  );
  method(
    `%c${isEnabled ? '✅ Debug logging: ENABLED' : '🔇 Debug logging: DISABLED (errors/warnings always shown)'}`,
    `color: ${isEnabled ? '#4CAF50' : '#FFA500'}; font-size: 11px;`
  );
  method(
    '%cToggle logging at /admin-delete',
    'color: #2196F3; font-size: 11px;'
  );
};

/**
 * Force restore original console methods (useful for testing)
 */
export const restoreOriginalConsole = () => {
  // This would require storing originals, which we handle via reinit
  location.reload();
};

/**
 * Get current logging status
 */
export const getConsoleInterceptorStatus = () => {
  return {
    debugLoggingEnabled: isDebugLoggingEnabled(),
    errorAlwaysShown: true,
    warningAlwaysShown: true,
    storageKey: LOGGING_KEY,
    message: isDebugLoggingEnabled()
      ? '✅ All logs visible (log, warn, error)'
      : '🔇 Only errors and warnings visible (debug logs hidden)'
  };
};

export default {
  initializeConsoleInterceptor,
  getConsoleInterceptorStatus,
  restoreOriginalConsole
};
