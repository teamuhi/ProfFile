const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');

class DocumentService {
  constructor() {
    this.db = getFirestore('proffiledata');
    this.documentsCollection = this.db.collection('documents');
    this.usersCollection = this.db.collection('users');
    this.documentSettingsCollection = this.db.collection('documentSettings');
    this.storage = getStorage();
  }

  /**
   * Standard document structure for all document types
   * @param {string} userId - ID of the user who owns the document
   * @param {string} documentType - Type of document (PDS, SALN, etc.)
   * @param {Object} documentData - Specific data for the document type
   * @returns {Object} Standardized document object
   */
  createDocumentStructure(userId, documentType, documentData) {
    const isTemplateDocument = documentType.startsWith('TEMPLATE_');
    
    return {
      // Standard fields for all documents
      owner: this.db.doc(`users/${userId}`), // Reference to user document
      dateCreated: Timestamp.now(),
      dateModified: Timestamp.now(),
      documentType: documentType.toUpperCase(),
      timesDownloaded: 0,
      version: 1,
      status: 'draft', // draft, finalized, archived
      
      // Tagged users - users who have access to view this document
      taggedUsers: [], // Array of user IDs who can view this document
      
      // Document-specific data
      data: documentData,
      
      // Template-specific fields with enhanced version tracking
      ...(isTemplateDocument && {
        templateId: documentData.templateId || documentType, // Use documentType as fallback if templateId not provided
        templateName: documentData.templateName || 'Untitled Template', // Fallback for templateName
        templateVersion: documentData.templateVersion || 1, // Store the specific template version used
        submittedAt: documentData.submittedAt || Timestamp.now(),
        submittedBy: documentData.submittedBy || userId,
        
        // Store template structure for version compatibility checks
        templateSnapshot: {
          placeholders: documentData.templatePlaceholders,
          formBuilder: documentData.templateFormBuilder,
          capturedAt: Timestamp.now()
        }
      }),
      
      // Enhanced metadata with better tracking
      metadata: {
        createdBy: userId,
        lastModifiedBy: userId,
        tags: [], // For categorization/search
        notes: '', // User notes about the document
        title: documentData.title || `${documentType} Document`,
        description: documentData.description || `Document created on ${new Date().toLocaleDateString()}`,
        
        // Template-specific metadata
        ...(isTemplateDocument && {
          isTemplateBased: true,
          templateId: documentData.templateId || documentType, // Fallback to documentType
          templateVersion: documentData.templateVersion || 1,
          originalTemplateStructure: {
            placeholderCount: documentData.templatePlaceholders ? Object.keys(documentData.templatePlaceholders).length : 0,
            hasFormBuilder: !!(documentData.templateFormBuilder && documentData.templateFormBuilder.categories),
            categoryCount: documentData.templateFormBuilder?.categories?.length || 0
          }
        })
      }
    };
  }

  /**
   * Save a new document to Firestore
   * @param {string} userId - ID of the user
   * @param {string} documentType - Type of document
   * @param {Object} documentData - Document-specific data
   * @returns {Promise<Object>} Created document with ID
   */
  async saveDocument(userId, documentType, documentData) {
    try {
      // Verify user exists
      const userDoc = await this.usersCollection.doc(userId).get();
      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      // Create standardized document structure
      const docStructure = this.createDocumentStructure(userId, documentType, documentData);
      
      // Save to Firestore
      const docRef = await this.documentsCollection.add(docStructure);
      
      console.log(`📄 Document saved with ID: ${docRef.id}`);
      
      return {
        id: docRef.id,
        ...docStructure,
        dateCreated: this.safeToDate(docStructure.dateCreated),
        dateModified: this.safeToDate(docStructure.dateModified)
      };
    } catch (error) {
      console.error('❌ Error saving document:', error);
      throw error;
    }
  }

  /**
   * Update an existing document
   * @param {string} documentId - ID of the document to update
   * @param {string} userId - ID of the user making the update
   * @param {Object} updateData - Data to update
   * @returns {Promise<Object>} Updated document
   */
  async updateDocument(documentId, userId, updateData) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      // Update document
      const updates = {
        data: updateData,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      };

      await docRef.update(updates);
      
      const updatedDoc = await docRef.get();
      const updatedData = updatedDoc.data();
      
