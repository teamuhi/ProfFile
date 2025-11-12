const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');

class JourneyService {
  constructor() {
    this.db = getFirestore('proffiledata');
    this.journeysCollection = this.db.collection('journeys');
    this.documentsCollection = this.db.collection('documents');
    this.storage = getStorage();
  }

  /**
   * Start a journey for a document
   * @param {string} documentId - Document ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Journey data
   */
  async startJourney(documentId, userId) {
    try {
      console.log(`🚀 Starting journey for document ${documentId}`);

      // Get the document
      const documentRef = this.documentsCollection.doc(documentId);
      const documentDoc = await documentRef.get();

      if (!documentDoc.exists) {
        throw new Error('Document not found');
      }

      const documentData = documentDoc.data();

      // Verify ownership
      const ownerRef = documentData.owner;
      if (ownerRef && ownerRef.id !== userId) {
        throw new Error('Unauthorized: You do not own this document');
      }

      // Check if journey already exists
      if (documentData.journeyId) {
        throw new Error('Journey already started for this document');
      }

      // Create journey
      const journey = {
        documentId: documentId,
        documentType: documentData.documentType,
        userId: userId,
        dateStarted: Timestamp.now(),
        lastUpdated: Timestamp.now(),
        dateCompleted: null,
        isActive: true,
        isCompleted: false,
        steps: [],
        completionNotes: ''
      };

      const journeyRef = await this.journeysCollection.add(journey);
      console.log(`✅ Journey created with ID: ${journeyRef.id}`);

      // Update document with journey ID
      await documentRef.update({
        journeyId: journeyRef.id,
        'metadata.lastModifiedBy': userId,
        dateModified: Timestamp.now()
      });

      return {
        id: journeyRef.id,
        ...journey,
        dateStarted: journey.dateStarted.toDate(),
        lastUpdated: journey.lastUpdated.toDate()
      };
    } catch (error) {
      console.error('❌ Error starting journey:', error);
      throw error;
    }
  }

  /**
   * Get all journeys for a user (owned documents + tagged documents)
   * @param {string} userId - User ID
   * @returns {Promise<Array>} List of journeys with document data
   */
  async getUserJourneys(userId) {
    try {
      console.log(`📋 Getting journeys for user: ${userId}`);

      // Get journeys for owned documents
      const ownedSnapshot = await this.journeysCollection
        .where('userId', '==', userId)
        .orderBy('lastUpdated', 'desc')
        .get();

      // Get documents where user is tagged
      const taggedDocsSnapshot = await this.documentsCollection
        .where('taggedUsers', 'array-contains', userId)
        .get();
      
      const taggedDocIds = taggedDocsSnapshot.docs.map(doc => doc.id);
      
      // Get journeys for tagged documents
      let taggedJourneys = [];
      if (taggedDocIds.length > 0) {
        // Firestore 'in' query supports up to 10 items
        const chunks = [];
        for (let i = 0; i < taggedDocIds.length; i += 10) {
          chunks.push(taggedDocIds.slice(i, i + 10));
        }
        
        for (const chunk of chunks) {
          const taggedSnapshot = await this.journeysCollection
            .where('documentId', 'in', chunk)
            .get();
          
          for (const doc of taggedSnapshot.docs) {
            const data = doc.data();
            
            // Fetch the document to get its data field (title, templateName, etc.)
            let documentData = null;
            if (data.documentId) {
              try {
                const documentDoc = await this.documentsCollection.doc(data.documentId).get();
                if (documentDoc.exists) {
                  const docData = documentDoc.data();
                  documentData = docData.data || null;
                  console.log(`🔍 JourneyService - Tagged journey ${doc.id}:`, {
                    documentId: data.documentId,
                    documentType: data.documentType,
                    hasDocumentData: !!documentData,
                    dataKeys: documentData ? Object.keys(documentData) : [],
                    dataTitle: documentData?.title,
                    dataTemplateName: documentData?.templateName
                  });
                }
              } catch (err) {
                console.error(`❌ Error fetching document data for ${data.documentId}:`, err);
              }
            }
            
            // Convert step dates to JavaScript Date objects
            const stepsWithDates = data.steps?.map(step => ({
              ...step,
              date: step.date?.toDate ? step.date.toDate() : step.date
            })) || [];
            
            taggedJourneys.push({
              journeyId: doc.id,
              documentId: data.documentId,
              documentType: data.documentType,
              data: documentData, // Include document data (title, templateName, etc.)
              isTagged: true, // Flag to indicate this is a tagged document
              journey: {
                ...data,
                steps: stepsWithDates,
                dateStarted: data.dateStarted?.toDate(),
                lastUpdated: data.lastUpdated?.toDate(),
                dateCompleted: data.dateCompleted?.toDate()
              }
            });
          }
        }
      }

      const journeys = [];
      for (const doc of ownedSnapshot.docs) {
        const data = doc.data();
        
        // Fetch the document to get its data field (title, templateName, etc.)
        let documentData = null;
        if (data.documentId) {
          try {
            const documentDoc = await this.documentsCollection.doc(data.documentId).get();
            if (documentDoc.exists) {
              const docData = documentDoc.data();
              documentData = docData.data || null;
              console.log(`🔍 JourneyService - Owned journey ${doc.id}:`, {
                documentId: data.documentId,
                documentType: data.documentType,
                hasDocumentData: !!documentData,
                dataKeys: documentData ? Object.keys(documentData) : [],
                dataTitle: documentData?.title,
                dataTemplateName: documentData?.templateName
              });
            }
          } catch (err) {
            console.error(`❌ Error fetching document data for ${data.documentId}:`, err);
          }
        }
        
        // Convert step dates to JavaScript Date objects
        const stepsWithDates = data.steps?.map(step => ({
          ...step,
          date: step.date?.toDate ? step.date.toDate() : step.date
        })) || [];
        
        journeys.push({
          journeyId: doc.id,
          documentId: data.documentId,
          documentType: data.documentType,
          data: documentData, // Include document data (title, templateName, etc.)
          isOwned: true, // Flag to indicate this is an owned document
          journey: {
            ...data,
            steps: stepsWithDates,
            dateStarted: data.dateStarted?.toDate(),
            lastUpdated: data.lastUpdated?.toDate(),
            dateCompleted: data.dateCompleted?.toDate()
          }
        });
      }

      // Combine owned and tagged journeys
      const allJourneys = [...journeys, ...taggedJourneys];
      
      console.log(`✅ Found ${journeys.length} owned + ${taggedJourneys.length} tagged journeys`);
      return allJourneys;
    } catch (error) {
      console.error('❌ Error getting user journeys:', error);
      throw error;
    }
  }

