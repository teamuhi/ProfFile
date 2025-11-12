/**
 * LoopingGroupProcessor - Handles dynamic looping group configuration
 * Separates looping fields from regular fields and creates group configurations
 */

class LoopingGroupProcessor {
  /**
   * Process extraction result to separate looping groups from regular placeholders
   * @param {Object} extractionResult - Result from PlaceholderExtractor.extract()
   * @param {Array} formattedPlaceholders - Formatted placeholders from templateService
   * @returns {Object} Separated placeholders and looping groups
   */
  static separateLoopingGroups(extractionResult, formattedPlaceholders) {
    const loopingGroups = [];
    const regularPlaceholders = {};
    const loopingFieldNames = new Set();

    // Collect all field names that belong to looping structures
    if (extractionResult.loopingStructures && extractionResult.loopingStructures.length > 0) {
      extractionResult.loopingStructures.forEach(loop => {
        loop.fields.forEach(field => {
          loopingFieldNames.add(field);
        });
      });
    }

    // Create looping group configurations
    if (extractionResult.loopingStructures && extractionResult.loopingStructures.length > 0) {
      extractionResult.loopingStructures.forEach(loop => {
        const loopingGroup = {
          id: loop.name,
          name: loop.name,
          displayName: this.formatDisplayName(loop.name),
          maxRows: 0, // Default: unlimited (0 = no limit)
          fields: loop.fields.map(fieldName => {
            // Find the formatted placeholder for this field
            const placeholder = formattedPlaceholders.find(p => p.name === fieldName);
            
            return {
              name: fieldName,
              displayName: this.formatDisplayName(fieldName),
              dataType: placeholder ? placeholder.dataType : this.inferDataType(fieldName),
              isRequired: true,
              type: 'input'
            };
          })
        };

        loopingGroups.push(loopingGroup);
        console.log(`🔄 Created looping group: ${loop.name} with ${loopingGroup.fields.length} fields`);
      });
    }

    // Separate regular placeholders (non-looping)
    formattedPlaceholders.forEach(placeholder => {
      if (!loopingFieldNames.has(placeholder.name)) {
        regularPlaceholders[placeholder.name] = {
          type: placeholder.type,
          dataType: placeholder.dataType || 'text',
          isRequired: placeholder.isRequired !== false,
          autofillKey: placeholder.autofillKey
        };
      }
    });

    return {
      regularPlaceholders,
      loopingGroups,
      loopingFieldNames: Array.from(loopingFieldNames)
    };
  }

  /**
   * Format field name to display name
   * Converts: cellA → Cell A, firstName → First Name
   * @param {string} fieldName - Field name to format
   * @returns {string} Formatted display name
   */
  static formatDisplayName(fieldName) {
    // Handle camelCase: firstName → First Name
    const camelCaseFormatted = fieldName
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();

    if (camelCaseFormatted.length > 0) {
      return camelCaseFormatted;
    }

    // Handle snake_case: first_name → First Name
    const snakeCaseFormatted = fieldName
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    if (snakeCaseFormatted.length > 0) {
      return snakeCaseFormatted;
    }

    // Fallback: capitalize first letter
    return fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
  }

  /**
   * Infer data type from field name
   * @param {string} fieldName - Field name
   * @returns {string} Inferred data type
   */
  static inferDataType(fieldName) {
    const lowerName = fieldName.toLowerCase();

    if (lowerName.includes('email')) return 'email';
    if (lowerName.includes('phone') || lowerName.includes('mobile')) return 'tel';
    if (lowerName.includes('price') || lowerName.includes('cost') || lowerName.includes('amount')) return 'number';
    if (lowerName.includes('date') || lowerName.includes('birth')) return 'date';
    if (lowerName.includes('url') || lowerName.includes('website')) return 'url';
    if (lowerName.includes('description') || lowerName.includes('notes') || lowerName.includes('comments')) return 'textarea';

    return 'text';
  }