      return {
        id: documentId,
        ...updatedData,
        dateCreated: this.safeToDate(updatedData.dateCreated),
        dateModified: this.safeToDate(updatedData.dateModified)
      };
    } catch (error) {
      console.error('❌ Error updating document:', error);
      throw error;
    }
  }

  /**
   * Update document status only (draft, finalized, archived)
   * @param {string} documentId - Document ID
   * @param {string} userId - User ID making the update
   * @param {string} status - New status value
   * @returns {Promise<Object>} Updated document
   */
  async updateDocumentStatus(documentId, userId, status) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      // Validate status
      const validStatuses = ['draft', 'finalized', 'archived'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      }

      // Update only the status
      const updates = {
        status: status,
        dateModified: Timestamp.now()
      };

      await docRef.update(updates);
      
      const updatedDoc = await docRef.get();
      const updatedData = updatedDoc.data();
      
      return {
        id: documentId,
        ...updatedData,
        dateCreated: this.safeToDate(updatedData.dateCreated),
        dateModified: this.safeToDate(updatedData.dateModified)
      };
    } catch (error) {
      console.error('❌ Error updating document status:', error);
      throw error;
    }
  }

  /**
   * Safe conversion of Firestore timestamp to Date
   * Handles already-converted dates, null values, and invalid data
   * @param {*} timestamp - Firestore timestamp or value
   * @returns {Date} Converted date or current date if invalid
   */
  safeToDate(timestamp) {
    if (!timestamp) {
      return new Date();
    }
    // If already a Date, return it
    if (timestamp instanceof Date) {
      return timestamp;
    }
    // If it's a Firestore Timestamp with toDate method, call it
    if (timestamp && typeof timestamp.toDate === 'function') {
      return timestamp.toDate();
    }
    // If it's a number (milliseconds), convert it
    if (typeof timestamp === 'number') {
      return new Date(timestamp);
    }
    // Fallback to current date for invalid data
    console.warn('⚠️ Invalid timestamp encountered, using current date:', timestamp);
    return new Date();
  }

  /**
   * Get documents for a specific user
   * @param {string} userId - ID of the user
   * @param {string} documentType - Optional filter by document type
   * @returns {Promise<Array>} User's documents
   */
  async getUserDocuments(userId, documentType = null) {
    try {
      const userRef = this.db.doc(`users/${userId}`);
      let query = this.documentsCollection.where('owner', '==', userRef);
      
      if (documentType) {
        query = query.where('documentType', '==', documentType.toUpperCase());
      }
      
      const snapshot = await query.orderBy('dateModified', 'desc').get();
      
      const documents = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        
        // Resolve owner reference to get owner data
        const ownerRef = data.owner;
        const ownerDoc = await ownerRef.get();
        const ownerData = ownerDoc.exists ? { uid: ownerDoc.id, ...ownerDoc.data() } : null;
        
        documents.push({
          id: doc.id,
          ...data,
          owner: ownerData,
          dateCreated: this.safeToDate(data.dateCreated),
          dateModified: this.safeToDate(data.dateModified)
        });
      }
      
      return documents;
    } catch (error) {
      console.error('❌ Error getting user documents:', error);
      throw error;
    }
  }

  /**
   * Get a specific document by ID
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the requesting user
   * @returns {Promise<Object>} Document data
   */
  async getDocument(documentId, userId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document OR is tagged
      const ownerRef = docData.owner;
      const isOwner = ownerRef.id === userId;
      const taggedUsers = docData.taggedUsers || [];
      const isTagged = taggedUsers.includes(userId);
      
      if (!isOwner && !isTagged) {
        throw new Error('Unauthorized: You do not have access to this document');
      }

      return {
        id: documentId,
        ...docData,
        dateCreated: this.safeToDate(docData.dateCreated),
        dateModified: this.safeToDate(docData.dateModified),
        isOwner: isOwner,
        isTagged: isTagged
      };
    } catch (error) {
      console.error('❌ Error getting document:', error);
      throw error;
    }
  }

  /**
   * Increment download count for a document
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user downloading
   * @returns {Promise<void>}
   */
  async incrementDownloadCount(documentId, userId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      const ownerRef = docData.owner;
      
      // Allow both owner and tagged users to download
      const isOwner = ownerRef.id === userId;
      const taggedUsers = docData.taggedUsers || [];
      const isTagged = taggedUsers.includes(userId);
      
      if (!isOwner && !isTagged) {
        throw new Error('Unauthorized: You do not have access to this document');
      }

      await docRef.update({
        timesDownloaded: FieldValue.increment(1)
      });
      
      console.log(`📊 Download count incremented for document: ${documentId}`);
    } catch (error) {
      console.error('❌ Error incrementing download count:', error);
      throw error;
    }
  }

  /**
   * Delete a document
   * @param {string} documentId - ID of the document to delete
   * @param {string} userId - ID of the user requesting deletion
   * @returns {Promise<void>}
   */
  async deleteDocument(documentId, userId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      const ownerRef = docData.owner;
      
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      await docRef.delete();
      console.log(`🗑️ Document deleted: ${documentId}`);
    } catch (error) {
      console.error('❌ Error deleting document:', error);
      throw error;
    }
  }

  /**
   * Check template version compatibility for a document
   * @param {string} documentId - ID of the document to check
   * @param {string} userId - ID of the user
   * @param {Object} currentTemplate - Current template data for comparison
   * @returns {Promise<Object>} Compatibility check results
   */
  async checkTemplateVersionCompatibility(documentId, userId, currentTemplate) {
    try {
      const doc = await this.getDocument(documentId, userId);
      
      if (!doc.templateId || !doc.templateVersion) {
        return {
          compatible: true,
          status: 'non-template',
          message: 'Document is not template-based'
        };
      }

      // Check if template IDs match
      if (doc.templateId !== currentTemplate.id) {
        return {
          compatible: false,
          status: 'different-template',
          message: 'Document was created from a different template',
          documentTemplate: doc.templateId,
          currentTemplate: currentTemplate.id
        };
      }

      // Check version compatibility
      const documentVersion = doc.templateVersion;
      const currentVersion = currentTemplate.version || 1;

      if (documentVersion === currentVersion) {
        return {
          compatible: true,
          status: 'exact-match',
          message: 'Document template version matches current version',
          version: documentVersion
        };
      }

      // Version mismatch - check structural compatibility
      let structuralChanges = [];
      
      if (doc.templateSnapshot && doc.templateSnapshot.placeholders && currentTemplate.placeholders) {
        const docPlaceholders = Object.keys(doc.templateSnapshot.placeholders);
        const currentPlaceholders = Object.keys(currentTemplate.placeholders);
        
        // Check for removed placeholders
        const removedPlaceholders = docPlaceholders.filter(p => !currentPlaceholders.includes(p));
        if (removedPlaceholders.length > 0) {
          structuralChanges.push(`Removed placeholders: ${removedPlaceholders.join(', ')}`);
        }
        
        // Check for added placeholders
        const addedPlaceholders = currentPlaceholders.filter(p => !docPlaceholders.includes(p));
        if (addedPlaceholders.length > 0) {
          structuralChanges.push(`Added placeholders: ${addedPlaceholders.join(', ')}`);
        }
      }

      return {
        compatible: structuralChanges.length === 0,
        status: structuralChanges.length === 0 ? 'compatible-version-diff' : 'incompatible-structure',
        message: structuralChanges.length === 0 
          ? `Document version ${documentVersion} is compatible with current version ${currentVersion}`
          : `Structural changes detected between versions ${documentVersion} and ${currentVersion}`,
        documentVersion,
        currentVersion,
        changes: structuralChanges
      };
      
    } catch (error) {
      console.error('❌ Error checking template version compatibility:', error);
      return {
        compatible: false,
        status: 'error',
        message: 'Error checking compatibility: ' + error.message
      };
    }
  }

  /**
   * Get document settings by document type
   * @param {string} documentType - Type of document (TRF, PDS, etc.)
   * @returns {Promise<Object|null>} Document settings or null if not found
   */
  async getDocumentSettings(documentType) {
    try {
      console.log(`📋 Fetching document settings for: ${documentType}`);
      
      const docRef = this.documentSettingsCollection.doc(documentType.toUpperCase());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        console.log(`⚠️ No document settings found for: ${documentType}`);
        return null;
      }
      
      const settings = doc.data();
      console.log(`✅ Document settings found for ${documentType}:`, settings);
      return settings;
    } catch (error) {
      console.error(`❌ Error fetching document settings for ${documentType}:`, error);
      throw error;
    }
  }

  /**
   * Save or update document settings
   * @param {string} documentType - Type of document
   * @param {Object} settings - Settings object
   * @returns {Promise<void>}
   */
  async saveDocumentSettings(documentType, settings) {
    try {
      console.log(`💾 Saving document settings for: ${documentType}`);
      
      const docRef = this.documentSettingsCollection.doc(documentType.toUpperCase());
      await docRef.set({
        ...settings,
        lastUpdated: Timestamp.now(),
        documentType: documentType.toUpperCase()
      }, { merge: true });
      
      console.log(`✅ Document settings saved for: ${documentType}`);
    } catch (error) {
      console.error(`❌ Error saving document settings for ${documentType}:`, error);
      throw error;
    }
  }

  /**
   * Get all document settings
   * @returns {Promise<Array>} Array of all document settings
   */
  async getAllDocumentSettings() {
    try {
      console.log('📋 Fetching all document settings');
      
      const snapshot = await this.documentSettingsCollection.get();
      const settings = [];
      
      snapshot.forEach(doc => {
        settings.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      console.log(`✅ Found ${settings.length} document settings`);
      return settings;
    } catch (error) {
      console.error('❌ Error fetching all document settings:', error);
      throw error;
    }
  }

  /**
   * Start tracking for a document
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user requesting tracking
   * @returns {Promise<Object>} Tracking data
   */
  async startDocumentTracking(documentId, userId, mode = 'admin') {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      // Check if tracking already exists
      if (docData.tracking) {
        throw new Error('Document tracking already started');
      }

      // Validate tracking mode
      const validModes = ['admin', 'self'];
      if (!validModes.includes(mode)) {
        throw new Error(`Invalid tracking mode. Valid modes: ${validModes.join(', ')}`);
      }

      // Create tracking structure based on mode
      const trackingData = {
        isActive: true,
        mode: mode,
        dateStarted: Timestamp.now(),
        startedBy: userId,
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: userId,
        steps: [],
        comments: []
      };

      // Add mode-specific fields
      if (mode === 'admin') {
        trackingData.receivingStatus = null;
        trackingData.resultStatus = null;
      } else if (mode === 'self') {
        trackingData.currentStep = null;
        trackingData.completedSteps = [];
        trackingData.customSteps = [];
      }

      // Update document with tracking data
      await docRef.update({
        tracking: trackingData,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Document tracking started for document: ${documentId} in ${mode} mode`);
      
      return {
        documentId,
        tracking: trackingData
      };
    } catch (error) {
      console.error('❌ Error starting document tracking:', error);
      throw error;
    }
  }

  /**
   * Update receiving status for a document
   * @param {string} documentId - ID of the document
   * @param {string} adminId - ID of the admin updating
   * @param {string} status - Receiving status
   * @param {string} comment - Optional comment
   * @param {Object} file - File object (receiving copy)
   * @returns {Promise<Object>} Updated tracking data
   */
  async updateReceivingStatus(documentId, adminId, status, comment = '', file) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      // Validate status
      const validStatuses = ['Received', 'Partially Received', 'Permanently Received', 'Rejected'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid receiving status. Valid statuses: ${validStatuses.join(', ')}`);
      }

      // Validate that file is provided
      if (!file) {
        throw new Error('Receiving copy file is required');
      }

      // Upload file to Firebase Storage
      console.log(`📷 Uploading receiving copy file...`);
      const bucket = this.storage.bucket();
      const timestamp = Date.now();
      const fileExtension = file.originalname.split('.').pop();
      const filePath = `tracking/${documentId}/receiving-copy-${timestamp}.${fileExtension}`;
      const storageFile = bucket.file(filePath);

      await storageFile.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
          metadata: {
            uploadedBy: adminId,
            uploadedAt: new Date().toISOString(),
            documentId: documentId,
            status: status
          }
        }
      });

      // Make file publicly accessible
      await storageFile.makePublic();
      const fileUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
      console.log(`✅ Receiving copy uploaded: ${fileUrl}`);

      // Update tracking data
      const updatedTracking = {
        ...docData.tracking,
        receivingStatus: status,
        receivingCopy: {
          url: fileUrl,
          filename: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          uploadedBy: adminId,
          uploadedAt: Timestamp.now()
        },
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: adminId
      };

      // Add comment if provided
      if (comment) {
        updatedTracking.comments.push({
          type: 'receiving_status_update',
          content: comment,
          author: adminId,
          timestamp: Timestamp.now()
        });
      }

      // Add step for status change
      updatedTracking.steps.push({
        title: `Receiving Status: ${status}`,
        description: comment || `Document status updated to ${status}`,
        timestamp: Timestamp.now(),
        updatedBy: adminId,
        type: 'status_update',
        attachmentUrl: fileUrl
      });

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': adminId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Receiving status updated for document: ${documentId} to ${status}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error updating receiving status:', error);
      throw error;
    }
  }

  /**
   * Add a processing step to document tracking
   * @param {string} documentId - ID of the document
   * @param {string} adminId - ID of the admin adding the step
   * @param {string} title - Step title
   * @param {string} description - Step description
   * @param {string} attachmentUrl - Optional attachment URL
   * @returns {Promise<Object>} Updated tracking data
   */
  async addTrackingStep(documentId, adminId, title, description, attachmentUrl = null) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      if (!docData.tracking.receivingStatus) {
        throw new Error('Receiving status must be set before adding steps');
      }

      // Add new step
      const newStep = {
        title,
        description,
        timestamp: Timestamp.now(),
        updatedBy: adminId,
        type: 'process_step'
      };
      
      // Add attachment URL if provided
      if (attachmentUrl) {
        newStep.attachmentUrl = attachmentUrl;
      }

      const updatedTracking = {
        ...docData.tracking,
        steps: [...docData.tracking.steps, newStep],
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: adminId
      };

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': adminId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Step added to document tracking: ${documentId}${attachmentUrl ? ' with attachment' : ''}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error adding tracking step:', error);
      throw error;
    }
  }

  /**
   * Add attachments to document tracking
   * @param {string} documentId - ID of the document
   * @param {Array} attachments - Array of attachment objects
   * @returns {Promise<Object>} Updated tracking data
   */
  async addTrackingAttachments(documentId, attachments) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      if (!docData.tracking) {
        throw new Error('Document tracking not initialized');
      }

      // Get existing attachments or initialize empty array
      const existingAttachments = docData.tracking.attachments || [];

      // Check total attachment limit
      if (existingAttachments.length + attachments.length > 2) {
        throw new Error('Maximum 2 attachments allowed per document');
      }

      // Add new attachments
      const updatedTracking = {
        ...docData.tracking,
        attachments: [...existingAttachments, ...attachments],
        lastUpdated: Timestamp.now()
      };

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        version: FieldValue.increment(1)
      });

      console.log(`📎 Attachments added to document tracking: ${documentId}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error adding tracking attachments:', error);
      throw error;
    }
  }

  /**
   * Update result status for a document
   * @param {string} documentId - ID of the document
   * @param {string} adminId - ID of the admin updating
   * @param {string} status - Result status
   * @param {string} comment - Optional comment
   * @param {string} attachmentUrl - Optional attachment URL
   * @returns {Promise<Object>} Updated tracking data
   */
  async updateResultStatus(documentId, adminId, status, comment = '', attachmentUrl = null) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      // Validate status
      const validStatuses = ['Done', 'Returned', 'Returned with Comments'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid result status. Valid statuses: ${validStatuses.join(', ')}`);
      }

      // Validate status combinations
      if (status === 'Done' && docData.tracking.receivingStatus !== 'Permanently Received') {
        throw new Error('Done status is only applicable for Permanently Received documents');
      }

      // Update tracking data
      const updatedTracking = {
        ...docData.tracking,
        resultStatus: status,
        isActive: false, // Close tracking when result is set
        dateCompleted: Timestamp.now(),
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: adminId
      };

      // Add comment if provided
      if (comment) {
        updatedTracking.comments.push({
          type: 'result_status_update',
          content: comment,
          author: adminId,
          timestamp: Timestamp.now()
        });
      }

      // Add final step
      const finalStep = {
        title: `Result: ${status}`,
        description: comment || `Document processing completed with status: ${status}`,
        timestamp: Timestamp.now(),
        updatedBy: adminId,
        type: 'result'
      };
      
      // Add attachment URL if provided
      if (attachmentUrl) {
        finalStep.attachmentUrl = attachmentUrl;
      }
      
      updatedTracking.steps.push(finalStep);

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': adminId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Result status updated for document: ${documentId} to ${status}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error updating result status:', error);
      throw error;
    }
  }

  /**
   * Get document tracking information
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the requesting user
   * @returns {Promise<Object>} Tracking data
   */
  async getDocumentTracking(documentId, userId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Verbose logging for single document tracking
      console.log('🔍 Backend - Single document raw data:', docData);
      console.log('🔍 Backend - Single document tracking:', docData.tracking);
      
      if (docData.tracking) {
        console.log('🔍 Backend - Single document dateStarted:', docData.tracking.dateStarted, 'Type:', typeof docData.tracking.dateStarted);
        console.log('🔍 Backend - Single document lastUpdated:', docData.tracking.lastUpdated, 'Type:', typeof docData.tracking.lastUpdated);
        console.log('🔍 Backend - Single document dateCompleted:', docData.tracking.dateCompleted, 'Type:', typeof docData.tracking.dateCompleted);
        
        if (docData.tracking.steps) {
          docData.tracking.steps.forEach((step, index) => {
            console.log(`🔍 Backend - Single document step ${index} timestamp:`, step.timestamp, 'Type:', typeof step.timestamp);
          });
        }
        
        if (docData.tracking.comments) {
          docData.tracking.comments.forEach((comment, index) => {
            console.log(`🔍 Backend - Single document comment ${index} timestamp:`, comment.timestamp, 'Type:', typeof comment.timestamp);
          });
        }
      }
      
      // Check if user owns the document or is admin
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        // For now, allow access if user owns the document
        // TODO: Add admin role check here
        throw new Error('Unauthorized: Access denied');
      }

      if (!docData.tracking) {
        return {
          documentId,
          tracking: null
        };
      }

      // Convert timestamps to dates
      const convertedDateStarted = this.safeToDate(docData.tracking.dateStarted);
      const convertedLastUpdated = this.safeToDate(docData.tracking.lastUpdated);
      const convertedDateCompleted = this.safeToDate(docData.tracking.dateCompleted);
      
      console.log('🔍 Backend - Single document converted dateStarted:', convertedDateStarted, 'Type:', typeof convertedDateStarted);
      console.log('🔍 Backend - Single document converted lastUpdated:', convertedLastUpdated, 'Type:', typeof convertedLastUpdated);
      console.log('🔍 Backend - Single document converted dateCompleted:', convertedDateCompleted, 'Type:', typeof convertedDateCompleted);
      
      const tracking = {
        ...docData.tracking,
        dateStarted: convertedDateStarted,
        lastUpdated: convertedLastUpdated,
        dateCompleted: convertedDateCompleted,
        steps: docData.tracking.steps.map(step => {
          const convertedTimestamp = this.safeToDate(step.timestamp);
          console.log(`🔍 Backend - Single document converted step timestamp:`, convertedTimestamp, 'Type:', typeof convertedTimestamp);
          return {
            ...step,
            timestamp: convertedTimestamp
          };
        }),
        comments: docData.tracking.comments.map(comment => {
          const convertedTimestamp = this.safeToDate(comment.timestamp);
          console.log(`🔍 Backend - Single document converted comment timestamp:`, convertedTimestamp, 'Type:', typeof convertedTimestamp);
          return {
            ...comment,
            timestamp: convertedTimestamp
          };
        })
      };

      const result = {
        documentId,
        tracking
      };
      
      console.log('🔍 Backend - Single document final result:', result);
      return result;
    } catch (error) {
      console.error('❌ Error getting document tracking:', error);
      throw error;
    }
  }

  /**
   * Get all documents with active tracking (for admin view)
   * @param {string} adminId - ID of the admin
   * @returns {Promise<Array>} Array of documents with tracking
   */
  async getAllTrackedDocuments(adminId) {
    try {
      // Query documents that have tracking data (both active and completed)
      const snapshot = await this.documentsCollection
        .where('tracking', '!=', null)
        .orderBy('tracking.dateStarted', 'desc')
        .get();
      
      const documents = [];
      
      // Get all unique owner IDs to fetch user data in batch
      const ownerIds = new Set();
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data.owner && data.owner.id) {
          ownerIds.add(data.owner.id);
        }
      });
      
      // Fetch all user data in batch
      const userService = require('./userService');
      const userDataMap = new Map();
      
      for (const ownerId of ownerIds) {
        try {
          const userData = await userService.getUser(ownerId);
          if (userData) {
            userDataMap.set(ownerId, userData);
          }
        } catch (error) {
          console.error(`❌ Error fetching user data for ${ownerId}:`, error);
        }
      }
      
      snapshot.forEach(doc => {
        const data = doc.data();
        
        // Verbose logging for date objects
        console.log('🔍 Backend - Raw document data:', doc.id, data);
        console.log('🔍 Backend - Raw dateCreated:', data.dateCreated, 'Type:', typeof data.dateCreated);
        console.log('🔍 Backend - Raw dateModified:', data.dateModified, 'Type:', typeof data.dateModified);
        
        if (data.tracking) {
          console.log('🔍 Backend - Raw tracking.dateStarted:', data.tracking.dateStarted, 'Type:', typeof data.tracking.dateStarted);
          console.log('🔍 Backend - Raw tracking.lastUpdated:', data.tracking.lastUpdated, 'Type:', typeof data.tracking.lastUpdated);
          
          if (data.tracking.steps) {
            data.tracking.steps.forEach((step, index) => {
              console.log(`🔍 Backend - Raw step ${index} timestamp:`, step.timestamp, 'Type:', typeof step.timestamp);
            });
          }
          
          if (data.tracking.comments) {
            data.tracking.comments.forEach((comment, index) => {
              console.log(`🔍 Backend - Raw comment ${index} timestamp:`, comment.timestamp, 'Type:', typeof comment.timestamp);
            });
          }
        }
        
        // Convert dates
        const convertedDateCreated = this.safeToDate(data.dateCreated);
        const convertedDateModified = this.safeToDate(data.dateModified);
        const convertedDateStarted = this.safeToDate(data.tracking.dateStarted);
        const convertedLastUpdated = this.safeToDate(data.tracking.lastUpdated);
        
        console.log('🔍 Backend - Converted dateCreated:', convertedDateCreated, 'Type:', typeof convertedDateCreated);
        console.log('🔍 Backend - Converted dateModified:', convertedDateModified, 'Type:', typeof convertedDateModified);
        console.log('🔍 Backend - Converted dateStarted:', convertedDateStarted, 'Type:', typeof convertedDateStarted);
        console.log('🔍 Backend - Converted lastUpdated:', convertedLastUpdated, 'Type:', typeof convertedLastUpdated);
        
        // Get owner user data
        const ownerUserData = userDataMap.get(data.owner.id) || null;
        const ownerName = ownerUserData ? 
          `${ownerUserData.firstName || ''} ${ownerUserData.lastName || ''}`.trim() || 
          ownerUserData.displayName || 
          ownerUserData.email || 
          data.owner.id : 
          data.owner.id;
        
        const document = {
          id: doc.id,
          documentType: data.documentType,
          data: data.data || null, // Include the data field with title, templateName, formData, etc.
          dateCreated: convertedDateCreated,
          dateModified: convertedDateModified,
          owner: {
            id: data.owner.id,
            name: ownerName,
            email: ownerUserData?.email || null,
            displayName: ownerUserData?.displayName || null
          },
          tracking: {
            ...data.tracking,
            dateStarted: convertedDateStarted,
            lastUpdated: convertedLastUpdated,
            steps: data.tracking.steps.map(step => {
              const convertedTimestamp = this.safeToDate(step.timestamp);
              console.log(`🔍 Backend - Converted step timestamp:`, convertedTimestamp, 'Type:', typeof convertedTimestamp);
              return {
                ...step,
                timestamp: convertedTimestamp
              };
            }),
            comments: data.tracking.comments.map(comment => {
              const convertedTimestamp = this.safeToDate(comment.timestamp);
              console.log(`🔍 Backend - Converted comment timestamp:`, convertedTimestamp, 'Type:', typeof convertedTimestamp);
              return {
                ...comment,
                timestamp: convertedTimestamp
              };
            })
          }
        };
        
        console.log('🔍 Backend - Final document object:', document);
        documents.push(document);
      });
      
      console.log(`📋 Found ${documents.length} tracked documents`);
      return documents;
    } catch (error) {
      console.error('❌ Error getting tracked documents:', error);
      throw error;
    }
  }

  // ===== SELF-TRACKING METHODS =====

  /**
   * Add a custom step to self-tracking
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user adding step
   * @param {string} title - Step title
   * @param {string} description - Step description
   * @returns {Promise<Object>} Updated tracking data
   */
  async addSelfTrackingStep(documentId, userId, title, description) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      if (docData.tracking.mode !== 'self') {
        throw new Error('This method is only for self-tracking mode');
      }

      // Create new custom step
      const newStep = {
        id: `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title,
        description,
        status: 'pending', // pending, in_progress, completed
        createdAt: Timestamp.now(),
        createdBy: userId,
        completedAt: null,
        completedBy: null
      };

      const updatedTracking = {
        ...docData.tracking,
        customSteps: [...docData.tracking.customSteps, newStep],
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: userId
      };

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Custom step added to self-tracking for document: ${documentId}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error adding self-tracking step:', error);
      throw error;
    }
  }

  /**
   * Update step status in self-tracking
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user updating
   * @param {string} stepId - ID of the step to update
   * @param {string} status - New status (pending, in_progress, completed)
   * @param {string} comment - Optional comment
   * @returns {Promise<Object>} Updated tracking data
   */
  async updateSelfTrackingStepStatus(documentId, userId, stepId, status, comment = '') {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      if (docData.tracking.mode !== 'self') {
        throw new Error('This method is only for self-tracking mode');
      }

      // Validate status
      const validStatuses = ['pending', 'in_progress', 'completed'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid status. Valid statuses: ${validStatuses.join(', ')}`);
      }

      // Find and update the step
      const updatedCustomSteps = docData.tracking.customSteps.map(step => {
        if (step.id === stepId) {
          const updatedStep = {
            ...step,
            status,
            updatedAt: Timestamp.now(),
            updatedBy: userId
          };

          // Set completion details if status is completed
          if (status === 'completed') {
            updatedStep.completedAt = Timestamp.now();
            updatedStep.completedBy = userId;
          }

          return updatedStep;
        }
        return step;
      });

      // Check if step was found
      const stepExists = updatedCustomSteps.some(step => step.id === stepId);
      if (!stepExists) {
        throw new Error('Step not found');
      }

      const updatedTracking = {
        ...docData.tracking,
        customSteps: updatedCustomSteps,
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: userId
      };

      // Add comment if provided
      if (comment) {
        updatedTracking.comments.push({
          type: 'step_status_update',
          content: comment,
          author: userId,
          timestamp: Timestamp.now(),
          stepId: stepId
        });
      }

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Step status updated for self-tracking document: ${documentId}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error updating self-tracking step status:', error);
      throw error;
    }
  }

  /**
   * Delete a custom step from self-tracking
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user deleting
   * @param {string} stepId - ID of the step to delete
   * @returns {Promise<Object>} Updated tracking data
   */
  async deleteSelfTrackingStep(documentId, userId, stepId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      if (docData.tracking.mode !== 'self') {
        throw new Error('This method is only for self-tracking mode');
      }

      // Remove the step
      const updatedCustomSteps = docData.tracking.customSteps.filter(step => step.id !== stepId);
      
      // Check if step was found
      if (updatedCustomSteps.length === docData.tracking.customSteps.length) {
        throw new Error('Step not found');
      }

      const updatedTracking = {
        ...docData.tracking,
        customSteps: updatedCustomSteps,
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: userId
      };

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Step deleted from self-tracking document: ${documentId}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error deleting self-tracking step:', error);
      throw error;
    }
  }

  /**
   * Complete self-tracking (mark as finished)
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user completing
   * @param {string} finalComment - Optional final comment
   * @returns {Promise<Object>} Updated tracking data
   */
  async completeSelfTracking(documentId, userId, finalComment = '') {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user owns the document
      const ownerRef = docData.owner;
      if (ownerRef.id !== userId) {
        throw new Error('Unauthorized: User does not own this document');
      }

      if (!docData.tracking || !docData.tracking.isActive) {
        throw new Error('Document tracking not active');
      }

      if (docData.tracking.mode !== 'self') {
        throw new Error('This method is only for self-tracking mode');
      }

      const updatedTracking = {
        ...docData.tracking,
        isActive: false,
        dateCompleted: Timestamp.now(),
        completedBy: userId,
        lastUpdated: Timestamp.now(),
        lastUpdatedBy: userId
      };

      // Add final comment if provided
      if (finalComment) {
        updatedTracking.comments.push({
          type: 'tracking_completed',
          content: finalComment,
          author: userId,
          timestamp: Timestamp.now()
        });
      }

      await docRef.update({
        tracking: updatedTracking,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': userId,
        version: FieldValue.increment(1)
      });

      console.log(`📋 Self-tracking completed for document: ${documentId}`);
      
      return {
        documentId,
        tracking: updatedTracking
      };
    } catch (error) {
      console.error('❌ Error completing self-tracking:', error);
      throw error;
    }
  }

  /**
   * Generate a PDF preview of a template-based document
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the requesting user
   * @returns {Promise<Object>} Preview URL and metadata
   */
  async generateDocumentPreview(documentId, userId) {
    const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    try {
      // Step 1: Get the document
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      
      // Check if user has access to the document (owner OR tagged)
      const ownerRef = docData.owner;
      const isOwner = ownerRef.id === userId;
      const taggedUsers = docData.taggedUsers || [];
      const isTagged = taggedUsers.includes(userId);
      
      if (!isOwner && !isTagged) {
        throw new Error('Unauthorized: You do not have access to this document');
      }

      // Check if it's a template-based document
      if (!docData.documentType.startsWith('TEMPLATE_')) {
        throw new Error('This is not a template-based document');
      }

      // Check if preview exists for current document version
      const previewCacheKey = `preview_${documentId}_v${docData.version}`;
      const existingPreview = await this.checkExistingPreview(previewCacheKey);
      
      if (existingPreview) {
        return {
          url: existingPreview,
          fileName: `preview_${documentId}_v${docData.version}.pdf`,
          cached: true,
          documentVersion: docData.version
        };
      }

      // Step 2: Get the template data
      if (!docData.data?.templateId) {
        throw new Error('Template ID not found in document data');
      }

      const templateService = require('./templateService');
      const template = await templateService.getTemplateById(docData.data.templateId);
      
      if (!template) {
        throw new Error('Template not found');
      }

      // Step 3: Generate the document with placeholder replacement
      const processedDocumentUrl = await this.processTemplateDocument(
        template, 
        docData.data.formData,
        userId,
        previewCacheKey,
        requestId
      );

      console.log(`✅ [${requestId}] [generateDocumentPreview] Document preview generated successfully`);
      console.log(`✅ [${requestId}] [generateDocumentPreview] Preview URL:`, processedDocumentUrl);
      
      return {
        url: processedDocumentUrl,
        fileName: `preview_${documentId}_v${docData.version}.pdf`,
        cached: false,
        documentVersion: docData.version
      };

    } catch (error) {
      console.error('❌ Error generating document preview:', error);
      throw error;
    }
  }

  /**
   * Check if a preview already exists in Firebase Storage
   * @param {string} cacheKey - Cache key for the preview
   * @returns {Promise<string|null>} Preview URL if exists, null otherwise
   */
  async checkExistingPreview(cacheKey) {
    try {
      const { getStorage } = require('firebase-admin/storage');
      const bucket = getStorage().bucket();
      const file = bucket.file(`previews/${cacheKey}.pdf`);
      
      const [exists] = await file.exists();
      if (exists) {
        // Check if file is less than 1 hour old
        const [metadata] = await file.getMetadata();
        const createdTime = new Date(metadata.timeCreated);
        const now = new Date();
        const hoursDiff = (now - createdTime) / (1000 * 60 * 60);
        
        if (hoursDiff < 1) {
          // Generate signed URL for the cached preview
          const [url] = await file.getSignedUrl({
            action: 'read',
            expires: Date.now() + 60 * 60 * 1000 // 1 hour from now
          });
          return url;
        }
      }
      return null;
    } catch (error) {
      console.error('⚠️ Error checking existing preview:', error);
      return null;
    }
  }

  /**
   * Process template document by replacing placeholders and converting to PDF
   * Uses style-preserving methods from template management system
   * @param {Object} template - Template document from Firestore
   * @param {Object} formData - Form data to replace placeholders
   * @param {string} userId - ID of the document owner for fetching autofill data
   * @param {string} cacheKey - Cache key for storing the result
   * @param {string} requestId - Request ID for logging
   * @returns {Promise<string>} URL to the generated PDF
   */
  async processTemplateDocument(template, formData, userId, cacheKey, requestId = 'no-id') {
    try {
      const { getStorage } = require('firebase-admin/storage');
      const axios = require('axios');
      const DocumentProcessor = require('../utils/documentProcessor');
      const PDFConverter = require('../utils/pdfConverter');
      const userService = require('./userService');
      
      // Step 1: Download the DOCX template
      const response = await axios.get(template.docxUrl, {
        responseType: 'arraybuffer'
      });
      const templateBuffer = Buffer.from(response.data);
      
      // Step 2: Prepare flat data structure for placeholder replacement
      const placeholderData = {};
      
      // Fetch user data for autofill placeholders
      let userData = null;
      if (userId) {
        try {
          userData = await userService.getUser(userId);
        } catch (error) {
          console.error(`Failed to fetch user data:`, error.message);
        }
      }
      
      // Create a mapping of simple keys to their actual placeholder names from template
      const placeholderMapping = {};
      if (template.placeholders && typeof template.placeholders === 'object') {
        Object.keys(template.placeholders).forEach(fullPlaceholderName => {
          const parts = fullPlaceholderName.split('.');
          if (parts.length === 2) {
            const fieldName = parts[1];
            placeholderMapping[fieldName] = fullPlaceholderName;
          }
        });
      }
      
      // Process form data and create flat placeholder keys
      if (formData && typeof formData === 'object') {
        for (const [key, value] of Object.entries(formData)) {
          // Skip metadata fields
          if (['submittedBy', 'submittedAt', 'templateId', 'templateName', 'templateVersion', 'templatePlaceholders', 'templateFormBuilder', 'description'].includes(key)) {
            continue;
          }
          
          const cleanValue = value || '';
          
          if (placeholderMapping[key]) {
            const fullPlaceholderName = placeholderMapping[key];
            placeholderData[fullPlaceholderName] = cleanValue;
          } else {
            placeholderData[`input.${key}`] = cleanValue;
          }
        }
      }
      
      // Fill autofill data from user profile
      if (userData) {
        const autofillFields = {
          'af.firstName': userData.firstName || '',
          'af.middleName': userData.middleName || '',
          'af.lastName': userData.lastName || '',
          'af.suffix': userData.suffix || '',
          'af.completeName': `${userData.firstName || ''} ${userData.middleName || ''} ${userData.lastName || ''} ${userData.suffix || ''}`.trim(),
          'af.email': userData.email || '',
          'af.contactNumber': userData.contactNumber || '',
          'af.department': userData.department || '',
          'af.position': userData.position || '',
          'af.campus': userData.campus || '',
          'af.employeeId': userData.employeeId || '',
          'af.birthdate': userData.birthdate || '',
          'af.age': userData.age || '',
          'af.sex': userData.sex || '',
          'af.civilStatus': userData.civilStatus || ''
        };
        
        for (const [key, value] of Object.entries(autofillFields)) {
          if (!placeholderData[key]) {
            placeholderData[key] = value;
          }
        }
        
        if (userData.signature && !placeholderData['sign.signature']) {
          placeholderData['sign.signature'] = userData.signature;
        }
      }
      
      // Fill signature data from template placeholders (saved signatories)
      if (template.placeholders && typeof template.placeholders === 'object') {
        Object.entries(template.placeholders).forEach(([placeholderKey, placeholderConfig]) => {
          if (placeholderConfig.type === 'signatory' && placeholderConfig.signatoryValue) {
            if (!placeholderData[placeholderKey]) {
              placeholderData[placeholderKey] = placeholderConfig.signatoryValue;
            }
          }
        });
      }
      
      // Step 3: Process the document with placeholder replacement
      const processedDocBuffer = await DocumentProcessor.fillTemplate(templateBuffer, placeholderData);
      
      // Step 4: Convert to PDF using LibreOffice
      const pdfBuffer = await PDFConverter.convertToPDF(processedDocBuffer);
      
      // Step 5: Upload PDF to Firebase Storage
      const bucket = getStorage().bucket();
      const pdfFile = bucket.file(`previews/${cacheKey}.pdf`);
      
      await pdfFile.save(pdfBuffer, {
        metadata: {
          contentType: 'application/pdf',
          metadata: {
            originalDocumentId: cacheKey.replace('preview_', '').split('_v')[0],
            generatedAt: new Date().toISOString()
          }
        }
      });
      
      // Step 6: Generate signed URL
      const [url] = await pdfFile.getSignedUrl({
        action: 'read',
        expires: Date.now() + 60 * 60 * 1000 // 1 hour
      });
      
      return url;
      
    } catch (error) {
      console.error('Error processing template document:', error);
      throw error;
    }
  }

  /**
   * Convert DOCX to PDF using libre office or similar
   * @param {string} docxPath - Path to input DOCX file
   * @param {string} pdfPath - Path to output PDF file
   * @returns {Promise<void>}
   */
  async convertDocxToPdf(docxPath, pdfPath) {
    try {
      const { exec } = require('child_process');
      const util = require('util');
      const os = require('os');
      const execAsync = util.promisify(exec);
      
      // Helper function to get LibreOffice path
      const getLibreOfficePath = () => {
        const platform = os.platform();
        if (platform === 'win32') {
          return 'libreoffice'; // Use PATH on Windows
        } else if (platform === 'darwin') {
          return '/Applications/LibreOffice.app/Contents/MacOS/soffice';
        } else {
          // Linux - try common paths
          return process.env.LIBREOFFICE_PATH || 'libreoffice';
        }
      };
      
      // Try to use LibreOffice for conversion (most reliable)
      try {
        const libreOfficePath = getLibreOfficePath();
        const libreOfficeCmd = `${libreOfficePath} --headless --convert-to pdf --outdir "${path.dirname(pdfPath)}" "${docxPath}"`;
        console.log('🔄 Executing LibreOffice:', libreOfficeCmd);
        
        await execAsync(libreOfficeCmd, {
          timeout: 60000, // 60 second timeout
          maxBuffer: 10 * 1024 * 1024 // 10MB buffer
        });
        
        // LibreOffice creates PDF with same base name as input
        const baseName = path.basename(docxPath, '.docx');
        const libreOfficePdfPath = path.join(path.dirname(pdfPath), `${baseName}.pdf`);
        
        // Rename to expected output path
        if (fs.existsSync(libreOfficePdfPath) && libreOfficePdfPath !== pdfPath) {
          fs.renameSync(libreOfficePdfPath, pdfPath);
        }
        
        console.log(`✅ Converted DOCX to PDF using LibreOffice`);
        return;
        
      } catch (libreError) {
        console.warn('⚠️ LibreOffice conversion failed, trying alternative methods:', libreError.message);
      }
      
      // Fallback: Try pandoc
      try {
        const pandocCmd = `pandoc "${docxPath}" -o "${pdfPath}"`;
        await execAsync(pandocCmd);
        console.log(`✅ Converted DOCX to PDF using Pandoc`);
        return;
        
      } catch (pandocError) {
        console.warn('⚠️ Pandoc conversion failed:', pandocError.message);
      }
      
      // All conversion methods failed
      throw new Error('LibreOffice and Pandoc conversion failed. Please ensure LibreOffice is installed on the system.');
      
    } catch (error) {
      console.error('❌ PDF conversion failed:', error);
      throw new Error('Failed to convert DOCX to PDF: ' + error.message);
    }
  }

  /**
   * Tag users to a document (grant them view access)
   * @param {string} documentId - ID of the document
   * @param {string} ownerId - ID of the document owner (for authorization)
   * @param {Array<string>} userIds - Array of user IDs to tag
   * @returns {Promise<Object>} Updated document with tagged users
   */
  async tagUsersToDocument(documentId, ownerId, userIds) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      const ownerRef = docData.owner;
      
      // Only document owner can tag users
      if (ownerRef.id !== ownerId) {
        throw new Error('Unauthorized: Only document owner can tag users');
      }

      // Verify all users exist
      for (const userId of userIds) {
        const userDoc = await this.usersCollection.doc(userId).get();
        if (!userDoc.exists) {
          throw new Error(`User not found: ${userId}`);
        }
      }

      // Get existing tagged users and merge with new ones (avoid duplicates)
      const currentTaggedUsers = docData.taggedUsers || [];
      const uniqueTaggedUsers = [...new Set([...currentTaggedUsers, ...userIds])];

      await docRef.update({
        taggedUsers: uniqueTaggedUsers,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': ownerId
      });

      console.log(`👥 Tagged ${userIds.length} users to document: ${documentId}`);
      
      return {
        id: documentId,
        taggedUsers: uniqueTaggedUsers
      };
    } catch (error) {
      console.error('❌ Error tagging users to document:', error);
      throw error;
    }
  }

  /**
   * Remove tagged users from a document
   * @param {string} documentId - ID of the document
   * @param {string} ownerId - ID of the document owner (for authorization)
   * @param {Array<string>} userIds - Array of user IDs to remove
   * @returns {Promise<Object>} Updated document with tagged users
   */
  async removeTaggedUsers(documentId, ownerId, userIds) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }

      const docData = doc.data();
      const ownerRef = docData.owner;
      
      // Only document owner can remove tagged users
      if (ownerRef.id !== ownerId) {
        throw new Error('Unauthorized: Only document owner can remove tagged users');
      }

      const currentTaggedUsers = docData.taggedUsers || [];
      const updatedTaggedUsers = currentTaggedUsers.filter(uid => !userIds.includes(uid));

      await docRef.update({
        taggedUsers: updatedTaggedUsers,
        dateModified: Timestamp.now(),
        'metadata.lastModifiedBy': ownerId
      });

      console.log(`👥 Removed ${userIds.length} tagged users from document: ${documentId}`);
      
      return {
        id: documentId,
        taggedUsers: updatedTaggedUsers
      };
    } catch (error) {
      console.error('❌ Error removing tagged users:', error);
      throw error;
    }
  }

  /**
   * Get documents where user is tagged (has view access)
   * @param {string} userId - ID of the user
   * @returns {Promise<Array>} Array of documents where user is tagged
   */
  async getTaggedDocuments(userId) {
    try {
      const snapshot = await this.documentsCollection
        .where('taggedUsers', 'array-contains', userId)
        .get();
      
      const documents = [];
      
      for (const doc of snapshot.docs) {
        const data = doc.data();
        
        // Resolve owner reference
        const ownerRef = data.owner;
        const ownerDoc = await ownerRef.get();
        const ownerData = ownerDoc.exists ? { uid: ownerDoc.id, ...ownerDoc.data() } : null;
        
        documents.push({
          id: doc.id,
          ...data,
          owner: ownerData,
          dateCreated: this.safeToDate(data.dateCreated),
          dateModified: this.safeToDate(data.dateModified),
          isTagged: true // Flag to indicate this is a tagged document (not owned)
        });
      }
      
      console.log(`📄 Retrieved ${documents.length} tagged documents for user: ${userId}`);
      return documents;
    } catch (error) {
      console.error('❌ Error getting tagged documents:', error);
      throw error;
    }
  }

  /**
   * Get all documents accessible by a user (owned + tagged)
   * @param {string} userId - ID of the user
   * @param {string} documentType - Optional: filter by document type
   * @returns {Promise<Array>} Array of all accessible documents
   */
  async getAllAccessibleDocuments(userId, documentType = null) {
    try {
      // Get owned documents
      const ownedDocs = await this.getUserDocuments(userId, documentType);
      
      // Get tagged documents
      let taggedQuery = this.documentsCollection.where('taggedUsers', 'array-contains', userId);
      if (documentType) {
        taggedQuery = taggedQuery.where('documentType', '==', documentType.toUpperCase());
      }
      
      const taggedSnapshot = await taggedQuery.get();
      const taggedDocs = [];
      
      for (const doc of taggedSnapshot.docs) {
        const data = doc.data();
        
        // Resolve owner reference
        const ownerRef = data.owner;
        const ownerDoc = await ownerRef.get();
        const ownerData = ownerDoc.exists ? { uid: ownerDoc.id, ...ownerDoc.data() } : null;
        
        taggedDocs.push({
          id: doc.id,
          ...data,
          owner: ownerData,
          dateCreated: this.safeToDate(data.dateCreated),
          dateModified: this.safeToDate(data.dateModified),
          isTagged: true // Flag to indicate this is a tagged document
        });
      }
      
      console.log(`📄 Retrieved ${ownedDocs.length} owned + ${taggedDocs.length} tagged documents for user: ${userId}`);
      
      // Combine and return (owned first, then tagged)
      return [...ownedDocs, ...taggedDocs];
    } catch (error) {
      console.error('❌ Error getting all accessible documents:', error);
      throw error;
    }
  }

  /**
   * Check if user has access to a document (owner or tagged)
   * @param {string} documentId - ID of the document
   * @param {string} userId - ID of the user
   * @returns {Promise<boolean>} True if user has access
   */
  async hasDocumentAccess(documentId, userId) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        return false;
      }

      const docData = doc.data();
      const ownerRef = docData.owner;
      const taggedUsers = docData.taggedUsers || [];
      
      // Check if user is owner or tagged
      const isOwner = ownerRef.id === userId;
      const isTagged = taggedUsers.includes(userId);
      
      return isOwner || isTagged;
    } catch (error) {
      console.error('❌ Error checking document access:', error);
      throw error;
    }
  }

  /**
   * Toggle star status for a document for a specific user
   * @param {string} documentId - Document ID
   * @param {string} userId - User ID
   * @param {boolean} isStarred - Star status
   * @returns {Promise<Object>} Updated document
   */
  async toggleStarDocument(documentId, userId, isStarred) {
    try {
      const docRef = this.documentsCollection.doc(documentId);
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error('Document not found');
      }
      
      // Initialize starredBy array if it doesn't exist
      const currentStarredBy = doc.data().starredBy || [];
      
      let updatedStarredBy;
      if (isStarred) {
        // Add user to starredBy if not already there
        if (!currentStarredBy.includes(userId)) {
          updatedStarredBy = [...currentStarredBy, userId];
        } else {
          updatedStarredBy = currentStarredBy;
        }
      } else {
        // Remove user from starredBy
        updatedStarredBy = currentStarredBy.filter(uid => uid !== userId);
      }
      
      await docRef.update({
        starredBy: updatedStarredBy,
        dateModified: Timestamp.now()
      });
      
      const updatedDoc = await docRef.get();
      const updatedData = updatedDoc.data();
      
      return {
        id: documentId,
        ...updatedData,
        dateCreated: this.safeToDate(updatedData.dateCreated),
        dateModified: this.safeToDate(updatedData.dateModified)
      };
      
    } catch (error) {
      console.error('❌ Error toggling star status:', error);
      throw error;
    }
  }
}

module.exports = new DocumentService();