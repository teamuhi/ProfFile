const { getFirestore, getStorage } = require('../config/firebase');
const { Timestamp, FieldValue } = require('firebase-admin/firestore');
const mammoth = require('mammoth');
const fs = require('fs').promises;
const path = require('path');
const { randomUUID } = require('crypto');
const imageConverter = require('../utils/imageConverter');
const { Document, Packer, Paragraph, TextRun } = require('docx');

// Import new style-preserving utilities
const PlaceholderExtractor = require('../utils/placeholderExtractor');
const DocumentProcessor = require('../utils/documentProcessor');
const PDFConverter = require('../utils/pdfConverter');
const LoopingDataProcessor = require('../utils/loopingDataProcessor');

// Define constants for autofill, address, and derived fields
const AUTOFILL_FIELD_NAMES = [
  'birthdate', 'campus', 'civilstatus', 'contactnumber', 'department', 'email',
  'emergencycontactname', 'emergencycontactnumber', 'employeeid', 'employementstatus',
  'firstname', 'lastname', 'middlename', 'nationality', 'placeofbirth', 'sex'
];

const ADDRESS_FIELD_NAMES = [
  'address', 'barangay', 'city', 'housenumber', 'province', 'region', 'street', 'zipcode'
];

const DERIVED_FIELD_NAMES = [
  'surnamefirstfullname', 'firstnamefullname'
];

// Combine all valid autofill-related fields for error messages
const ALL_AUTOFILL_RELATED_FIELDS = [
  ...AUTOFILL_FIELD_NAMES,
  ...ADDRESS_FIELD_NAMES,
  ...DERIVED_FIELD_NAMES
];

class TemplateService {
  constructor() {
    this.db = null;
    this.templatesCollection = null;
    this.templateFieldsCollection = null;
    this.storage = null;
  }

  /**
   * Initialize Firebase services
   */
  initializeFirebase() {
    if (!this.db) {
      this.db = getFirestore();
      this.templatesCollection = this.db.collection('templates');
      this.templateFieldsCollection = this.db.collection('templateFields');
      this.storage = getStorage();
    }
  }

  /**
   * Check if a user is an admin (can edit templates)
   * @param {string} userId - User ID to check
   * @returns {Promise<boolean>} True if user is admin or super admin
   */
  async isAdmin(userId) {
    try {
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      return userData?.role === 'admin' || userData?.role === 'sadmin';
    } catch (error) {
      console.error('❌ Error checking user role:', error);
      return false;
    }
  }

  /**
   * Verify that user is admin (throws error if not)
   * Templates have no ownership - any admin can edit any template
   * @param {string} userId - User ID to verify
   * @throws {Error} If user is not an admin
   */
  async verifyAdminAccess(userId) {
    const isUserAdmin = await this.isAdmin(userId);
    if (!isUserAdmin) {
      throw new Error('Unauthorized: Only admins can create or edit templates');
    }
  }

  /**
   * Upload and analyze a DOCX template
   * @param {Object} file - Uploaded DOCX file
   * @param {string} userId - Admin user ID
   * @param {Object} templateData - Basic template information
   * @returns {Promise<Object>} Analysis results
   */
  async uploadAndAnalyzeTemplate(file, userId, templateData) {
    try {
      this.initializeFirebase();
      console.log('📄 Starting DOCX template validation...');
      
      // Generate unique template ID
      const templateId = randomUUID();
      
      // 🟢 STEP 1: Validate DOCX and check for placeholders using new style-preserving method
      console.log('📝 Step 1: Validating DOCX and checking for placeholders...');
      
      // Use new PlaceholderExtractor for better placeholder detection
      const extractionResult = await PlaceholderExtractor.extract(file.buffer);
      const foundPlaceholders = extractionResult.placeholders;
      const loopingStructures = extractionResult.loopingStructures;
      
      console.log(`🔍 Found ${foundPlaceholders.length} placeholders in DOCX:`, foundPlaceholders);
      if (loopingStructures && loopingStructures.length > 0) {
        console.log(`🔄 Detected ${loopingStructures.length} looping structures:`, loopingStructures);
      }
      
      // Validate that foundPlaceholders is an array
      if (!Array.isArray(foundPlaceholders)) {
        throw new Error('Invalid placeholder extraction result: expected array of placeholders');
      }
      
      // Convert to the expected format and validate autofill fields
      const formattedPlaceholders = foundPlaceholders.map(placeholder => {
        const typeResult = this.determinePlaceholderType(placeholder);
        
        // Check for invalid autofill fields
        if (typeof typeResult === 'object' && typeResult.type === 'invalid_autofill') {
          throw new Error(
            `Error Generating Template: ${placeholder} is not a valid autofill field. ` +
            `Fields available are: ${ALL_AUTOFILL_RELATED_FIELDS.join(', ')}.`
          );
        }
        
        // Handle autofill, address, and derived types
        if (typeof typeResult === 'object') {
          return {
            fullMatch: `{${placeholder}}`,
            name: placeholder,
            type: typeResult.type,
            autofillKey: typeResult.autofillKey
          };
        }
        
        // Handle regular types
        return {
          fullMatch: `{${placeholder}}`,
          name: placeholder,
          type: typeResult
        };
      });
      
      console.log('✅ Step 1: DOCX placeholder extraction completed');
      
      // Reject if no placeholders found
      if (formattedPlaceholders.length === 0) {
        throw new Error('No placeholders found in DOCX. Please ensure your document contains placeholders in the format {placeholderName}');
      }
      
      // 🟣 SAVE ORIGINAL DOCX to Firebase Storage with version number
      console.log('💾 Saving DOCX to Firebase Storage...');
      const bucket = this.storage.bucket();
      const version = 1; // First version
      console.log(`📝 Creating FIRST version of template: version = ${version}`);
      const docxStoragePath = `templates/${templateId}/${version}.docx`;
      console.log(`📂 Storage path: ${docxStoragePath}`);
      const docxFile = bucket.file(docxStoragePath);
      
      await docxFile.save(file.buffer, {
        metadata: {
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          metadata: {
            templateId,
            version: version,
            uploadedBy: userId,
            originalName: file.originalname
          }
        }
      });
      
      // Get DOCX download URL
      const [docxUrl] = await docxFile.getSignedUrl({
        action: 'read',
        expires: Date.now() + 365 * 24 * 60 * 60 * 1000 // 1 year
      });
      
      console.log('✅ DOCX saved to Firebase Storage');
      
      // Convert placeholders to MAP structure (key-value pairs)
      const placeholdersMap = {};
      
      formattedPlaceholders.forEach(placeholder => {
        const placeholderName = placeholder.name;
        
        if (placeholder.type === 'input') {
          // Input placeholders get additional configuration fields
          placeholdersMap[placeholderName] = {
            type: 'input',
            dataType: this.inferDataType(placeholderName), // text, email, number, date, textarea, dropdown
            isRequired: true, // Default to required
            options: [] // For dropdown type
          };
        } else if (placeholder.type === 'autofill' || placeholder.type === 'address' || placeholder.type === 'derived') {
          // Autofill-related placeholders
          placeholdersMap[placeholderName] = {
            type: placeholder.type,
            autofillKey: placeholder.autofillKey
          };
        } else {
          // Signatory and image placeholders
          placeholdersMap[placeholderName] = {
            type: placeholder.type
          };
        }
      });

      console.log('📋 Placeholders converted to map structure:', Object.keys(placeholdersMap).length, 'total');

      // Categorize table groups using the new method
      const tableGroupInfo = PlaceholderExtractor.categorizeTableGroups(foundPlaceholders, loopingStructures || []);
      
      console.log('🔄 Processing table groups...');
      const tableGroups = {};
      tableGroupInfo.tableGroups.forEach(group => {
        tableGroups[group.groupName] = {
          groupName: group.groupName,
          fields: group.fields,
          minRows: group.minRows,
          maxRows: group.maxRows,
          isTable: group.isTable
        };
        console.log(`   ✅ Table group: ${group.groupName} with ${group.fields.length} fields`);
      });

      // Save template metadata to Firestore
      const templateDoc = {
        id: templateId,
        name: templateData.name || 'Untitled Template',
        description: templateData.description || '',
        originalFileName: file.originalname,
        fileSize: file.size,
        docxUrl,
        placeholders: placeholdersMap, // NEW: Map structure instead of nested arrays
        tableGroups: tableGroups, // NEW: Store table group metadata
        status: 'validated', // validated, configured, active, archived
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        createdBy: userId,
        version: 1, // Current loaded version
        latestVersion: 1, // Latest version available (never decrements)
        isActive: false,
        // Form Builder Configuration
        formBuilder: {
          categories: [], // User will define categories later
          uncategorized: Object.keys(placeholdersMap).filter(key => placeholdersMap[key].type === 'input') // All input fields start as uncategorized
        },
        // Store user inputs for template customization (for admin testing/preview)
        userInputs: {}
      };
      
      await this.templatesCollection.doc(templateId).set(templateDoc);
      
      // Create version subcollection entry for version 1
      const versionData = {
        ...templateDoc,
        archivedAt: Timestamp.now(),
        archivedBy: userId
      };
      delete versionData.id; // Remove id from version document
      
      await this.templatesCollection.doc(templateId)
        .collection('versions')
        .doc('1')
        .set(versionData);
      
      console.log('✅ Template uploaded and validated successfully:', templateId);
      
      // Categorize placeholders for display purposes
      const categorizedPlaceholders = {
        input: [],
        signatory: [],
        autofill: [],
        address: [],
        derived: [],
        image: []
      };

      Object.keys(placeholdersMap).forEach(name => {
        const placeholder = placeholdersMap[name];
        const placeholderWithName = { name, ...placeholder };
        
        if (placeholder.type === 'input') {
          categorizedPlaceholders.input.push(placeholderWithName);
        } else if (placeholder.type === 'signatory') {
          categorizedPlaceholders.signatory.push(placeholderWithName);
        } else if (placeholder.type === 'autofill') {
          categorizedPlaceholders.autofill.push(placeholderWithName);
        } else if (placeholder.type === 'address') {
          categorizedPlaceholders.address.push(placeholderWithName);
        } else if (placeholder.type === 'derived') {
          categorizedPlaceholders.derived.push(placeholderWithName);
        } else if (placeholder.type === 'image') {
          categorizedPlaceholders.image.push(placeholderWithName);
        }
      });
      
      return {
        success: true,
        template: templateDoc,
        analysis: {
          placeholders: categorizedPlaceholders, // For display in upload wizard
          placeholdersMap: placeholdersMap, // For internal use
          placeholderCount: Object.keys(placeholdersMap).length,
          inputCount: Object.values(placeholdersMap).filter(p => p.type === 'input').length,
          autofillCount: Object.values(placeholdersMap).filter(p => p.type === 'autofill').length,
          signatoryCount: Object.values(placeholdersMap).filter(p => p.type === 'signatory').length,
          imageCount: Object.values(placeholdersMap).filter(p => p.type === 'image').length,
          textLength: file.buffer.length,
          processingFlow: {
            step1: 'Upload .docx → Extract placeholders',
            step2: 'Save DOCX to Firebase Storage',
            step3: 'Save placeholders as map to Firestore',
            step4: 'Configure placeholder settings (isRequired, dataType)',
            step5: 'Create form builder categories',
            step6: 'Activate template for users'
          }
        }
      };
      
    } catch (error) {
      console.error('❌ Error uploading and analyzing template:', error);
      throw error;
    }
  }

