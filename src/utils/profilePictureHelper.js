/**
 * Helper functions for profile picture handling
 */

/**
 * Validates if a profile picture URL is valid and accessible
 * @param {string} url - The URL to validate
 * @returns {boolean} - True if URL is valid and not empty
 */
export const isValidProfilePictureUrl = (url) => {
  if (!url || typeof url !== 'string') {
    return false;
  }

  const trimmedUrl = url.trim();
  
  // Check if URL is not empty and starts with http
  if (!trimmedUrl || !trimmedUrl.startsWith('http')) {
    return false;
  }

  return true;
};

/**
 * Gets the profile picture URL with proper fallback logic
 * @param {string} googleProfilePictureURL - Profile picture from Firestore
 * @param {string} authPhotoURL - Profile picture from Firebase Auth
 * @param {string} defaultImg - Default image fallback
 * @returns {string} - The best available profile picture URL
 */
export const getProfilePictureUrl = (googleProfilePictureURL, authPhotoURL, defaultImg) => {
  // First priority: Google profile picture from Firestore (user-stored)
  if (isValidProfilePictureUrl(googleProfilePictureURL)) {
    return googleProfilePictureURL;
  }

  // Second priority: Firebase Auth photo URL
  if (isValidProfilePictureUrl(authPhotoURL)) {
    return authPhotoURL;
  }

  // Last resort: Default image
  return defaultImg;
};

/**
 * Validates if the profile picture should actually load
 * Prevents showing default image when a real picture should be there
 * @param {string} pictureUrl - The picture URL to check
 * @param {string} defaultImg - The default image path
 * @returns {boolean} - True if the URL is different from default and valid
 */
export const shouldShowProfilePicture = (pictureUrl, defaultImg) => {
  if (!pictureUrl || pictureUrl === defaultImg) {
    return false;
  }

  return isValidProfilePictureUrl(pictureUrl);
};
