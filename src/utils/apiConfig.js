/**
 * API Configuration Utility
 * Manages backend API URL based on environment mode
 */

/**
 * Get the appropriate API base URL based on environment mode
 * @returns {string} The API base URL for the current environment
 */
export const getApiBaseUrl = () => {
  // Check if we're in production mode
  const mode = import.meta.env.MODE;
  const isProd = mode === 'production';

  if (isProd) {
    // Production: Use custom domain backend
    return import.meta.env.VITE_API_BASE_URL_PROD || 'https://api.proffile.app';
  } else {
    // Development: Use localhost
    return import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
  }
};

/**
 * Build a complete API endpoint URL
 * @param {string} endpoint - The API endpoint (e.g., '/api/auth', '/api/documents')
 * @returns {string} The complete API URL
 */
export const buildApiUrl = (endpoint) => {
  const baseUrl = getApiBaseUrl();
  // Ensure endpoint starts with /
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${normalizedEndpoint}`;
};

/**
 * Get API mode information for debugging
 * @returns {object} Object containing mode info
 */
export const getApiModeInfo = () => {
  const mode = import.meta.env.MODE;
  const baseUrl = getApiBaseUrl();
  
  return {
    environment: mode,
    isProd: mode === 'production',
    isDev: mode === 'development',
    baseUrl: baseUrl,
    isLocalhost: baseUrl.includes('localhost'),
    isCustomDomain: baseUrl.includes('api.proffile.app')
  };
};

// Export default object with utility functions
export default {
  getApiBaseUrl,
  buildApiUrl,
  getApiModeInfo
};
