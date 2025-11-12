const { TemplateHandler } = require('easy-template-x');
const mammoth = require('mammoth');

class PlaceholderExtractor {
  /**
   * Extract placeholders from DOCX template using multiple methods
   * Detects simple placeholders, looping structures, and nested content
   * @param {Buffer} buffer - DOCX file buffer
   * @returns {Promise<Object>} Object containing placeholders, loops, and metadata
   */
  static async extract(buffer) {
    try {
      console.log('🔍 Starting comprehensive placeholder extraction...');
      
      const allPlaceholders = new Set();
      const loopingStructures = new Map(); // Track loop arrays and their fields
      const extractionResults = {
        easyTemplateX: { success: false, placeholders: [], error: null },
        mammoth: { success: false, placeholders: [], loopingStructures: [], error: null }
      };

      // Method 1: easy-template-x extraction
      try {
        console.log('📝 Method 1: Extracting with easy-template-x...');
        const handler = new TemplateHandler();
        const tags = await handler.getTags(buffer);
        
        const easyTemplateXPlaceholders = Array.isArray(tags) ? tags : [];

        extractionResults.easyTemplateX = {
          success: true,
          placeholders: easyTemplateXPlaceholders,
          error: null
        };

        console.log(`✅ easy-template-x found ${easyTemplateXPlaceholders.length} placeholders:`, easyTemplateXPlaceholders);

      } catch (easyTemplateXError) {
        extractionResults.easyTemplateX = {
          success: false,
          placeholders: [],
          error: easyTemplateXError.message
        };
        console.warn('⚠️ easy-template-x extraction failed:', easyTemplateXError.message);
      }

      // Method 2: Mammoth extraction with enhanced looping detection
      try {
        console.log('📝 Method 2: Extracting with Mammoth (fallback)...');
        const result = await mammoth.extractRawText({ buffer });
        const text = result.value;
        
        const mammothPlaceholders = [];
        const detectedLoops = [];
        
        // Enhanced regex patterns for different placeholder types
        const simpleRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;           // Simple: {Name}
        const loopStartRegex = /\{#([a-zA-Z_][a-zA-Z0-9_]*)\}/g;       // Loop start: {#Beers}
        const loopEndRegex = /\{\/([a-zA-Z_][a-zA-Z0-9_]*)\}/g;        // Loop end: {/Beers}
        const nestedRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}\/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g; // Nested: {Brand}/{Price}

        let match;

        // Extract simple placeholders
        while ((match = simpleRegex.exec(text)) !== null) {
          const placeholder = match[1].trim();
          if (!mammothPlaceholders.includes(placeholder)) {
            mammothPlaceholders.push(placeholder);
          }
        }

        // Detect looping structures
        const loopStarts = new Map();
        while ((match = loopStartRegex.exec(text)) !== null) {
          const loopName = match[1].trim();
          loopStarts.set(loopName, match.index);
        }

        // Match loop starts with ends and extract fields
        while ((match = loopEndRegex.exec(text)) !== null) {
          const loopName = match[1].trim();
          if (loopStarts.has(loopName)) {
            const startIdx = loopStarts.get(loopName);
            const endIdx = match.index;
            const loopContent = text.substring(startIdx, endIdx);
            
            // Extract fields within this loop
            const fieldRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
            const fields = [];
            let fieldMatch;
            while ((fieldMatch = fieldRegex.exec(loopContent)) !== null) {
              const field = fieldMatch[1].trim();
              if (field !== loopName && !field.startsWith('#') && !field.startsWith('/') && !fields.includes(field)) {
                fields.push(field);
              }
            }

            detectedLoops.push({
              name: loopName,
              fields: fields,
              startIndex: startIdx,
              endIndex: endIdx
            });

            loopingStructures.set(loopName, fields);
            console.log(`   🔄 Detected loop: {#${loopName}} with fields: [${fields.join(', ')}]`);
          }
        }

        extractionResults.mammoth = {
          success: true,
          placeholders: mammothPlaceholders,
          loopingStructures: detectedLoops,
          error: null
        };

        console.log(`✅ Mammoth found ${mammothPlaceholders.length} placeholders and ${detectedLoops.length} looping structures`);

      } catch (mammothError) {
        extractionResults.mammoth = {
          success: false,
          placeholders: [],
          loopingStructures: [],
          error: mammothError.message
        };
        console.warn('⚠️ Mammoth extraction failed:', mammothError.message);
      }

      // Combine results from both methods
      console.log('🔄 Combining results from both extraction methods...');
      
      // Add all placeholders from both methods to the Set
      extractionResults.easyTemplateX.placeholders.forEach(p => allPlaceholders.add(p));
      extractionResults.mammoth.placeholders.forEach(p => allPlaceholders.add(p));

      const finalPlaceholders = Array.from(allPlaceholders).sort();

      // Log comparison results
      console.log('📊 Extraction Results Summary:');
      console.log(`   easy-template-x: ${extractionResults.easyTemplateX.success ? '✅' : '❌'} - ${extractionResults.easyTemplateX.placeholders.length} placeholders`);
      console.log(`   Mammoth: ${extractionResults.mammoth.success ? '✅' : '❌'} - ${extractionResults.mammoth.placeholders.length} placeholders`);
      console.log(`   Looping Structures: ${extractionResults.mammoth.loopingStructures.length} detected`);
      console.log(`   Combined: ${finalPlaceholders.length} unique placeholders`);
      
      if (extractionResults.easyTemplateX.placeholders.length !== extractionResults.mammoth.placeholders.length) {
        console.log('⚠️ Different placeholder counts detected:');
        console.log('   easy-template-x only:', extractionResults.easyTemplateX.placeholders.filter(p => !extractionResults.mammoth.placeholders.includes(p)));
        console.log('   Mammoth only:', extractionResults.mammoth.placeholders.filter(p => !extractionResults.easyTemplateX.placeholders.includes(p)));
      }

      if (finalPlaceholders.length === 0) {
        throw new Error('No placeholders found in document using either extraction method');
      }

      console.log(`✅ Final result: ${finalPlaceholders.length} unique placeholders extracted`);
      
      // Return enhanced result object with looping metadata
      return {
        placeholders: finalPlaceholders,
        loopingStructures: extractionResults.mammoth.loopingStructures,
        extractionDetails: extractionResults
      };

    } catch (error) {
      console.error('❌ Placeholder extraction error:', error);
      throw new Error('Failed to extract placeholders from document: ' + error.message);
    }
  }

