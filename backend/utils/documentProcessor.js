const { TemplateHandler } = require('easy-template-x');

class DocumentProcessor {
  /**
   * Fill template using easy-template-x with support for loops and complex data
   * @param {Buffer} templateBuffer - DOCX template buffer
   * @param {Object} data - Data to fill template with (supports nested objects and arrays)
   * @returns {Promise<Buffer>} Filled document buffer
   */
  static async fillTemplate(templateBuffer, data) {
    try {
      console.log('🔄 Processing template with easy-template-x...');
      console.log('📥 Input data:', JSON.stringify(data, null, 2));
      
      // Process nested data structures and arrays
      const processedData = this.processData(data);
      
      console.log('📤 Processed data being sent to easy-template-x:', JSON.stringify(processedData, null, 2));
      
      // Create template handler
      const handler = new TemplateHandler();
      
      // Process the template with data
      const outputBuffer = await handler.process(templateBuffer, processedData);
      
      console.log('✅ Template processed successfully');
      return outputBuffer;

    } catch (error) {
      console.error('❌ Document processing error:', error);
      console.error('Error stack:', error.stack);
      throw new Error('Failed to process document template: ' + error.message);
    }
  }

  /**
   * Process data for template rendering
   * Handles dates, date ranges, arrays for looping, and nested objects
   * @param {Object} data - Raw data object
   * @returns {Object} Processed data ready for templating
   */
  static processData(data) {
    const processed = {};
    
    for (const [key, value] of Object.entries(data)) {
      processed[key] = this.processValue(value, key);
    }

    console.log('📊 Processed data structure for easy-template-x:', JSON.stringify(processed, null, 2));
    return processed;
  }

  /**
   * Process individual values based on their type
   * @param {*} value - Value to process
   * @param {string} key - Key name (used for context)
   * @returns {*} Processed value
   */
  static processValue(value, key) {
    // Handle null/undefined
    if (value === null || value === undefined) {
      return '';
    }

    // Handle arrays (for looping in templates)
    // Arrays should be passed as-is for easy-template-x to loop over
    if (Array.isArray(value)) {
      console.log(`🔄 Processing array "${key}" with ${value.length} items for looping`);
      return value.map((item, index) => {
        if (typeof item === 'object' && item !== null) {
          // Process each object in the array
          const processedItem = {};
          for (const [itemKey, itemValue] of Object.entries(item)) {
            processedItem[itemKey] = this.processValue(itemValue, `${key}[${index}].${itemKey}`);
          }
          return processedItem;
        }
        // Return primitive values as-is
        return item;
      });
    }

    // Handle date range objects
    if (value && typeof value === 'object' && value.start && value.end) {
      const startDate = new Date(value.start).toLocaleDateString();
      const endDate = new Date(value.end).toLocaleDateString();
      return `${startDate} - ${endDate}`;
    }

    // Handle Date objects
    if (value instanceof Date) {
      return value.toLocaleDateString();
    }

    // Handle date strings
    if (typeof value === 'string' && !isNaN(Date.parse(value)) && key.toLowerCase().includes('date')) {
      return new Date(value).toLocaleDateString();
    }

    // Handle nested objects (recursively process)
    if (typeof value === 'object' && !Array.isArray(value)) {
      const processed = {};
      for (const [objKey, objValue] of Object.entries(value)) {
        processed[objKey] = this.processValue(objValue, `${key}.${objKey}`);
      }
      return processed;
    }

    // Return primitive values as-is
    return value;
  }

  /**
   * Extract tags/placeholders from template
   * @param {Buffer} templateBuffer - DOCX template buffer
   * @returns {Promise<Array>} Array of placeholder names
   */
  static async extractTags(templateBuffer) {
    try {
      const handler = new TemplateHandler();
      const tags = await handler.getTags(templateBuffer);
      return tags || [];
    } catch (error) {
      console.error('Error extracting tags:', error);
      return [];
    }
  }
}

module.exports = DocumentProcessor;


