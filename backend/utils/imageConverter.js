const fs = require('fs').promises;
const path = require('path');

class ImageConverter {
  constructor() {
    this.imageCache = new Map();
  }

  /**
   * Convert image buffer to Data URI
   * @param {Buffer} imageBuffer - Image file buffer
   * @param {string} mimeType - MIME type of the image
   * @returns {string} Data URI string
   */
  convertImageToURI(imageBuffer, mimeType = 'image/png') {
    try {
      const base64 = imageBuffer.toString('base64');
      const dataURI = `data:${mimeType};base64,${base64}`;
      
      console.log(`✅ Converted image buffer to Data URI: ${dataURI.length} characters`);
      return dataURI;
      
    } catch (error) {
      console.error('❌ Failed to convert image buffer to Data URI:', error);
      throw new Error(`Image buffer conversion failed: ${error.message}`);
    }
  }

  /**
   * Convert image file to Data URI
   * @param {string} imagePath - Path to the image file
   * @returns {Promise<string>} Data URI string
   */
  async imageToDataURI(imagePath) {
    try {
      // Check cache first
      if (this.imageCache.has(imagePath)) {
        return this.imageCache.get(imagePath);
      }

      // Check if file exists
      await fs.access(imagePath);
      
      // Read image file
      const imageBuffer = await fs.readFile(imagePath);
      
      // Get file extension to determine MIME type
      const ext = path.extname(imagePath).toLowerCase();
      const mimeTypes = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp',
        '.bmp': 'image/bmp'
      };

      const mimeType = mimeTypes[ext] || 'image/png';
      
      // Convert to base64
      const base64 = imageBuffer.toString('base64');
      const dataURI = `data:${mimeType};base64,${base64}`;
      
      // Cache the result
      this.imageCache.set(imagePath, dataURI);
      
      console.log(`✅ Converted image to Data URI: ${imagePath}`);
      return dataURI;
      
    } catch (error) {
      console.error(`❌ Failed to convert image to Data URI: ${imagePath}`, error);
      throw new Error(`Image conversion failed: ${error.message}`);
    }
  }

  /**
   * Convert multiple images to Data URIs
   * @param {Array<string>} imagePaths - Array of image file paths
   * @returns {Promise<Object>} Object with filename as key and Data URI as value
   */
  async convertMultipleImages(imagePaths) {
    const results = {};
    
    for (const imagePath of imagePaths) {
      try {
        const filename = path.basename(imagePath, path.extname(imagePath));
        results[filename] = await this.imageToDataURI(imagePath);
      } catch (error) {
        console.error(`⚠️ Skipping image ${imagePath}:`, error.message);
      }
    }
    
    return results;
  }

  /**
   * Get logo Data URI (specific for BULSU logo)
   * @returns {Promise<string>} BULSU logo Data URI
   */
  async getBULSULogoURI() {
    const logoPaths = [
      path.join(__dirname, '../templates/logo/URI/bulsulogo.uri'),
      path.join(__dirname, '../templates/bulsulogo.png'),
      path.join(__dirname, '../assets/bulsulogo.png'),
      path.join(__dirname, '../../src/assets/bulsulogo.png')
    ];

    for (const logoPath of logoPaths) {
      try {
        return await this.imageToDataURI(logoPath);
      } catch (error) {
        console.log(`⚠️ Logo not found at ${logoPath}`);
      }
    }

    // Fallback: create a simple placeholder
    console.warn('⚠️ BULSU logo not found, using placeholder');
    return this.createPlaceholderLogo();
  }

  /**
   * Create a placeholder logo as Data URI
   * @returns {string} Placeholder logo Data URI
   */
  createPlaceholderLogo() {
    // Simple SVG placeholder logo
    const svg = `
      <svg width="100" height="100" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#f0f0f0" stroke="#ccc"/>
        <text x="50" y="50" text-anchor="middle" dy=".3em" font-family="Arial" font-size="12" fill="#666">
          LOGO
        </text>
      </svg>
    `;
    
    const base64 = Buffer.from(svg).toString('base64');
    return `data:image/svg+xml;base64,${base64}`;
  }

  /**
   * Process HTML content and replace image placeholders with Data URIs in src attributes
   * @param {string} htmlContent - HTML content with image placeholders
   * @param {Object} imageURIs - Object with image name as key and Data URI as value
   * @returns {string} HTML content with Data URIs in src attributes
   */
  processImagePlaceholders(htmlContent, imageURIs = {}) {
    let processedHTML = htmlContent;
    
    // Method 1: Replace {img.imageName} in src attributes
    const srcPlaceholderRegex = /src\s*=\s*["']?\{img\.([^}]+)\}["']?/gi;
    processedHTML = processedHTML.replace(srcPlaceholderRegex, (match, imageName) => {
      const dataURI = imageURIs[imageName.toLowerCase()] || imageURIs.bulsulogo || this.createPlaceholderLogo();
      return `src="${dataURI}"`;
    });

    // Method 2: Replace {img.imageName} as standalone placeholders
    const imagePlaceholderRegex = /\{img\.([^}]+)\}/gi;
    processedHTML = processedHTML.replace(imagePlaceholderRegex, (match, imageName) => {
      const dataURI = imageURIs[imageName.toLowerCase()] || imageURIs.bulsulogo || this.createPlaceholderLogo();
      return dataURI;
    });

    // Method 3: Look for img tags without src and add placeholder images
    const imgTagRegex = /<img[^>]*(?<!src\s*=)[^>]*>/gi;
    processedHTML = processedHTML.replace(imgTagRegex, (match) => {
      if (!match.includes('src=')) {
        const placeholderURI = imageURIs.bulsulogo || this.createPlaceholderLogo();
        return match.replace('<img', `<img src="${placeholderURI}"`);
      }
      return match;
    });

    return processedHTML;
  }

  /**
   * Get available images in the templates directory
   * @returns {Promise<Array>} Array of available image files
   */
  async getAvailableImages() {
    const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'];
    const images = [];
    
    try {
      // Check templates directory
      const templatesDir = path.join(__dirname, '../templates');
      const entries = await fs.readdir(templatesDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isFile() && imageExtensions.includes(path.extname(entry.name).toLowerCase())) {
          images.push({
            name: path.basename(entry.name, path.extname(entry.name)),
            path: path.join(templatesDir, entry.name),
            filename: entry.name
          });
        }
      }
      
      // Check assets directory
      const assetsDir = path.join(__dirname, '../../src/assets');
      try {
        const assetEntries = await fs.readdir(assetsDir, { withFileTypes: true });
        
        for (const entry of assetEntries) {
          if (entry.isFile() && imageExtensions.includes(path.extname(entry.name).toLowerCase())) {
            images.push({
              name: path.basename(entry.name, path.extname(entry.name)),
              path: path.join(assetsDir, entry.name),
              filename: entry.name
            });
          }
        }
      } catch (error) {
        console.log('⚠️ Assets directory not found');
      }
      
    } catch (error) {
      console.error('❌ Error scanning for images:', error);
    }
    
    return images;
  }
}

module.exports = new ImageConverter();
