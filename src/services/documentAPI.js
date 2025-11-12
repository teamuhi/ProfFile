import apiService from './apiService';

class DocumentAPI {
  constructor() {
    // Use the centralized API service for all operations
    this.apiService = apiService;
  }

  /**
   * Save a new document
   * @param {string} documentType - Type of document (PDS, SALN, etc.)
   * @param {Object} data - Document data
   * @returns {Promise<Object>} Saved document
   */
  async saveDocument(documentType, data) {
    try {
      return await this.apiService.saveDocument(documentType, data);
    } catch (error) {
      console.error('❌ Error saving document:', error);
      throw error;
    }
  }

  /**
   * Get all documents for the current user
   * @param {string} documentType - Optional filter by type
   * @returns {Promise<Array>} User's documents
   */
  async getDocuments(documentType = null) {
    try {
      const result = await this.apiService.getDocuments(documentType);
      return result.documents || [];
    } catch (error) {
      console.error('❌ Error fetching documents:', error);
      throw error;
    }
  }

  /**
   * Get a specific document by ID
   * @param {string} documentId - Document ID
   * @returns {Promise<Object>} Document data
   */
  async getDocument(documentId) {
    try {
      const result = await this.apiService.getDocument(documentId);
      return result.document;
    } catch (error) {
      console.error('❌ Error fetching document:', error);
      throw error;
    }
  }

  /**
   * Update an existing document
   * @param {string} documentId - Document ID
   * @param {Object} data - Updated document data
   * @returns {Promise<Object>} Updated document
   */
  async updateDocument(documentId, data) {
    try {
      return await this.apiService.updateDocument(documentId, data);
    } catch (error) {
      console.error('❌ Error updating document:', error);
      throw error;
    }
  }

  /**
   * Delete a document
   * @param {string} documentId - Document ID
   * @returns {Promise<void>}
   */
  async deleteDocument(documentId) {
    try {
      return await this.apiService.deleteDocument(documentId);
    } catch (error) {
      console.error('❌ Error deleting document:', error);
      throw error;
    }
  }

  /**
   * Increment download count for a document
   * @param {string} documentId - Document ID
   * @returns {Promise<void>}
   */
  async recordDownload(documentId) {
    try {
      return await this.apiService.recordDownload(documentId);
    } catch (error) {
      console.error('❌ Error recording download:', error);
      throw error;
    }
  }

  /**
   * Get documents for a specific user and document type
   * @param {string} userId - User ID
   * @param {string} documentType - Document type (PDS, IPCR, SALN, TRF, TO, LF)
   * @returns {Promise<Array>} User's documents
   */
  async getUserDocuments(userId, documentType) {
    try {
      const result = await this.apiService.getDocuments(documentType);
      // Backend handles filtering by authenticated user
      return result.documents || [];
    } catch (error) {
      console.error(`❌ Error fetching ${documentType} documents:`, error);
      throw error;
    }
  }

  /**
   * Get document statistics
   * @returns {Promise<Object>} Document statistics
   */
  async getStats() {
    try {
      const result = await this.apiService.getDocumentStats();
      return result.stats;
    } catch (error) {
      console.error('❌ Error fetching document stats:', error);
      throw error;
    }
  }

  /**
   * Check template version compatibility for a document
   * @param {string} documentId - Document ID
   * @param {Object} templateData - Current template data for comparison
   * @returns {Promise<Object>} Compatibility check results
   */
  async checkTemplateCompatibility(documentId, templateData) {
    try {
      const result = await this.apiService.request(`/documents/${documentId}/check-template-compatibility`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          templateData: templateData
        })
      });
      
      return result.compatibility;
    } catch (error) {
      console.error('❌ Error checking template compatibility:', error);
      throw error;
    }
  }

  /**
   * Generate and get preview URL for a template-based document
   * @param {string} documentId - Document ID
   * @returns {Promise<Object>} Preview URL and metadata
   */
  async getDocumentPreview(documentId) {
    try {
      const result = await this.apiService.request(`/documents/${documentId}/preview`, {
        method: 'GET'
      });
      
      return result;
    } catch (error) {
      console.error('❌ Error getting document preview:', error);
      throw error;
    }
  }

  /**
   * Tag users to a document (grant them view access)
   * @param {string} documentId - Document ID
   * @param {Array<string>} userIds - Array of user IDs to tag
   * @returns {Promise<Object>} Updated document
   */
  async tagUsers(documentId, userIds) {
    try {
      const result = await this.apiService.request(`/documents/${documentId}/tag-users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userIds })
      });
      
      return result;
    } catch (error) {
      console.error('❌ Error tagging users:', error);
      throw error;
    }
  }

  /**
   * Remove tagged users from a document
   * @param {string} documentId - Document ID
   * @param {Array<string>} userIds - Array of user IDs to remove
   * @returns {Promise<Object>} Updated document
   */
  async removeTaggedUsers(documentId, userIds) {
    try {
      const result = await this.apiService.request(`/documents/${documentId}/tag-users`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userIds })
      });
      
      return result;
    } catch (error) {
      console.error('❌ Error removing tagged users:', error);
      throw error;
    }
  }

  /**
   * Get all documents where user is tagged
   * @returns {Promise<Array>} Tagged documents
   */
  async getTaggedDocuments() {
    try {
      const result = await this.apiService.request('/documents/tagged/all', {
        method: 'GET'
      });
      
      return result.documents || [];
    } catch (error) {
      console.error('❌ Error fetching tagged documents:', error);
      throw error;
    }
  }

  /**
   * Get all accessible documents (owned + tagged)
   * @param {string} documentType - Optional filter by type
   * @returns {Promise<Array>} All accessible documents
   */
  async getAllAccessibleDocuments(documentType = null) {
    try {
      const url = documentType 
        ? `/documents/accessible/all?type=${encodeURIComponent(documentType)}`
        : '/documents/accessible/all';
        
      const result = await this.apiService.request(url, {
        method: 'GET'
      });
      
      return result.documents || [];
    } catch (error) {
      console.error('❌ Error fetching accessible documents:', error);
      throw error;
    }
  }

  /**
   * Check if user has access to a document
   * @param {string} documentId - Document ID
   * @returns {Promise<boolean>} Whether user has access
   */
  async checkDocumentAccess(documentId) {
    try {
      const result = await this.apiService.request(`/documents/${documentId}/access`, {
        method: 'GET'
      });
      
      return result.hasAccess;
    } catch (error) {
      console.error('❌ Error checking document access:', error);
      throw error;
    }
  }

  /**
   * Search users for tagging
   * @param {string} searchQuery - Search query (email, name, etc.)
   * @returns {Promise<Array>} Array of users
   */
  async searchUsers(searchQuery = '') {
    try {
      const result = await this.apiService.searchUsers(searchQuery);
      return result.data || [];
    } catch (error) {
      console.error('❌ Error searching users:', error);
      throw error;
    }
  }
}

export default new DocumentAPI();