  /**
   * Upload a new version of an existing template
   * @param {string} templateId - Existing template ID
   * @param {Object} file - Uploaded DOCX file
   * @param {string} userId - Admin user ID
   * @returns {Promise<Object>} Updated template with new version
   */
  async uploadNewTemplateVersion(templateId, file, userId) {
    try {
      this.initializeFirebase();
      console.log('📄 Uploading new template version...');
      
      // Get existing template
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Extract placeholders from new DOCX
      console.log('📝 Extracting placeholders from new version...');
      const foundPlaceholders = await PlaceholderExtractor.extract(file.buffer);
      console.log(`🔍 Found ${foundPlaceholders.length} placeholders in DOCX:`, foundPlaceholders);
      
      // Convert to the expected format and validate autofill fields
      const formattedPlaceholders = foundPlaceholders.map(placeholder => {
        const typeResult = this.determinePlaceholderType(placeholder);
        
        // Check for invalid autofill fields
        if (typeof typeResult === 'object' && typeResult.type === 'invalid_autofill') {
          throw new Error(
            `Error Generating Template: ${placeholder} is not a valid autofill field. ` +
            `Fields available are: ${ALL_AUTOFILL_RELATED_FIELDS.join(', ')}.`
          );
        }
        
        // Handle autofill, address, and derived types
        if (typeof typeResult === 'object') {
          return {
            fullMatch: `{${placeholder}}`,
            name: placeholder,
            type: typeResult.type,
            autofillKey: typeResult.autofillKey
          };
        }
        
        // Handle regular types
        return {
          fullMatch: `{${placeholder}}`,
          name: placeholder,
          type: typeResult
        };
      });
      
      if (formattedPlaceholders.length === 0) {
        throw new Error('No placeholders found in DOCX. Please ensure your document contains placeholders in the format {placeholderName}');
      }
      
      // Convert placeholders to MAP structure
      const placeholdersMap = {};
      
      formattedPlaceholders.forEach(placeholder => {
        const placeholderName = placeholder.name;
        
        if (placeholder.type === 'input') {
          placeholdersMap[placeholderName] = {
            type: 'input',
            dataType: this.inferDataType(placeholderName),
            isRequired: true,
            options: []
          };
        } else if (placeholder.type === 'autofill' || placeholder.type === 'address' || placeholder.type === 'derived') {
          placeholdersMap[placeholderName] = {
            type: placeholder.type,
            autofillKey: placeholder.autofillKey
          };
        } else {
          placeholdersMap[placeholderName] = {
            type: placeholder.type
          };
        }
      });
      
      // Calculate new version number
      const newVersion = (templateData.latestVersion || 1) + 1;
      console.log(`📝 Creating NEW version of template: latestVersion = ${templateData.latestVersion}, newVersion = ${newVersion}`);
      
      // Archive current version to versions subcollection
      console.log(`📦 Archiving current version ${templateData.version} to versions subcollection...`);
      const currentVersionData = {
        ...templateData,
        archivedAt: Timestamp.now(),
        archivedBy: userId
      };
      delete currentVersionData.id; // Remove id from version document
      
      await templateRef
        .collection('versions')
        .doc(String(templateData.version))
        .set(currentVersionData);
      
      // Upload new DOCX to Storage with version number
      console.log(`💾 Saving new DOCX version ${newVersion} to Firebase Storage...`);
      const bucket = this.storage.bucket();
      const docxStoragePath = `templates/${templateId}/${newVersion}.docx`;
      const docxFile = bucket.file(docxStoragePath);
      
      await docxFile.save(file.buffer, {
        metadata: {
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          metadata: {
            templateId,
            version: newVersion,
            uploadedBy: userId,
            originalName: file.originalname
          }
        }
      });
      
      // Get DOCX download URL
      const [docxUrl] = await docxFile.getSignedUrl({
        action: 'read',
        expires: Date.now() + 365 * 24 * 60 * 60 * 1000 // 1 year
      });
      
      // Update template with new version data (preserve templateId and latestVersion)
      const updateData = {
        name: templateData.name,
        description: templateData.description,
        originalFileName: file.originalname,
        fileSize: file.size,
        docxUrl,
        placeholders: placeholdersMap,
        status: templateData.status,
        updatedAt: Timestamp.now(),
        createdBy: templateData.createdBy,
        version: newVersion, // Update current version
        latestVersion: newVersion, // Increment latest version
        isActive: templateData.isActive,
        formBuilder: {
          categories: [],
          uncategorized: Object.keys(placeholdersMap).filter(key => placeholdersMap[key].type === 'input')
        },
        userInputs: {}
      };
      
      await templateRef.update(updateData);
      
      // Clone new version to versions subcollection
      console.log(`📋 Cloning new version ${newVersion} to versions subcollection...`);
      const newVersionData = {
        ...updateData,
        archivedAt: Timestamp.now(),
        archivedBy: userId
      };
      
      await templateRef
        .collection('versions')
        .doc(String(newVersion))
        .set(newVersionData);
      
      console.log(`✅ New template version ${newVersion} uploaded successfully`);
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
      
    } catch (error) {
      console.error('❌ Error uploading new template version:', error);
      throw error;
    }
  }