  /**
   * Analyze extracted placeholders and looping structures to suggest data requirements
   * @param {Object} extractionResult - Result from extract() method
   * @returns {Object} Data requirements and structure suggestions
   */
  static analyzeDataRequirements(extractionResult) {
    const requirements = {
      simpleFields: [],
      loopingArrays: [],
      suggestedDataStructure: {}
    };

    const { placeholders, loopingStructures } = extractionResult;
    const loopNames = new Set(loopingStructures.map(l => l.name));

    // Categorize placeholders
    placeholders.forEach(p => {
      if (loopNames.has(p)) {
        requirements.loopingArrays.push(p);
        // Create suggested structure for this loop
        const loopDef = loopingStructures.find(l => l.name === p);
        requirements.suggestedDataStructure[p] = loopDef.fields.map(f => ({ [f]: 'value' }));
      } else {
        requirements.simpleFields.push(p);
        requirements.suggestedDataStructure[p] = 'value';
      }
    });

    console.log('📋 Data Requirements Analysis:');
    console.log(`   Simple Fields: ${requirements.simpleFields.join(', ') || 'None'}`);
    console.log(`   Looping Arrays: ${requirements.loopingArrays.join(', ') || 'None'}`);
    
    return requirements;
  }

  /**
   * Categorize placeholders into groups for dynamic tables
   * Detects fields that should be grouped together in dynamic tables
   * @param {Array} placeholders - Array of placeholder names
   * @param {Array} loopingStructures - Array of detected loop structures
   * @returns {Object} Categorized fields with table groups
   */
  static categorizeTableGroups(placeholders, loopingStructures) {
    const categorized = {
      regularFields: [],
      tableGroups: []
    };

    const fieldsInLoops = new Set();
    
    // Process each loop structure as a potential table group
    loopingStructures.forEach(loop => {
      // Mark all fields in this loop
      loop.fields.forEach(field => fieldsInLoops.add(field));
      
      categorized.tableGroups.push({
        groupName: loop.name,
        fields: loop.fields.map(field => ({
          name: field,
          dataType: 'text', // Will be configured by admin later
          label: field,
          isRequired: false
        })),
        minRows: 1,
        maxRows: 10,
        isTable: true
      });
    });

    // Regular fields are those not in any loop
    placeholders.forEach(placeholder => {
      if (!fieldsInLoops.has(placeholder)) {
        // Check if it's a loop name itself (like {#Beers} marker)
        const isLoopMarker = loopingStructures.some(loop => loop.name === placeholder);
        if (!isLoopMarker) {
          categorized.regularFields.push(placeholder);
        }
      }
    });

    console.log('📊 Table Group Categorization:');
    console.log(`   Regular Fields: ${categorized.regularFields.length}`);
    console.log(`   Table Groups: ${categorized.tableGroups.length}`);
    categorized.tableGroups.forEach(group => {
      console.log(`      - ${group.groupName}: [${group.fields.map(f => f.name).join(', ')}]`);
    });
    
    return categorized;
  }
}

module.exports = PlaceholderExtractor;