  /**
   * Validate looping group configuration
   * @param {Object} loopingGroup - Looping group to validate
   * @returns {Object} Validation result with errors array
   */
  static validateLoopingGroup(loopingGroup) {
    const errors = [];

    // Validate group ID
    if (!loopingGroup.id || typeof loopingGroup.id !== 'string') {
      errors.push('Group ID is required and must be a string');
    }

    // Validate display name
    if (!loopingGroup.displayName || typeof loopingGroup.displayName !== 'string') {
      errors.push('Display name is required and must be a string');
    } else if (loopingGroup.displayName.length > 100) {
      errors.push('Display name must be less than 100 characters');
    }

    // Validate max rows
    if (typeof loopingGroup.maxRows !== 'number' || loopingGroup.maxRows < 0) {
      errors.push('Max rows must be a non-negative number (0 = unlimited)');
    }

    // Validate fields
    if (!Array.isArray(loopingGroup.fields) || loopingGroup.fields.length === 0) {
      errors.push('Looping group must have at least one field');
    } else {
      loopingGroup.fields.forEach((field, index) => {
        if (!field.name || typeof field.name !== 'string') {
          errors.push(`Field ${index}: name is required and must be a string`);
        }
        if (!field.displayName || typeof field.displayName !== 'string') {
          errors.push(`Field ${index}: display name is required and must be a string`);
        } else if (field.displayName.length > 50) {
          errors.push(`Field ${index}: display name must be less than 50 characters`);
        }
        if (!field.dataType || typeof field.dataType !== 'string') {
          errors.push(`Field ${index}: data type is required and must be a string`);
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate user input data against looping group configuration
   * @param {Array} rowData - Array of row objects from user
   * @param {Object} loopingGroup - Looping group configuration
   * @returns {Object} Validation result with errors array
   */
  static validateUserData(rowData, loopingGroup) {
    const errors = [];

    // Check if data is array
    if (!Array.isArray(rowData)) {
      errors.push(`${loopingGroup.displayName}: Data must be an array`);
      return { isValid: false, errors };
    }

    // Check row limit
    if (loopingGroup.maxRows > 0 && rowData.length > loopingGroup.maxRows) {
      errors.push(`${loopingGroup.displayName}: Maximum ${loopingGroup.maxRows} rows allowed, got ${rowData.length}`);
    }

    // Check minimum rows
    if (rowData.length === 0) {
      errors.push(`${loopingGroup.displayName}: At least one row is required`);
    }

    // Validate each row
    rowData.forEach((row, rowIndex) => {
      if (typeof row !== 'object' || row === null) {
        errors.push(`${loopingGroup.displayName} Row ${rowIndex + 1}: Row must be an object`);
        return;
      }

      loopingGroup.fields.forEach(field => {
        const value = row[field.name];

        // Check required fields
        if (field.isRequired && (value === undefined || value === null || value === '')) {
          errors.push(`${loopingGroup.displayName} Row ${rowIndex + 1}, ${field.displayName}: This field is required`);
        }

        // Validate data type
        if (value !== undefined && value !== null && value !== '') {
          const typeError = this.validateDataType(value, field.dataType, field.displayName, rowIndex + 1, loopingGroup.displayName);
          if (typeError) {
            errors.push(typeError);
          }
        }
      });
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate individual field value against data type
   * @param {*} value - Value to validate
   * @param {string} dataType - Expected data type
   * @param {string} fieldName - Field display name
   * @param {number} rowIndex - Row number (1-based)
   * @param {string} groupName - Group display name
   * @returns {string|null} Error message or null if valid
   */
  static validateDataType(value, dataType, fieldName, rowIndex, groupName) {
    const stringValue = String(value).trim();

    switch (dataType) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(stringValue)) {
          return `${groupName} Row ${rowIndex}, ${fieldName}: Invalid email format`;
        }
        break;

      case 'tel':
      case 'phone':
        const phoneRegex = /^[\d\s\-\+\(\)]+$/;
        if (!phoneRegex.test(stringValue)) {
          return `${groupName} Row ${rowIndex}, ${fieldName}: Invalid phone format`;
        }
        break;

      case 'number':
        if (isNaN(parseFloat(stringValue))) {
          return `${groupName} Row ${rowIndex}, ${fieldName}: Must be a valid number`;
        }
        break;

      case 'date':
        const dateValue = new Date(stringValue);
        if (isNaN(dateValue.getTime())) {
          return `${groupName} Row ${rowIndex}, ${fieldName}: Invalid date format`;
        }
        break;

      case 'url':
        try {
          new URL(stringValue);
        } catch (e) {
          return `${groupName} Row ${rowIndex}, ${fieldName}: Invalid URL format`;
        }
        break;

      case 'text':
      case 'textarea':
      default:
        // Text types accept any string
        break;
    }

    return null;
  }

  /**
   * Transform user data for template filling
   * Ensures data matches looping group structure
   * @param {Object} userData - User submitted data
   * @param {Array} loopingGroups - Looping group configurations
   * @returns {Object} Transformed data ready for template
   */
  static transformUserData(userData, loopingGroups) {
    const transformed = { ...userData };

    loopingGroups.forEach(group => {
      if (userData[group.name]) {
        // Ensure it's an array
        const data = Array.isArray(userData[group.name]) ? userData[group.name] : [userData[group.name]];

        // Transform each row
        transformed[group.name] = data.map((row, index) => {
          const transformedRow = { ...row, index };

          // Add index for template rendering
          group.fields.forEach(field => {
            if (field.dataType === 'number' && row[field.name]) {
              transformedRow[field.name] = parseFloat(row[field.name]);
            } else if (field.dataType === 'date' && row[field.name]) {
              transformedRow[field.name] = new Date(row[field.name]).toLocaleDateString();
            }
          });

          return transformedRow;
        });
      }
    });

    return transformed;
  }

  /**
   * Create template data structure for preview
   * @param {Array} loopingGroups - Looping group configurations
   * @returns {Object} Sample data structure
   */
  static createSampleData(loopingGroups) {
    const sample = {};

    loopingGroups.forEach(group => {
      sample[group.name] = [
        // Create one sample row with placeholder values
        group.fields.reduce((row, field) => {
          row[field.name] = `Sample ${field.displayName}`;
          return row;
        }, {})
      ];
    });

    return sample;
  }
}

module.exports = LoopingGroupProcessor;
