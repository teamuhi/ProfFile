/**
 * LoopingDataProcessor - Handles dynamic data structures for easy-template-x
 * Supports table rows, lists, and repetitive items with looping
 */

class LoopingDataProcessor {
  /**
   * Transform flat data into nested structure for looping
   * Example: transforms user-provided data into format suitable for easy-template-x loops
   * 
   * @param {Object} data - Raw data object
   * @returns {Object} Transformed data with loop-ready structures
   */
  static transformForLooping(data) {
    const transformed = {};

    for (const [key, value] of Object.entries(data)) {
      // Check if this is a looping structure (array of objects)
      if (Array.isArray(value) && value.length > 0) {
        // Process array items for looping
        transformed[key] = this.processLoopArray(value, key);
      } else {
        // Keep non-array values as-is
        transformed[key] = value;
      }
    }

    return transformed;
  }

  /**
   * Process array items for looping in templates
   * Ensures all items have consistent structure
   * 
   * @param {Array} items - Array of items to loop
   * @param {string} arrayName - Name of the array (for logging)
   * @returns {Array} Processed items ready for looping
   */
  static processLoopArray(items, arrayName) {
    return items.map((item, index) => {
      if (typeof item === 'object' && item !== null) {
        // Process object items recursively
        return this.processLoopItem(item, index);
      } else {
        // Wrap primitive values in object
        return { value: item, index };
      }
    });
  }

  /**
   * Process individual loop item
   * Handles dates, nested objects, and formatting
   * 
   * @param {Object} item - Item to process
   * @param {number} index - Item index
   * @returns {Object} Processed item
   */
  static processLoopItem(item, index) {
    const processed = { ...item, index };

    for (const [key, value] of Object.entries(processed)) {
      if (key === 'index') continue; // Skip index field

      // Handle Date objects
      if (value instanceof Date) {
        processed[key] = value.toLocaleDateString();
      }
      // Handle date strings
      else if (typeof value === 'string' && !isNaN(Date.parse(value)) && key.toLowerCase().includes('date')) {
        processed[key] = new Date(value).toLocaleDateString();
      }
      // Handle date range objects
      else if (value && typeof value === 'object' && value.start && value.end) {
        const startDate = new Date(value.start).toLocaleDateString();
        const endDate = new Date(value.end).toLocaleDateString();
        processed[key] = `${startDate} - ${endDate}`;
      }
      // Handle nested arrays (for nested loops)
      else if (Array.isArray(value)) {
        processed[key] = this.processLoopArray(value, key);
      }
      // Handle nested objects
      else if (typeof value === 'object' && value !== null) {
        processed[key] = this.processLoopItem(value, index);
      }
    }

    return processed;
  }

  /**
   * Create table row data structure for easy-template-x
   * Useful for generating dynamic table rows
   * 
   * @param {Array} rows - Array of row data objects
   * @param {Array} columnNames - Column names for the table
   * @returns {Object} Structured data for table looping
   */
  static createTableData(rows, columnNames = null) {
    if (!Array.isArray(rows)) {
      throw new Error('Rows must be an array');
    }

    // If no column names provided, extract from first row
    if (!columnNames && rows.length > 0) {
      columnNames = Object.keys(rows[0]);
    }

    return {
      rows: this.processLoopArray(rows, 'tableRows'),
      columnNames: columnNames || [],
      rowCount: rows.length
    };
  }

  /**
   * Create list data structure for easy-template-x
   * Useful for generating dynamic lists
   * 
   * @param {Array} items - Array of list items
   * @param {string} itemKey - Key name for each item in template (default: 'item')
   * @returns {Object} Structured data for list looping
   */
  static createListData(items, itemKey = 'item') {
    if (!Array.isArray(items)) {
      throw new Error('Items must be an array');
    }

    return {
      [itemKey]: this.processLoopArray(items, itemKey),
      itemCount: items.length
    };
  }

  /**
   * Create nested structure for complex hierarchical data
   * Example: departments with employees, projects with tasks
   * 
   * @param {Array} parentItems - Parent level items
   * @param {string} childKey - Key name for child items
   * @returns {Array} Processed nested structure
   */
  static createNestedStructure(parentItems, childKey = 'children') {
    return parentItems.map((parent, index) => {
      const processed = this.processLoopItem(parent, index);

      // Process child items if they exist
      if (processed[childKey] && Array.isArray(processed[childKey])) {
        processed[childKey] = this.processLoopArray(processed[childKey], childKey);
      }

      return processed;
    });
  }

  /**
   * Validate data structure for looping compatibility
   * Checks for common issues that might cause template processing errors
   * 
   * @param {Object} data - Data to validate
   * @returns {Object} Validation result with issues array
   */
  static validateLoopingData(data) {
    const issues = [];

    for (const [key, value] of Object.entries(data)) {
      // Check for empty arrays
      if (Array.isArray(value) && value.length === 0) {
        issues.push(`Warning: Array '${key}' is empty - no items will be generated`);
      }

      // Check for inconsistent object structures in arrays
      if (Array.isArray(value) && value.length > 1) {
        const firstKeys = typeof value[0] === 'object' ? Object.keys(value[0]) : [];
        for (let i = 1; i < value.length; i++) {
          if (typeof value[i] === 'object') {
            const currentKeys = Object.keys(value[i]);
            if (JSON.stringify(firstKeys.sort()) !== JSON.stringify(currentKeys.sort())) {
              issues.push(`Warning: Array '${key}' has inconsistent object structures`);
              break;
            }
          }
        }
      }

      // Check for null/undefined values
      if (value === null || value === undefined) {
        issues.push(`Warning: Field '${key}' is null or undefined`);
      }
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * Merge multiple data sources into single structure
   * Useful when combining data from different sources
   * 
   * @param {...Object} dataSources - Multiple data objects to merge
   * @returns {Object} Merged data structure
   */
  static mergeDataSources(...dataSources) {
    const merged = {};

    for (const source of dataSources) {
      if (typeof source === 'object' && source !== null) {
        Object.assign(merged, source);
      }
    }

    return this.transformForLooping(merged);
  }
}

module.exports = LoopingDataProcessor;