  /**
   * Determine placeholder type based on name
   * @param {string} placeholderName - Placeholder name
   * @returns {string} Placeholder type
   */
  determinePlaceholderType(placeholderName) {
    const name = placeholderName.toLowerCase();
    
    if (name.includes('signature') || name.includes('sign')) {
      return 'signatory';
    } else if (name.includes('image') || name.includes('photo') || name.includes('logo')) {
      return 'image';
    } else if (name.startsWith('af.')) {
      const autofillKey = name.substring(3); // Get the part after 'af.'
      if (AUTOFILL_FIELD_NAMES.includes(autofillKey)) {
        return { type: 'autofill', autofillKey: autofillKey };
      } else if (ADDRESS_FIELD_NAMES.includes(autofillKey)) {
        return { type: 'address', autofillKey: autofillKey };
      } else if (DERIVED_FIELD_NAMES.includes(autofillKey)) {
        return { type: 'derived', autofillKey: autofillKey };
      } else {
        // Return a special type for invalid autofill fields
        return { type: 'invalid_autofill', key: autofillKey };
      }
    } else {
      return 'input';
    }
  }

  /**
   * Infer data type for input placeholder based on name
   * @param {string} placeholderName - Placeholder name
   * @returns {string} Data type (text, email, number, date, textarea, dropdown)
   */
  inferDataType(placeholderName) {
    const name = placeholderName.toLowerCase();
    
    // Email detection
    if (name.includes('email') || name.includes('e-mail')) {
      return 'email';
    }
    
    // Date detection
    if (name.includes('date') || name.includes('birth') || name.includes('birthday')) {
      return 'date';
    }
    
    // Number detection
    if (name.includes('phone') || name.includes('contact') || name.includes('number') || 
        name.includes('age') || name.includes('year') || name.includes('grade') ||
        name.includes('id') || name.includes('code')) {
      return 'number';
    }
    
    // Textarea detection
    if (name.includes('address') || name.includes('description') || name.includes('reason') ||
        name.includes('comment') || name.includes('remarks') || name.includes('notes') ||
        name.includes('message') || name.includes('details')) {
      return 'textarea';
    }
    
    // Dropdown detection (common fields that usually have predefined options)
    if (name.includes('status') || name.includes('type') || name.includes('category') ||
        name.includes('department') || name.includes('gender') || name.includes('sex') ||
        name.includes('civilstatus') || name.includes('maritalstatus')) {
      return 'dropdown';
    }
    
    // Default to text
    return 'text';
  }

  /**
   * Get user data for autofill, address mapping, and derived fields
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User data from Firestore
   */
  async getUserData(userId) {
    try {
      this.initializeFirebase();
      console.log('👤 Fetching user data for autofill:', userId);
      
      const userDoc = await this.db.collection('users').doc(userId).get();
      
      if (!userDoc.exists) {
        throw new Error('User not found');
      }
      
      const userData = userDoc.data();
      console.log('✅ User data fetched successfully');
      
      return userData;
      
    } catch (error) {
      console.error('❌ Error fetching user data:', error);
      throw error;
    }
  }

  /**
   * Process derived fields (firstName, lastName, middleName combinations)
   * @param {Object} userData - User data from Firestore
   * @param {string} derivedType - Type of derived field
   * @returns {string} Processed derived value
   */
  processDerivedField(userData, derivedType) {
    const { firstName = '', lastName = '', middleName = '' } = userData;
    
    switch (derivedType.toLowerCase()) {
      case 'surnamefirstfullname':
        return `${lastName}, ${firstName} ${middleName}`.trim();
      case 'firstnamefullname':
        return `${firstName} ${middleName} ${lastName}`.trim();
      default:
        return '';
    }
  }

  /**
   * Process address mapping fields
   * @param {Object} userData - User data from Firestore
   * @param {string} addressField - Address field name
   * @returns {string} Processed address value
   */
  processAddressField(userData, addressField) {
    const address = userData.address || {};
    
    switch (addressField.toLowerCase()) {
      case 'barangay':
        return address.barangay || '';
      case 'city':
        return address.city || '';
      case 'housenumber':
        return address.houseNumber || '';
      case 'province':
        return address.province || '';
      case 'region':
        return address.region || '';
      case 'street':
        return address.street || '';
      case 'zipcode':
        return address.zipCode || '';
      case 'address':
        return `${address.houseNumber || ''} ${address.street || ''}, ${address.barangay || ''}, ${address.city || ''}, ${address.province || ''} ${address.zipCode || ''}`.trim();
      default:
        return '';
    }
  }

  /**
   * Update placeholder configuration (isRequired, dataType, options)
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {string} placeholderName - Placeholder name
   * @param {Object} config - Configuration { isRequired, dataType, options }
   * @returns {Promise<Object>} Updated template
   */
  async updatePlaceholderConfig(templateId, userId, placeholderName, config) {
    try {
      this.initializeFirebase();
      console.log(`⚙️ Updating placeholder config for "${placeholderName}" in template ${templateId}`);
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Verify placeholder exists and is an input type
      if (!templateData.placeholders[placeholderName]) {
        throw new Error(`Placeholder "${placeholderName}" not found in template`);
      }
      
      if (templateData.placeholders[placeholderName].type !== 'input') {
        throw new Error(`Placeholder "${placeholderName}" is not an input type and cannot be configured`);
      }
      
      // Update the specific placeholder configuration
      const updatePath = `placeholders.${placeholderName}`;
      const updates = {};
      
      if (config.isRequired !== undefined) {
        updates[`${updatePath}.isRequired`] = config.isRequired;
      }
      
      if (config.dataType) {
        updates[`${updatePath}.dataType`] = config.dataType;
      }
      
      if (config.options !== undefined) {
        updates[`${updatePath}.options`] = config.options;
      }
      
      updates.updatedAt = Timestamp.now();
      updates.version = FieldValue.increment(1);
      
      await templateRef.update(updates);
      
      console.log(`✅ Placeholder "${placeholderName}" configuration updated successfully`);
      
      return {
        success: true,
        message: `Placeholder "${placeholderName}" updated successfully`,
        placeholder: placeholderName,
        config
      };
      
    } catch (error) {
      console.error('❌ Error updating placeholder config:', error);
      throw error;
    }
  }