  /**
   * Get a specific journey (checks both ownership and tagged access)
   * @param {string} journeyId - Journey ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Journey data
   */
  async getJourney(journeyId, userId) {
    try {
      console.log(`📄 Getting journey: ${journeyId}`);

      const doc = await this.journeysCollection.doc(journeyId).get();

      if (!doc.exists) {
        throw new Error('Journey not found');
      }

      const data = doc.data();

      // Check if user owns the journey OR is tagged in the associated document
      const isOwner = data.userId === userId;
      
      let isTagged = false;
      let documentDataField = null; // Store document data field (title, templateName, etc.)
      
      if (data.documentId) {
        const documentDoc = await this.documentsCollection.doc(data.documentId).get();
        if (documentDoc.exists) {
          const documentData = documentDoc.data();
          documentDataField = documentData.data || null; // Extract the data field
          
          console.log(`🔍 JourneyService - getJourney ${journeyId}:`, {
            documentId: data.documentId,
            documentType: data.documentType,
            hasDocumentData: !!documentDataField,
            dataKeys: documentDataField ? Object.keys(documentDataField) : [],
            dataTitle: documentDataField?.title,
            dataTemplateName: documentDataField?.templateName
          });
          
          if (!isOwner) {
            const taggedUsers = documentData.taggedUsers || [];
            isTagged = taggedUsers.includes(userId);
          }
        }
      }

      if (!isOwner && !isTagged) {
        throw new Error('Unauthorized: You do not have access to this journey');
      }

      // Convert step dates to JavaScript Date objects
      const stepsWithDates = data.steps?.map(step => ({
        ...step,
        date: step.date?.toDate ? step.date.toDate() : step.date
      })) || [];

      return {
        id: doc.id,
        ...data,
        data: documentDataField, // Include document data (title, templateName, etc.)
        steps: stepsWithDates,
        dateStarted: data.dateStarted?.toDate(),
        lastUpdated: data.lastUpdated?.toDate(),
        dateCompleted: data.dateCompleted?.toDate(),
        isOwner: isOwner,
        isTagged: isTagged
      };
    } catch (error) {
      console.error('❌ Error getting journey:', error);
      throw error;
    }
  }

  /**
   * Add a step to a journey
   * @param {string} journeyId - Journey ID
   * @param {string} userId - User ID
   * @param {Object} stepData - Step data (title, description)
   * @param {Object} imageFile - Optional image file
   * @returns {Promise<Object>} Updated journey
   */
  async addJourneyStep(journeyId, userId, stepData, imageFile) {
    try {
      console.log(`➕ Adding step to journey: ${journeyId}`);

      const journeyRef = this.journeysCollection.doc(journeyId);
      const journeyDoc = await journeyRef.get();

      if (!journeyDoc.exists) {
        throw new Error('Journey not found');
      }

      const journeyData = journeyDoc.data();

      // Verify ownership
      if (journeyData.userId !== userId) {
        throw new Error('Unauthorized: You do not own this journey');
      }

      // Check if journey is still active
      if (!journeyData.isActive || journeyData.isCompleted) {
        throw new Error('Journey is not active');
      }

      // Handle image upload if provided
      let imageUrl = null;
      if (imageFile) {
        console.log(`📷 Uploading image for journey step...`);
        const bucket = this.storage.bucket();
        const imagePath = `journeys/${journeyId}/${Date.now()}_${imageFile.originalname}`;
        const file = bucket.file(imagePath);

        await file.save(imageFile.buffer, {
          metadata: {
            contentType: imageFile.mimetype
          }
        });

        // Make file publicly accessible
        await file.makePublic();
        imageUrl = `https://storage.googleapis.com/${bucket.name}/${imagePath}`;
        console.log(`✅ Image uploaded: ${imageUrl}`);
      }

      // Create step
      const step = {
        title: stepData.title,
        description: stepData.description || '',
        date: Timestamp.now(),
        imageUrl: imageUrl
      };

      // Add step to journey
      await journeyRef.update({
        steps: FieldValue.arrayUnion(step),
        lastUpdated: Timestamp.now()
      });

      console.log(`✅ Step added to journey`);

      // Get updated journey
      const updatedJourneyDoc = await journeyRef.get();
      const updatedData = updatedJourneyDoc.data();

      // Convert step dates to JavaScript Date objects
      const stepsWithDates = updatedData.steps?.map(step => ({
        ...step,
        date: step.date?.toDate ? step.date.toDate() : step.date
      })) || [];

      return {
        id: journeyId,
        ...updatedData,
        steps: stepsWithDates,
        dateStarted: updatedData.dateStarted?.toDate(),
        lastUpdated: updatedData.lastUpdated?.toDate(),
        dateCompleted: updatedData.dateCompleted?.toDate()
      };
    } catch (error) {
      console.error('❌ Error adding journey step:', error);
      throw error;
    }
  }

