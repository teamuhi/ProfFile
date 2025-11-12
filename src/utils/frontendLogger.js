/**
 * Frontend Logging Control
 * Works in conjunction with consoleInterceptor.js
 * - Controls console.log(), console.debug(), console.info()
 * - console.error() and console.warn() are ALWAYS shown
 */

const LOGGING_KEY = 'proffile_debug_logging_enabled';

/**
 * Check if frontend logging is enabled
 * @returns {boolean} True if debug logging is enabled
 */
export const isLoggingEnabled = () => {
  return localStorage.getItem(LOGGING_KEY) === 'true';
};

/**
 * Enable frontend debug logging
 */
export const enableLogging = () => {
  localStorage.setItem(LOGGING_KEY, 'true');
  console.log('✅ Frontend debug logging enabled');
};

/**
 * Disable frontend debug logging (errors/warnings still shown)
 */
export const disableLogging = () => {
  localStorage.setItem(LOGGING_KEY, 'false');
  console.warn('🔇 Frontend debug logging disabled (errors/warnings still visible)');
};

/**
 * Toggle frontend debug logging
 * @returns {boolean} New state of logging
 */
export const toggleLogging = () => {
  const isEnabled = isLoggingEnabled();
  if (isEnabled) {
    disableLogging();
    return false;
  } else {
    enableLogging();
    return true;
  }
};

/**
 * Conditional console.log that respects logging setting
 * @param {any} args - Arguments to log
 */
export const log = (...args) => {
  if (isLoggingEnabled()) {
    console.log(...args);
  }
};

/**
 * Conditional console.debug that respects logging setting
 * @param {any} args - Arguments to debug
 */
export const debug = (...args) => {
  if (isLoggingEnabled()) {
    console.debug(...args);
  }
};

/**
 * Conditional console.info that respects logging setting
 * @param {any} args - Arguments to log as info
 */
export const info = (...args) => {
  if (isLoggingEnabled()) {
    console.info(...args);
  }
};

/**
 * WARNING - Always shown regardless of logging setting
 * @param {any} args - Arguments to warn
 */
export const warn = (...args) => {
  console.warn(...args);
};

/**
 * ERROR - Always shown regardless of logging setting
 * @param {any} args - Arguments to log as error
 */
export const error = (...args) => {
  console.error(...args);
};

/**
 * Get current logging status
 * @returns {object} Logging status info
 */
export const getLoggingStatus = () => {
  return {
    debugLoggingEnabled: isLoggingEnabled(),
    errorAlwaysShown: true,
    warningAlwaysShown: true,
    storageKey: LOGGING_KEY,
    message: isLoggingEnabled()
      ? '✅ All logs visible (log, debug, info, warn, error)'
      : '🔇 Only errors and warnings visible (debug logs hidden)'
  };
};

export default {
  isLoggingEnabled,
  enableLogging,
  disableLogging,
  toggleLogging,
  log,
  debug,
  info,
  warn,
  error,
  getLoggingStatus
};