  /**
   * Update form builder configuration (categories)
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {Array} categories - Array of {name, fields[]}
   * @returns {Promise<Object>} Updated template
   */
  async updateFormBuilderConfig(templateId, userId, categories) {
    try {
      this.initializeFirebase();
      console.log(`📝 Updating form builder config for template ${templateId}`);
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Helper function to normalize field names (remove "input." prefix if present)
      const normalizeFieldName = (fieldName) => {
        return fieldName.replace(/^input\./, '');
      };
      
      // Get all input placeholder names and normalize them
      const allInputFields = Object.keys(templateData.placeholders)
        .filter(key => templateData.placeholders[key].type === 'input')
        .map(normalizeFieldName);
      
      // Validate that all fields in categories exist
      const categorizedFields = new Set();
      for (const category of categories) {
        for (const field of category.fields) {
          const normalizedField = normalizeFieldName(field);
          if (!allInputFields.includes(normalizedField)) {
            throw new Error(`Field "${field}" in category "${category.name}" does not exist in template. Available fields: ${allInputFields.join(', ')}`);
          }
          categorizedFields.add(normalizedField);
        }
      }
      
      // Normalize field names in categories before saving
      const normalizedCategories = categories.map(category => ({
        ...category,
        fields: category.fields.map(normalizeFieldName)
      }));
      
      // Calculate uncategorized fields
      const uncategorized = allInputFields.filter(field => !categorizedFields.has(field));
      
      // Update form builder configuration with normalized categories
      await templateRef.update({
        'formBuilder.categories': normalizedCategories,
        'formBuilder.uncategorized': uncategorized,
        updatedAt: Timestamp.now(),
        version: FieldValue.increment(1),
        status: 'configured' // Update status to configured
      });
      
      console.log(`✅ Form builder configuration updated successfully`);
      console.log(`   Categories: ${normalizedCategories.length}`);
      console.log(`   Uncategorized fields: ${uncategorized.length}`);
      
      return {
        success: true,
        message: 'Form builder configuration updated successfully',
        categories: normalizedCategories,
        uncategorized
      };
      
    } catch (error) {
      console.error('❌ Error updating form builder config:', error);
      throw error;
    }
  }

  /**
   * Configure placeholder settings for a template (OLD METHOD - DEPRECATED)
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {Object} placeholderConfigs - Placeholder configurations
   * @returns {Promise<Object>} Updated template
   */
  async configurePlaceholders(templateId, userId, placeholderConfigs) {
    try {
      this.initializeFirebase();
      console.log('⚙️ Configuring placeholders for template:', templateId);
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Update placeholder configurations
      await templateRef.update({
        placeholderConfigs: placeholderConfigs,
        status: 'active',
        updatedAt: Timestamp.now(),
        version: FieldValue.increment(1)
      });
      
      console.log('✅ Placeholder configurations saved successfully');
      
      return {
        success: true,
        message: 'Placeholder configurations saved successfully'
      };
      
    } catch (error) {
      console.error('❌ Error configuring placeholders:', error);
      throw error;
    }
  }

  /**
   * Save user inputs for placeholders
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {Object} userInputs - User input values
   * @returns {Promise<Object>} Updated template
   */
  async saveUserInputs(templateId, userId, userInputs) {
    try {
      this.initializeFirebase();
      console.log('💾 Saving user inputs for template:', templateId);
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Update user inputs
      await templateRef.update({
        userInputs: userInputs,
        updatedAt: Timestamp.now(),
        version: FieldValue.increment(1)
      });
      
      console.log('✅ User inputs saved successfully');
      
      return {
        success: true,
        message: 'User inputs saved successfully'
      };
      
    } catch (error) {
      console.error('❌ Error saving user inputs:', error);
      throw error;
    }
  }

  /**
   * Generate PDF from DOCX using style-preserving method
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} PDF generation result
   */
  async generatePDFFromDOCX(templateId, userId) {
    try {
      this.initializeFirebase();
      console.log('📄 Generating PDF from DOCX template using style-preserving method:', templateId);
      
      // Get template data
      const templateDoc = await this.getTemplate(templateId, userId);
      
      if (!templateDoc.docxUrl) {
        throw new Error('No DOCX file found for this template');
      }
      
      // Get the current version number (defaults to 1 if not set)
      const version = templateDoc.version || 1;
      console.log(`📋 Template version info: version=${templateDoc.version}, latestVersion=${templateDoc.latestVersion}, using version=${version}`);
      
      // Download DOCX file from Firebase Storage using version number
      const bucket = this.storage.bucket();
      const docxStoragePath = `templates/${templateId}/${version}.docx`;
      console.log(`📂 Attempting to download from: ${docxStoragePath}`);
      const docxFile = bucket.file(docxStoragePath);
      const [docxBuffer] = await docxFile.download();
      
      console.log('📄 Downloaded DOCX file from storage (version', version + '), size:', docxBuffer.length, 'bytes');
      
      // Process the document with user data using new DocumentProcessor
      let processedDocBuffer = docxBuffer;
      
      if (templateDoc.userInputs && Object.keys(templateDoc.userInputs).length > 0) {
        console.log('🔄 Replacing placeholders using style-preserving DocumentProcessor...');
        
        // Get user data for autofill, address mapping, and derived fields
        const userData = await this.getUserData(userId);
        
        // Process all placeholders with user data
        const processedInputs = { ...templateDoc.userInputs };
        
        // Process placeholders from the new map structure
        if (templateDoc.placeholders) {
          Object.keys(templateDoc.placeholders).forEach(placeholderName => {
            const placeholder = templateDoc.placeholders[placeholderName];
            
            // Process autofill fields
            if (placeholder.type === 'autofill') {
              const autofillKey = placeholder.autofillKey.toLowerCase();
              if (userData[autofillKey] !== undefined) {
                processedInputs[placeholderName] = userData[autofillKey];
              }
            }
            
            // Process address mapping fields
            else if (placeholder.type === 'address') {
              processedInputs[placeholderName] = this.processAddressField(userData, placeholder.autofillKey);
            }
            
            // Process derived fields
            else if (placeholder.type === 'derived') {
              processedInputs[placeholderName] = this.processDerivedField(userData, placeholder.autofillKey);
            }
            
            // Process signatory fields (leave as is, user will provide signature)
            // Signatures are typically handled separately in the frontend
          });
        }
        
        processedDocBuffer = await DocumentProcessor.fillTemplate(docxBuffer, processedInputs);
        console.log('✅ Placeholders replaced successfully with style preservation');
      }
      
      // Convert to PDF using new PDFConverter with LibreOffice
      console.log('🔄 Converting DOCX to PDF using LibreOffice for maximum style preservation...');
      const pdfBuffer = await PDFConverter.convertToPDF(processedDocBuffer);
      
      console.log('✅ PDF generated successfully with preserved styles');
      console.log('📄 PDF buffer size:', pdfBuffer.length, 'bytes');
      
      return {
        pdfBuffer,
        templateName: templateDoc.name,
        size: pdfBuffer.length,
        generatedAt: new Date().toISOString()
      };
      
    } catch (error) {
      console.error('❌ Error generating PDF from DOCX:', error);
      throw error;
    }
  }

  /**
   * Replace placeholders in DOCX file using easy-template-x
   * Supports looping for dynamic data structures
   * @param {Buffer} docxBuffer - DOCX file buffer
   * @param {Object} userInputs - User input values
   * @returns {Promise<Buffer>} Processed DOCX buffer
   */
  async replacePlaceholdersInDOCX(docxBuffer, userInputs) {
    try {
      console.log('🔄 Using easy-template-x to replace placeholders...');
      
      // Transform data for looping support
      const transformedData = LoopingDataProcessor.transformForLooping(userInputs);
      
      // Validate data structure
      const validation = LoopingDataProcessor.validateLoopingData(transformedData);
      if (validation.issues.length > 0) {
        console.warn('⚠️ Data validation warnings:', validation.issues);
      }
      
      // Process the document with easy-template-x
      const processedBuffer = await DocumentProcessor.fillTemplate(docxBuffer, transformedData);
      
      console.log('✅ Placeholders replaced using easy-template-x with looping support');
      
      return processedBuffer;
      
    } catch (error) {
      console.error('❌ Error replacing placeholders in DOCX:', error);
      throw error;
    }
  }