  /**
   * Complete a journey
   * @param {string} journeyId - Journey ID
   * @param {string} userId - User ID
   * @param {string} notes - Optional completion notes
   * @param {Object} file - Completion proof file
   * @returns {Promise<Object>} Updated journey
   */
  async completeJourney(journeyId, userId, notes = '', file) {
    try {
      console.log(`✅ Completing journey: ${journeyId}`);

      const journeyRef = this.journeysCollection.doc(journeyId);
      const journeyDoc = await journeyRef.get();

      if (!journeyDoc.exists) {
        throw new Error('Journey not found');
      }

      const journeyData = journeyDoc.data();

      // Verify ownership
      if (journeyData.userId !== userId) {
        throw new Error('Unauthorized: You do not own this journey');
      }

      // Check if journey is still active
      if (!journeyData.isActive || journeyData.isCompleted) {
        throw new Error('Journey is already completed or inactive');
      }

      // Validate that file is provided
      if (!file) {
        throw new Error('Completion proof file is required');
      }

      // Upload file to Firebase Storage
      console.log(`📷 Uploading completion proof file...`);
      const bucket = this.storage.bucket();
      const timestamp = Date.now();
      const fileExtension = file.originalname.split('.').pop();
      const filePath = `journeys/${journeyId}/completion-proof-${timestamp}.${fileExtension}`;
      const storageFile = bucket.file(filePath);

      await storageFile.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
          metadata: {
            uploadedBy: userId,
            uploadedAt: new Date().toISOString(),
            journeyId: journeyId
          }
        }
      });

      // Make file publicly accessible
      await storageFile.makePublic();
      const fileUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
      console.log(`✅ Completion proof uploaded: ${fileUrl}`);

      // Update journey
      await journeyRef.update({
        isCompleted: true,
        isActive: false,
        dateCompleted: Timestamp.now(),
        lastUpdated: Timestamp.now(),
        completionNotes: notes,
        completionProof: {
          url: fileUrl,
          filename: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          uploadedBy: userId,
          uploadedAt: Timestamp.now()
        }
      });

      console.log(`✅ Journey completed`);

      // Get updated journey
      const updatedJourneyDoc = await journeyRef.get();
      const updatedData = updatedJourneyDoc.data();

      // Convert step dates to JavaScript Date objects
      const stepsWithDates = updatedData.steps?.map(step => ({
        ...step,
        date: step.date?.toDate ? step.date.toDate() : step.date
      })) || [];

      return {
        id: journeyId,
        ...updatedData,
        steps: stepsWithDates,
        dateStarted: updatedData.dateStarted?.toDate(),
        lastUpdated: updatedData.lastUpdated?.toDate(),
        dateCompleted: updatedData.dateCompleted?.toDate()
      };
    } catch (error) {
      console.error('❌ Error completing journey:', error);
      throw error;
    }
  }

  /**
   * Delete a journey
   * @param {string} journeyId - Journey ID
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async deleteJourney(journeyId, userId) {
    try {
      console.log(`🗑️ Deleting journey: ${journeyId}`);

      const journeyRef = this.journeysCollection.doc(journeyId);
      const journeyDoc = await journeyRef.get();

      if (!journeyDoc.exists) {
        throw new Error('Journey not found');
      }

      const journeyData = journeyDoc.data();

      // Verify ownership
      if (journeyData.userId !== userId) {
        throw new Error('Unauthorized: You do not own this journey');
      }

      // Delete journey
      await journeyRef.delete();

      // Update document to remove journey ID
      const documentRef = this.documentsCollection.doc(journeyData.documentId);
      await documentRef.update({
        journeyId: FieldValue.delete()
      });

      console.log(`✅ Journey deleted`);
    } catch (error) {
      console.error('❌ Error deleting journey:', error);
      throw error;
    }
  }
}

module.exports = new JourneyService();