  /**
   * Extract images from DOCX file
   * @param {Buffer} docxBuffer - DOCX file buffer
   * @returns {Promise<Array>} Array of extracted images
   */
  async extractImagesFromDOCX(docxBuffer) {
    try {
      console.log('🖼️ Extracting images from DOCX...');
      
      const images = [];
      const htmlResult = await mammoth.convertToHtml({ 
        buffer: docxBuffer,
        convertImage: mammoth.images.imgElement(function(image) {
          return image.read("base64").then(function(imageBuffer) {
            const imageData = {
              src: "data:" + image.contentType + ";base64," + imageBuffer,
              contentType: image.contentType,
              size: imageBuffer.length,
              style: "max-width: 100%; height: auto; display: block; margin: 10px auto;"
            };
            images.push(imageData);
            return imageData;
          });
        })
      });
      
      console.log(`✅ Extracted ${images.length} images from DOCX`);
      return images;
      
    } catch (error) {
      console.error('❌ Error extracting images from DOCX:', error);
      return [];
    }
  }

  /**
   * Extract placeholders from HTML content
   * @param {string} htmlContent - HTML content converted from DOCX
   * @returns {Object} Extracted placeholders by type
   */
  async extractPlaceholdersFromHTML(htmlContent) {
    const placeholders = {
      input: [],
      signatory: [],
      autofill: [],
      image: []
    };
    
    // Find {placeholders} in HTML content
    const placeholderRegex = /\{([^}]+)\}/g;
    let match;
    
    while ((match = placeholderRegex.exec(htmlContent)) !== null) {
      const fullMatch = match[0]; // {entry.placeholder}
      const placeholderContent = match[1]; // entry.placeholder
      
      // Determine placeholder type based on prefix
      const [prefix, name] = placeholderContent.includes('.') 
        ? placeholderContent.split('.', 2)
        : ['unknown', placeholderContent];
      
      const placeholderData = {
        name,
        fullMatch,
        type: prefix.toLowerCase(),
        context: placeholderContent
      };
      
      switch (prefix.toLowerCase()) {
        case 'input':
          placeholders.input.push(placeholderData);
          break;
        case 'sign':
          placeholders.signatory.push(placeholderData);
          break;
        case 'af':
          placeholders.autofill.push(placeholderData);
          break;
        case 'img':
        case 'image':
          placeholders.image.push(placeholderData);
          break;
        default:
          // Try to infer type from name
          if (name.includes('signature') || name.includes('sign')) {
            placeholders.signatory.push({ ...placeholderData, type: 'signatory' });
          } else if (name.includes('photo') || name.includes('image') || name.includes('logo')) {
            placeholders.image.push({ ...placeholderData, type: 'image' });
          } else {
            placeholders.input.push({ ...placeholderData, type: 'input' });
          }
      }
    }
    
    return placeholders;
  }

  /**
   * Process AI-generated HTML content (DEPRECATED - Traditional method used instead)
   * @param {string} aiHTML - AI-generated HTML content
   * @returns {Promise<string>} Processed HTML with image URIs
   */
  async processAIGeneratedHTML(aiHTML) {
    try {
      console.log('🖼️ Processing AI-generated HTML with image conversion...');
      
      // Get available images and convert to Data URIs
      const availableImages = await imageConverter.getAvailableImages();
      const imageURIs = {};
      
      for (const image of availableImages) {
        try {
          imageURIs[image.name] = await imageConverter.imageToDataURI(image.path);
        } catch (error) {
          console.warn(`⚠️ Failed to convert image ${image.name}:`, error.message);
        }
      }
      
      // Get BULSU logo specifically
      try {
        imageURIs.bulsulogo = await imageConverter.getBULSULogoURI();
      } catch (error) {
        console.warn('⚠️ Failed to get BULSU logo:', error.message);
      }
      
      console.log('📸 Available images:', Object.keys(imageURIs));
      
      // Process image placeholders in HTML
      const processedHTML = imageConverter.processImagePlaceholders(aiHTML, imageURIs);
      
      console.log('✅ AI HTML processing completed');
      return processedHTML;
      
    } catch (error) {
      console.error('❌ Failed to process AI-generated HTML:', error);
      return aiHTML; // Return original HTML if processing fails
    }
  }

  /**
   * Convert AI analysis to placeholder format for compatibility (DEPRECATED - Traditional method used instead)
   * @param {Object} aiAnalysis - AI analysis results
   * @returns {Object} Placeholders in legacy format
   */
  convertAIAnalysisToPlaceholders(aiAnalysis) {
    // This method is kept for backward compatibility but is not used in the traditional approach
    return {
      input: [],
      signatory: [],
      autofill: []
    };
  }

  /**
   * Sanitize field name for use in placeholders
   * @param {string} name - Original field name
   * @returns {string} Sanitized field name
   */
  sanitizeFieldName(name) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '') // Remove special characters
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .replace(/_+/g, '_') // Remove multiple underscores
      .replace(/^_|_$/g, ''); // Remove leading/trailing underscores
  }

  /**
   * Detect placeholders in text content (legacy method - kept for fallback)
   * @param {string} text - Text content from PDF
   * @returns {Object} Detected placeholders by type
   */
  detectPlaceholders(text) {
    const placeholders = {
      input: [],
      signatory: [],
      autofill: []
    };
    
    // Regex patterns for different placeholder types
    const inputPattern = /\{\{input\.([^}]+)\}\}/gi;
    const signatoryPattern = /\{\{sign\.([^}]+)\}\}/gi;
    const autofillPattern = /\{\{af\.([^}]+)\}\}/gi;
    
    // Find input placeholders
    let match;
    while ((match = inputPattern.exec(text)) !== null) {
      placeholders.input.push({
        name: match[1],
        fullMatch: match[0],
        type: 'input'
      });
    }
    
    // Find signatory placeholders
    while ((match = signatoryPattern.exec(text)) !== null) {
      placeholders.signatory.push({
        name: match[1],
        fullMatch: match[0],
        type: 'signatory'
      });
    }
    
    // Find autofill placeholders
    while ((match = autofillPattern.exec(text)) !== null) {
      placeholders.autofill.push({
        name: match[1],
        fullMatch: match[0],
        type: 'autofill'
      });
    }
    
    return placeholders;
  }

  /**
   * Convert text content to HTML with placeholder markers
   * @param {string} text - Original text content
   * @param {Object} placeholders - Detected placeholders
   * @returns {Promise<string>} HTML content
   */
  async convertToHTML(text, placeholders) {
    let htmlContent = text;
    
    // Replace placeholders with HTML form elements
    placeholders.input.forEach(placeholder => {
      htmlContent = htmlContent.replace(
        placeholder.fullMatch,
        `<input type="text" name="${placeholder.name}" placeholder="${placeholder.name}" class="template-input" data-type="input" data-name="${placeholder.name}" />`
      );
    });
    
    placeholders.signatory.forEach(placeholder => {
      htmlContent = htmlContent.replace(
        placeholder.fullMatch,
        `<span class="template-signatory" data-type="signatory" data-name="${placeholder.name}">[${placeholder.name}]</span>`
      );
    });
    
    placeholders.autofill.forEach(placeholder => {
      htmlContent = htmlContent.replace(
        placeholder.fullMatch,
        `<span class="template-autofill" data-type="autofill" data-name="${placeholder.name}">[AUTO: ${placeholder.name}]</span>`
      );
    });
    
    // Convert line breaks to HTML
    htmlContent = htmlContent.replace(/\n/g, '<br>');
    
    // Wrap in basic HTML structure
    const fullHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Template Preview</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            margin: 20px;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
        }
        .template-input {
            border: 2px dashed #007bff;
            background-color: #f8f9fa;
            padding: 4px 8px;
            margin: 2px;
            border-radius: 3px;
            min-width: 100px;
            display: inline-block;
        }
        .template-signatory {
            border: 2px dashed #28a745;
            background-color: #d4edda;
            padding: 4px 8px;
            margin: 2px;
            border-radius: 3px;
            display: inline-block;
            font-weight: bold;
        }
        .template-autofill {
            border: 2px dashed #ffc107;
            background-color: #fff3cd;
            padding: 4px 8px;
            margin: 2px;
            border-radius: 3px;
            display: inline-block;
            font-style: italic;
        }
        .template-field-label {
            font-weight: bold;
            color: #495057;
            margin-right: 5px;
        }
    </style>
</head>
<body>
    <div class="template-content">
        ${htmlContent}
    </div>
</body>
</html>`;
    
    return fullHTML;
  }

  /**
   * Get all templates
   * @param {string} userId - User ID requesting templates
   * @returns {Promise<Array>} List of templates
   */
  async getTemplates(userId) {
    try {
      this.initializeFirebase();
      
      // Check if user is admin
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      console.log(`📋 Getting templates for user ${userId} (Admin: ${isAdmin})`);
      
      // ALL users can see ALL templates (they need them for the dropdown and document type display)
      // The difference is: only admins can CREATE/EDIT templates (enforced in other functions)
      const snapshot = await this.templatesCollection
        .orderBy('updatedAt', 'desc')
        .get();
      
      // Fetch template access restrictions
      const accessRef = this.db.collection('admin').doc('templateAccessRestrictions');
      const accessDoc = await accessRef.get();
      const accessData = accessDoc.exists ? accessDoc.data() : {};
      
      // Get all unique creator IDs
      const creatorIds = new Set();
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data.createdBy) {
          creatorIds.add(data.createdBy);
        }
      });
      
      // Fetch all creator user data in batch
      const userService = require('./userService');
      const creatorDataMap = new Map();
      
      for (const creatorId of creatorIds) {
        try {
          const creatorData = await userService.getUser(creatorId);
          if (creatorData) {
            const creatorName = `${creatorData.firstName || ''} ${creatorData.lastName || ''}`.trim() || 
                               creatorData.displayName || 
                               creatorData.email || 
                               creatorId;
            creatorDataMap.set(creatorId, {
              id: creatorId,
              name: creatorName,
              email: creatorData.email
            });
          }
        } catch (error) {
          console.error(`❌ Error fetching creator data for ${creatorId}:`, error);
        }
      }
      
      const templates = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const creatorInfo = creatorDataMap.get(data.createdBy) || {
          id: data.createdBy,
          name: 'Unknown User',
          email: null
        };
        
        // Get access restrictions for this template
        const templateAccess = accessData[doc.id] || { allowedDepartments: [] };
        
        templates.push({
          id: doc.id,
          ...data,
          allowedDepartments: templateAccess.allowedDepartments || [],
          createdAt: data.createdAt?.toDate(),
          updatedAt: data.updatedAt?.toDate(),
          creatorInfo: creatorInfo
        });
      });
      
      console.log(`✅ Returning ${templates.length} templates (global access)`);
      return templates;
    } catch (error) {
      console.error('❌ Error getting templates:', error);
      throw error;
    }
  }

  /**
   * Get all active templates (for users to fill out)
   * @returns {Promise<Array>} List of active templates
   */
  async getActiveTemplates() {
    try {
      console.log('🚀 Starting getActiveTemplates()...');
      this.initializeFirebase();
      console.log('✅ Firebase initialized');
      
      console.log('🔍 Fetching all templates from collection...');
      console.log('📋 Collection path:', this.templatesCollection.path);
      
      // Get all templates without ordering first to avoid index issues
      const snapshot = await this.templatesCollection.get();
      
      console.log(`📊 Total templates found: ${snapshot.size}`);
      console.log('📋 Snapshot empty?', snapshot.empty);
      
      if (snapshot.empty) {
        console.log('⚠️ No templates found in collection');
        return [];
      }
      
      const templates = [];
      let templateIndex = 0;
      
      snapshot.forEach(doc => {
        templateIndex++;
        const data = doc.data();
        console.log(`\n📄 Template #${templateIndex}:`);
        console.log(`   ID: ${doc.id}`);
        console.log(`   Name: "${data.name || 'NO NAME'}"`);
        console.log(`   isActive: ${data.isActive} (type: ${typeof data.isActive})`);
        console.log(`   status: "${data.status}" (type: ${typeof data.status})`);
        console.log(`   createdBy: ${data.createdBy}`);
        console.log(`   hasConfiguration: ${!!data.configuration}`);
        console.log(`   hasFields: ${!!(data.configuration && data.configuration.fields)}`);
        console.log(`   fieldCount: ${data.configuration && data.configuration.fields ? Object.keys(data.configuration.fields).length : 0}`);
        
        // Check if template is active
        const isActiveCheck = data.isActive === true;
        const statusCheck = data.status === 'active';
        const isActiveAndConfigured = isActiveCheck && statusCheck;
        
        console.log(`   isActive === true? ${isActiveCheck}`);
        console.log(`   status === 'active'? ${statusCheck}`);
        console.log(`   Combined check: ${isActiveAndConfigured}`);
        
        if (isActiveAndConfigured) {
          console.log(`   ✅ Template "${data.name}" is active - adding to results`);
          
          // Add template to results
          templates.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
            updatedAt: data.updatedAt?.toDate()
          });
        } else {
          console.log(`   ❌ Template "${data.name}" is not active - skipping`);
          if (!isActiveCheck) console.log(`      Reason: isActive is not true (value: ${data.isActive})`);
          if (!statusCheck) console.log(`      Reason: status is not 'active' (value: '${data.status}')`);
        }
      });
      
      console.log(`\n✅ Found ${templates.length} active templates out of ${snapshot.size} total templates`);
      
      if (templates.length > 0) {
        console.log('📋 Active templates:');
        templates.forEach((template, index) => {
          console.log(`   ${index + 1}. "${template.name}" (ID: ${template.id})`);
        });
      } else {
        console.log('⚠️ No active templates found');
      }
      
      return templates;
    } catch (error) {
      console.error('❌ Error getting active templates:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      throw error;
    }
  }

  /**
   * Get a specific template
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID requesting the template
   * @returns {Promise<Object>} Template data
   */
  async getTemplate(templateId, userId) {
    try {
      this.initializeFirebase();
      const doc = await this.templatesCollection.doc(templateId).get();
      
      if (!doc.exists) {
        throw new Error('Template not found');
      }
      
      const data = doc.data();
      
      // Templates are globally accessible - no ownership check needed
      // Only check if user is admin for editing operations (handled elsewhere)
      console.log(`✅ Template "${data.name}" (${templateId}) accessed by user ${userId}`);
      
      return {
        id: templateId,
        ...data,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate()
      };
    } catch (error) {
      console.error('❌ Error getting template:', error);
      throw error;
    }
  }

  /**
   * Get a specific active template (for users to fill out)
   * @param {string} templateId - Template ID
   * @returns {Promise<Object>} Template data
   */
  async getActiveTemplate(templateId) {
    try {
      this.initializeFirebase();
      
      console.log(`🔍 Looking for specific template: ${templateId}`);
      
      // Get all templates and find the specific one
      const snapshot = await this.templatesCollection.get();
      
      console.log(`📊 Total templates found: ${snapshot.size}`);
      
      let foundTemplate = null;
      snapshot.forEach(doc => {
        if (doc.id === templateId) {
          const data = doc.data();
          console.log(`📄 Found template "${data.name}" (ID: ${doc.id}): isActive=${data.isActive}, status=${data.status}`);
          
          // Check if template is active
          if (data.isActive === true && data.status === 'active') {
            console.log(`✅ Template "${data.name}" is active - returning`);
            foundTemplate = {
              id: doc.id,
              ...data,
              createdAt: data.createdAt?.toDate(),
              createdAt: data.createdAt?.toDate(),
              updatedAt: data.updatedAt?.toDate()
            };
          } else {
            console.log(`❌ Template "${data.name}" is not active`);
          }
        }
      });
      
      if (!foundTemplate) {
        console.log(`❌ Template ${templateId} not found or not active`);
        throw new Error('Template not found or not active');
      }
      
      return foundTemplate;
    } catch (error) {
      console.error('❌ Error getting active template:', error);
      console.error('Error details:', error.message);
      throw error;
    }
  }

  /**
   * Update template placeholders
   * @param {string} templateId - Template ID
   * @param {string} userId - Admin user ID
   * @param {Object} placeholders - Updated placeholders map
   * @returns {Promise<Object>} Updated template
   */
  async updateTemplatePlaceholders(templateId, userId, placeholders) {
    try {
      this.initializeFirebase();
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Normalize placeholder keys (remove "input." prefix if present)
      const normalizedPlaceholders = {};
      Object.keys(placeholders).forEach(key => {
        const normalizedKey = key.replace(/^input\./, '');
        normalizedPlaceholders[normalizedKey] = placeholders[key];
      });
      
      // Update placeholders with normalized keys
      // DO NOT update: id, latestVersion (these are preserved)
      await templateRef.update({
        placeholders: normalizedPlaceholders,
        updatedAt: Timestamp.now(),
        status: 'configured'
      });
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
    } catch (error) {
      console.error('❌ Error updating template placeholders:', error);
      throw error;
    }
  }

  /**
   * Update template configuration
   * @param {string} templateId - Template ID
   * @param {string} userId - Admin user ID
   * @param {Object} configuration - Template configuration
   * @returns {Promise<Object>} Updated template
   */
  async updateTemplateConfiguration(templateId, userId, configuration) {
    try {
      this.initializeFirebase();
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Verify user is admin (templates have no ownership - any admin can edit)
      await this.verifyAdminAccess(userId);
      
      // Update configuration
      // DO NOT update: id, latestVersion (these are preserved)
      await templateRef.update({
        configuration: {
          ...templateData.configuration,
          ...configuration
        },
        updatedAt: Timestamp.now()
      });
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
    } catch (error) {
      console.error('❌ Error updating template configuration:', error);
      throw error;
    }
  }

  /**
   * Save template as active
   * @param {string} templateId - Template ID
   * @param {string} userId - Admin user ID
   * @param {Object} finalData - Final template data (placeholders, formBuilder, name, description)
   * @returns {Promise<Object>} Saved template
   */
  async saveTemplate(templateId, userId, finalData) {
    try {
      this.initializeFirebase();
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Prepare update data - only include defined fields
      // DO NOT update: id, latestVersion (these are preserved)
      const updateData = {
        name: finalData.name,
        description: finalData.description,
        status: 'active',
        isActive: true,
        updatedAt: Timestamp.now()
      };

      // Update category if provided
      if (finalData.category !== undefined) {
        updateData.category = finalData.category;
      }

      // Update placeholders if provided
      if (finalData.placeholders) {
        updateData.placeholders = finalData.placeholders;
      }

      // Update formBuilder if provided
      if (finalData.formBuilder) {
        updateData.formBuilder = finalData.formBuilder;
      }

      // Update template with final data
      await templateRef.update(updateData);
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
    } catch (error) {
      console.error('❌ Error saving template:', error);
      throw error;
    }
  }

  /**
   * Delete a template
   * @param {string} templateId - Template ID
   * @param {string} userId - Admin user ID
   * @returns {Promise<void>}
   */
  async deleteTemplate(templateId, userId) {
    try {
      this.initializeFirebase();
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Delete files from storage
      const bucket = this.storage.bucket();
      
      try {
        const pdfFile = bucket.file(`templates/${templateId}/original.pdf`);
        await pdfFile.delete();
      } catch (error) {
        console.warn('Could not delete PDF file:', error.message);
      }
      
      try {
        const htmlFile = bucket.file(`templates/${templateId}/template.html`);
        await htmlFile.delete();
      } catch (error) {
        console.warn('Could not delete HTML file:', error.message);
      }
      
      // Delete template document
      await templateRef.delete();
      
      console.log('✅ Template deleted successfully:', templateId);
    } catch (error) {
      console.error('❌ Error deleting template:', error);
      throw error;
    }
  }

  /**
   * Deactivate a template (admin-only action)
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID (admin)
   * @returns {Promise<void>}
   */
  async deactivateTemplate(templateId, userId) {
    try {
      this.initializeFirebase();
      
      // Check if user is admin
      const userService = require('./userService');
      const user = await userService.getUser(userId);
      
      console.log('🔍 Checking user permissions for deactivation:', { userId, role: user?.role });
      
      if (!user || (user.role !== 'admin' && user.role !== 'sadmin')) {
        console.error('❌ User does not have admin permissions:', { userId, role: user?.role });
        throw new Error('Unauthorized: Only admins can deactivate templates');
      }
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      // Update template status to configured and set isActive to false
      await templateRef.update({
        status: 'configured',
        isActive: false,
        deactivatedBy: userId,
        deactivatedAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`✅ Template deactivated successfully by admin ${userId}:`, templateId);
    } catch (error) {
      console.error('❌ Error deactivating template:', error);
      throw error;
    }
  }

  /**
   * Save user input values for template customization
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {Object} inputValues - Object containing placeholder values
   * @returns {Promise<Object>} Updated template
   */
  async saveUserInputs(templateId, userId, inputValues) {
    try {
      this.initializeFirebase();
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Update user inputs
      // DO NOT update: id, latestVersion (these are preserved)
      await templateRef.update({
        userInputs: inputValues,
        updatedAt: Timestamp.now()
      });
      
      console.log('✅ User inputs saved successfully');
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
    } catch (error) {
      console.error('❌ Error saving user inputs:', error);
      throw error;
    }
  }

  /**
   * Upload and convert image to URI for template
   * @param {Object} file - Image file
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @param {string} placeholderName - The placeholder this image replaces
   * @returns {Promise<Object>} Image URI data
   */
  async uploadTemplateImage(file, templateId, userId, placeholderName) {
    try {
      this.initializeFirebase();
      
      // Convert image to URI using image converter
      const imageURI = await imageConverter.convertImageToURI(file.buffer);
      
      // Update template with image URI
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Initialize imageURIs if not exists
      const imageURIs = templateData.imageURIs || {};
      imageURIs[placeholderName] = imageURI;
      
      await templateRef.update({
        imageURIs,
        updatedAt: Timestamp.now(),
        version: FieldValue.increment(1)
      });
      
      console.log('✅ Template image uploaded and converted to URI');
      
      return {
        placeholderName,
        imageURI,
        size: file.size,
        type: file.mimetype
      };
    } catch (error) {
      console.error('❌ Error uploading template image:', error);
      throw error;
    }
  }




  /**
   * Prepare image data for docx-templates
   * @param {Object} imageURIs - Image URI data
   * @returns {Object} Prepared image data
   */
  prepareImageData(imageURIs = {}) {
    const imageData = {};
    
    Object.entries(imageURIs).forEach(([key, uri]) => {
      // Convert data URI to Buffer for docx-templates
      if (uri.startsWith('data:image/')) {
        const base64Data = uri.split(',')[1];
        const buffer = Buffer.from(base64Data, 'base64');
        imageData[`image_${key}`] = buffer;
      }
    });
    
    return imageData;
  }

  /**
   * Prepare autofill data for template
   * @param {Array} autofillFields - Autofill field data
   * @returns {Object} Prepared autofill data
   */
  prepareAutofillData(autofillFields) {
    const autofillData = {};
    
    autofillFields.forEach(field => {
      autofillData[`autofill_${field.name}`] = `[AUTO: ${field.name}]`;
    });
    
    return autofillData;
  }

  /**
   * Prepare signatory data for template
   * @param {Array} signatoryFields - Signatory field data
   * @returns {Object} Prepared signatory data
   */
  prepareSignatoryData(signatoryFields) {
    const signatoryData = {};
    
    signatoryFields.forEach(field => {
      signatoryData[`signatory_${field.name}`] = `[SIGNATURE: ${field.name}]`;
    });
    
    return signatoryData;
  }

  /**
   * Generate final template with user inputs and image URIs
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @returns {Promise<string>} Final HTML with replacements
   */
  async generateFinalTemplate(templateId, userId) {
    try {
      this.initializeFirebase();
      const templateDoc = await this.getTemplate(templateId, userId);
      
      let html = templateDoc.htmlContent;
      
      // Replace user inputs
      Object.entries(templateDoc.userInputs || {}).forEach(([key, value]) => {
        const placeholderRegex = new RegExp(`\\{\\{input\\.${key}\\}\\}`, 'g');
        html = html.replace(placeholderRegex, value || '');
      });
      
      // Replace image URIs
      Object.entries(templateDoc.imageURIs || {}).forEach(([key, value]) => {
        const placeholderRegex = new RegExp(`\\{\\{img\\.${key}\\}\\}`, 'g');
        html = html.replace(placeholderRegex, `<img src="${value}" alt="${key}" style="max-width: 200px; height: auto;" />`);
      });
      
      // Replace autofill data (basic implementation)
      if (templateDoc.placeholders?.autofill) {
        templateDoc.placeholders.autofill.forEach(field => {
          const placeholderRegex = new RegExp(`\\{\\{af\\.${field.name}\\}\\}`, 'g');
          html = html.replace(placeholderRegex, `[AUTO: ${field.name}]`);
        });
      }
      
      // Replace signatory fields (basic implementation)
      if (templateDoc.placeholders?.signatory) {
        templateDoc.placeholders.signatory.forEach(field => {
          const placeholderRegex = new RegExp(`\\{\\{sign\\.${field.name}\\}\\}`, 'g');
          html = html.replace(placeholderRegex, `[SIGNATURE: ${field.name}]`);
        });
      }
      
      console.log('✅ Final template generated with user inputs and images');
      
      return html;
    } catch (error) {
      console.error('❌ Error generating final template:', error);
      throw error;
    }
  }

  /**
   * Get available autofill keys (traditional method - no AI)
   * @returns {Array} List of available autofill keys
   */
  getAvailableAutofillKeys() {
    // Traditional autofill keys without AI
    return [
      'employee.name',
      'employee.id',
      'employee.position',
      'employee.department',
      'employee.email',
      'employee.phone',
      'employee.address',
      'company.name',
      'company.address',
      'company.logo',
      'date.current',
      'date.effective',
      'date.expiry'
    ];
  }

  /**
   * Get a template by its ID
   * @param {string} templateId - ID of the template
   * @returns {Promise<Object>} Template data
   */
  async getTemplateById(templateId) {
    try {
      this.initializeFirebase();
      
      const templateDoc = await this.templatesCollection.doc(templateId).get();
      
      if (!templateDoc.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = templateDoc.data();
      
      return {
        id: templateDoc.id,
        ...templateData,
        createdAt: templateData.createdAt?.toDate(),
        updatedAt: templateData.updatedAt?.toDate()
      };
      
    } catch (error) {
      console.error('❌ Error getting template by ID:', error);
      throw error;
    }
  }

  /**
   * Get version history for a template
   * @param {string} templateId - Template ID
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Array of version documents
   */
  async getTemplateVersions(templateId, userId) {
    try {
      this.initializeFirebase();
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Get all versions from subcollection
      const versionsSnapshot = await templateRef
        .collection('versions')
        .orderBy('version', 'desc')
        .get();
      
      const versions = [];
      versionsSnapshot.forEach(doc => {
        const versionData = doc.data();
        versions.push({
          versionNumber: parseInt(doc.id),
          name: versionData.name,
          description: versionData.description,
          placeholderCount: Object.keys(versionData.placeholders || {}).length,
          archivedAt: versionData.archivedAt?.toDate(),
          archivedBy: versionData.archivedBy,
          fileSize: versionData.fileSize,
          originalFileName: versionData.originalFileName
        });
      });
      
      return versions;
      
    } catch (error) {
      console.error('❌ Error getting template versions:', error);
      throw error;
    }
  }

  /**
   * Restore a previous version of a template
   * @param {string} templateId - Template ID
   * @param {number} versionNumber - Version number to restore
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Restored template
   */
  async restoreTemplateVersion(templateId, versionNumber, userId) {
    try {
      this.initializeFirebase();
      console.log(`🔄 Restoring template ${templateId} to version ${versionNumber}...`);
      
      const templateRef = this.templatesCollection.doc(templateId);
      const template = await templateRef.get();
      
      if (!template.exists) {
        throw new Error('Template not found');
      }
      
      const templateData = template.data();
      
      // Check if user is admin or the creator
      const userDoc = await this.db.collection('users').doc(userId).get();
      const userData = userDoc.data();
      const isAdmin = userData?.role === 'admin' || userData?.role === 'sadmin';
      
      if (templateData.createdBy !== userId && !isAdmin) {
        throw new Error('Unauthorized: You do not have access to this template');
      }
      
      // Get the version to restore from subcollection
      const versionDoc = await templateRef
        .collection('versions')
        .doc(String(versionNumber))
        .get();
      
      if (!versionDoc.exists) {
        throw new Error(`Version ${versionNumber} not found`);
      }
      
      const versionData = versionDoc.data();
      
      // Archive current version before restoring
      console.log(`📦 Archiving current version ${templateData.version}...`);
      const currentVersionData = {
        ...templateData,
        archivedAt: Timestamp.now(),
        archivedBy: userId
      };
      delete currentVersionData.id;
      
      await templateRef
        .collection('versions')
        .doc(String(templateData.version))
        .set(currentVersionData);
      
      // Update template with restored version data
      // PRESERVE: id, latestVersion
      // UPDATE: everything else from the version
      const restoredData = {
        name: versionData.name,
        description: versionData.description,
        originalFileName: versionData.originalFileName,
        fileSize: versionData.fileSize,
        docxUrl: versionData.docxUrl,
        placeholders: versionData.placeholders,
        status: versionData.status,
        updatedAt: Timestamp.now(),
        version: versionNumber, // Set to restored version number
        isActive: versionData.isActive,
        formBuilder: versionData.formBuilder,
        userInputs: versionData.userInputs || {}
      };
      
      await templateRef.update(restoredData);
      
      console.log(`✅ Template restored to version ${versionNumber}`);
      
      // Get updated template
      const updatedTemplate = await templateRef.get();
      const updatedData = updatedTemplate.data();
      
      return {
        id: templateId,
        ...updatedData,
        createdAt: updatedData.createdAt?.toDate(),
        updatedAt: updatedData.updatedAt?.toDate()
      };
      
    } catch (error) {
      console.error('❌ Error restoring template version:', error);
      throw error;
    }
  }
}

module.exports = new TemplateService();
