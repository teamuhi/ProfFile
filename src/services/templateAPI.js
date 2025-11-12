import { auth } from '../config/firebase';
import { getApiBaseUrl } from '../utils/apiConfig';

const API_BASE_URL = `${getApiBaseUrl()}/api`;

class TemplateAPI {
  constructor() {
    this.baseURL = `${API_BASE_URL}/templates`;
  }

  /**
   * Get authentication headers
   */
  async getAuthHeaders() {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('User not authenticated');
    }
    const token = await user.getIdToken();
    return {
      'Authorization': `Bearer ${token}`,
    };
  }

  /**
   * Upload and analyze a PDF template
   * @param {File} file - PDF file to upload
   * @param {Object} templateData - Template metadata
   * @returns {Promise<Object>} Upload and analysis results
   */
  async uploadTemplate(file, templateData) {
    try {
      const formData = new FormData();
      formData.append('template', file);
      formData.append('name', templateData.name);
      if (templateData.description) {
        formData.append('description', templateData.description);
      }

      console.log('📤 Uploading template:', templateData.name);

      const response = await fetch(`${this.baseURL}/upload`, {
        method: 'POST',
        headers: await this.getAuthHeaders(),
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to upload template';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Template uploaded successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error uploading template:', error);
      throw error;
    }
  }

  /**
   * Get all templates for the current user
   * @returns {Promise<Array>} List of templates
   */
  async getTemplates() {
    try {
      console.log('📋 Fetching templates...');

      const response = await fetch(`${this.baseURL}`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch templates');
      }

      const result = await response.json();
      console.log('✅ Templates fetched successfully:', result.data.length, 'templates');
      return result;
    } catch (error) {
      console.error('❌ Error fetching templates:', error);
      throw error;
    }
  }

  /**
   * Get a specific template by ID
   * @param {string} templateId - Template ID to fetch
   * @returns {Promise<Object>} Template data
   */
  async getTemplateById(templateId) {
    try {
      console.log('🔍 [TEMPLATE API] Fetching template by ID:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ [TEMPLATE API] Failed to fetch template:', errorData);
        throw new Error(errorData.error || 'Failed to fetch template');
      }

      const result = await response.json();
      console.log('✅ [TEMPLATE API] Template fetched successfully:', result.data?.name);
      return result;
    } catch (error) {
      console.error('❌ [TEMPLATE API] Error fetching template by ID:', error);
      throw error;
    }
  }

  /**
   * Get all active templates (for users to fill out)
   * @returns {Promise<Object>} Active templates
   */
  async getActiveTemplates() {
    try {
      console.log('🚀 templateAPI: Starting getActiveTemplates()');
      console.log('📋 templateAPI: Fetching active templates...');
      console.log('🌐 templateAPI: URL:', `${this.baseURL}/active`);

      const authHeaders = await this.getAuthHeaders();
      console.log('🔐 templateAPI: Auth headers obtained');

      const response = await fetch(`${this.baseURL}/active`, {
        method: 'GET',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
      });

      console.log('📡 templateAPI: Response received');
      console.log('📊 templateAPI: Response status:', response.status);
      console.log('📊 templateAPI: Response ok:', response.ok);
      console.log('📊 templateAPI: Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        console.error('❌ templateAPI: Response not ok, parsing error...');
        let errorData;
        try {
          errorData = await response.json();
          console.error('❌ templateAPI: Error data:', errorData);
        } catch (parseError) {
          console.error('❌ templateAPI: Failed to parse error response:', parseError);
          errorData = { error: `HTTP ${response.status}: ${response.statusText}` };
        }
        throw new Error(errorData.error || 'Failed to fetch active templates');
      }

      const result = await response.json();
      console.log('✅ templateAPI: Active templates fetched successfully');
      console.log('📊 templateAPI: Result success:', result.success);
      console.log('📊 templateAPI: Result data length:', result.data ? result.data.length : 'NO DATA');
      console.log('📋 templateAPI: Result data:', result.data);
      return result;
    } catch (error) {
      console.error('❌ templateAPI: Error fetching active templates:', error);
      console.error('❌ templateAPI: Error name:', error.name);
      console.error('❌ templateAPI: Error message:', error.message);
      console.error('❌ templateAPI: Error stack:', error.stack);
      throw error;
    }
  }

  /**
   * Get a specific template
   * @param {string} templateId - Template ID
   * @returns {Promise<Object>} Template data
   */
  async getTemplate(templateId) {
    try {
      console.log('📄 Fetching template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch template');
      }

      const result = await response.json();
      console.log('✅ Template fetched successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error fetching template:', error);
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
      console.log('📄 Fetching active template:', templateId);

      const response = await fetch(`${this.baseURL}/active/${templateId}`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch active template');
      }

      const result = await response.json();
      console.log('✅ Active template fetched successfully:', result.data.name);
      return result;
    } catch (error) {
      console.error('❌ Error fetching active template:', error);
      throw error;
    }
  }

  /**
   * Update template placeholders
   * @param {string} templateId - Template ID
   * @param {Object} placeholders - Updated placeholders map
   * @returns {Promise<Object>} Updated template
   */
  async updateTemplatePlaceholders(templateId, placeholders) {
    try {
      console.log('⚙️ Updating template placeholders:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/placeholders`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ placeholders }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update template placeholders');
      }

      const result = await response.json();
      console.log('✅ Template placeholders updated successfully');
      return result;
    } catch (error) {
      console.error('❌ Error updating template placeholders:', error);
      throw error;
    }
  }

  /**
   * Update template configuration
   * @param {string} templateId - Template ID
   * @param {Object} configuration - Template configuration
   * @returns {Promise<Object>} Updated template
   */
  async updateTemplateConfiguration(templateId, configuration) {
    try {
      console.log('⚙️ Updating template configuration:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/configuration`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(configuration),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update template configuration');
      }

      const result = await response.json();
      console.log('✅ Template configuration updated successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error updating template configuration:', error);
      throw error;
    }
  }

  /**
   * Save template as active
   * @param {string} templateId - Template ID
   * @param {Object} finalData - Final template data
   * @returns {Promise<Object>} Saved template
   */
  async saveTemplate(templateId, finalData) {
    try {
      console.log('💾 Saving template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/save`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(finalData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save template');
      }

      const result = await response.json();
      console.log('✅ Template saved successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error saving template:', error);
      throw error;
    }
  }

  /**
   * Delete a template
   * @param {string} templateId - Template ID
   * @returns {Promise<void>}
   */
  async deleteTemplate(templateId) {
    try {
      console.log('🗑️ Deleting template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}`, {
        method: 'DELETE',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete template');
      }

      const result = await response.json();
      console.log('✅ Template deleted successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error deleting template:', error);
      throw error;
    }
  }

  /**
   * Deactivate a template
   * @param {string} templateId - Template ID
   * @returns {Promise<void>}
   */
  async deactivateTemplate(templateId) {
    try {
      console.log('⏸️ Deactivating template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/deactivate`, {
        method: 'POST',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to deactivate template';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Template deactivated successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error deactivating template:', error);
      throw error;
    }
  }

  /**
   * Upload a new version of an existing template
   * @param {string} templateId - Template ID
   * @param {File} file - DOCX file
   * @returns {Promise<Object>} Updated template
   */
  async uploadNewVersion(templateId, file) {
    try {
      console.log('📤 Uploading new version for template:', templateId);

      const formData = new FormData();
      formData.append('template', file);

      const response = await fetch(`${this.baseURL}/${templateId}/versions`, {
        method: 'POST',
        headers: {
          ...(await this.getAuthHeaders()),
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to upload new version';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ New version uploaded successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error uploading new version:', error);
      throw error;
    }
  }

  /**
   * Get version history for a template
   * @param {string} templateId - Template ID
   * @returns {Promise<Array>} Array of version documents
   */
  async getVersionHistory(templateId) {
    try {
      console.log('📋 Getting version history for template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/versions`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to get version history';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Version history retrieved:', result.data);
      return result;
    } catch (error) {
      console.error('❌ Error getting version history:', error);
      throw error;
    }
  }

  /**
   * Restore a previous version of a template
   * @param {string} templateId - Template ID
   * @param {number} versionNumber - Version number to restore
   * @returns {Promise<Object>} Restored template
   */
  async restoreVersion(templateId, versionNumber) {
    try {
      console.log(`🔄 Restoring template ${templateId} to version ${versionNumber}`);

      const response = await fetch(`${this.baseURL}/${templateId}/versions/${versionNumber}/restore`, {
        method: 'POST',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to restore version';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Version restored successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error restoring version:', error);
      throw error;
    }
  }

  /**
   * Get PDF generation info without downloading
   * @param {string} templateId - Template ID
   * @returns {Promise<Object>} PDF info
   */
  async getPDFInfo(templateId) {
    try {
      console.log('📄 Getting PDF info for template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/pdf-info`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get PDF info');
      }

      const result = await response.json();
      console.log('✅ PDF info retrieved successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error getting PDF info:', error);
      throw error;
    }
  }

  /**
   * Test API connection
   * @returns {Promise<Object>} Test response
   */
  async testConnection() {
    try {
      console.log('🧪 Testing API connection...');
      console.log('🌐 Test URL:', `${this.baseURL}/test`);

      const response = await fetch(`${this.baseURL}/test`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      console.log('📡 Test response status:', response.status);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ API connection test successful:', result);
      return result;
    } catch (error) {
      console.error('❌ API connection test failed:', error);
      throw error;
    }
  }

  /**
   * Get available autofill keys
   * @returns {Promise<Array>} List of autofill keys
   */
  async getAutofillKeys() {
    try {
      console.log('🔑 Fetching autofill keys...');

      const response = await fetch(`${this.baseURL}/autofill-keys`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch autofill keys');
      }

      const result = await response.json();
      console.log('✅ Autofill keys fetched successfully:', result.data.length, 'keys');
      return result;
    } catch (error) {
      console.error('❌ Error fetching autofill keys:', error);
      throw error;
    }
  }

  /**
   * Upload image for template
   * @param {string} templateId - Template ID
   * @param {File} imageFile - Image file to upload
   * @param {string} placeholderName - Placeholder name for the image
   * @returns {Promise<Object>} Upload result
   */
  async uploadTemplateImage(templateId, imageFile, placeholderName) {
    try {
      console.log('📷 Uploading template image:', placeholderName);

      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('placeholderName', placeholderName);

      const response = await fetch(`${this.baseURL}/${templateId}/images`, {
        method: 'POST',
        headers: {
          ...(await this.getAuthHeaders()),
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || 'Failed to upload template image';
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Template image uploaded successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error uploading template image:', error);
      throw error;
    }
  }

  /**
   * Save user input values for template
   * @param {string} templateId - Template ID
   * @param {Object} inputValues - User input values
   * @returns {Promise<Object>} Save result
   */
  async saveUserInputs(templateId, inputValues) {
    try {
      console.log('💾 Saving user inputs for template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/inputs`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(inputValues),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save user inputs');
      }

      const result = await response.json();
      console.log('✅ User inputs saved successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Error saving user inputs:', error);
      throw error;
    }
  }

  /**
   * Download PDF from DOCX template
   * @param {string} templateId - Template ID
   * @returns {Promise<Blob>} PDF blob for download
   */
  async downloadPDF(templateId) {
    try {
      console.log('📄 Downloading PDF from template:', templateId);
      console.log('🌐 API URL:', `${this.baseURL}/${templateId}/pdf`);

      const authHeaders = await this.getAuthHeaders();
      console.log('🔐 Auth headers:', authHeaders);

      const response = await fetch(`${this.baseURL}/${templateId}/pdf`, {
        method: 'GET',
        headers: {
          ...authHeaders,
        },
      });

      console.log('📡 Response status:', response.status);
      console.log('📡 Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (parseError) {
          console.warn('Could not parse error response as JSON:', parseError);
        }
        throw new Error(errorMessage);
      }

      const pdfBlob = await response.blob();
      console.log('✅ PDF downloaded successfully:', pdfBlob.size, 'bytes');
      return pdfBlob;
    } catch (error) {
      console.error('❌ Error downloading PDF from template:', error);
      console.error('❌ Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Get template preview URL (converts DOCX to PDF for inline display)
   * @param {string} templateId - Template ID
   * @returns {Promise<Object>} Preview URL and metadata
   */
  async getTemplatePreview(templateId) {
    try {
      console.log('📄 Getting template preview for:', templateId);
      
      const authHeaders = await this.getAuthHeaders();
      const token = authHeaders.Authorization.replace('Bearer ', '');
      
      // Create a preview URL with auth token
      const previewUrl = `${this.baseURL}/${templateId}/preview?token=${token}`;
      
      return {
        previewUrl,
        fileName: `template-${templateId}-preview.pdf`
      };
    } catch (error) {
      console.error('❌ Error getting template preview:', error);
      throw error;
    }
  }

  /**
   * Generate final template with user inputs and images
   * @param {string} templateId - Template ID
   * @returns {Promise<string>} Final HTML content
   */
  async generateFinalTemplate(templateId) {
    try {
      console.log('🔧 Generating final template:', templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/final`, {
        method: 'GET',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate final template');
      }

      const result = await response.json();
      console.log('✅ Final template generated successfully');
      return result.htmlContent;
    } catch (error) {
      console.error('❌ Error generating final template:', error);
      throw error;
    }
  }

  /**
   * Update placeholder configuration
   * @param {string} templateId - Template ID
   * @param {string} placeholderName - Placeholder name
   * @param {Object} config - Configuration { isRequired, dataType, options }
   * @returns {Promise<Object>} Updated placeholder
   */
  async updatePlaceholderConfig(templateId, placeholderName, config) {
    try {
      console.log(`⚙️ Updating placeholder "${placeholderName}" for template:`, templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/placeholders/${placeholderName}`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update placeholder configuration');
      }

      const result = await response.json();
      console.log('✅ Placeholder configuration updated successfully');
      return result;
    } catch (error) {
      console.error('❌ Error updating placeholder configuration:', error);
      throw error;
    }
  }

  /**
   * Update form builder configuration
   * @param {string} templateId - Template ID
   * @param {Array} categories - Array of {name, fields[]}
   * @returns {Promise<Object>} Updated form builder config
   */
  async updateFormBuilderConfig(templateId, categories) {
    try {
      console.log(`📝 Updating form builder for template:`, templateId);

      const response = await fetch(`${this.baseURL}/${templateId}/formbuilder`, {
        method: 'PUT',
        headers: {
          ...(await this.getAuthHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ categories }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update form builder configuration');
      }

      const result = await response.json();
      console.log('✅ Form builder configuration updated successfully');
      return result;
    } catch (error) {
      console.error('❌ Error updating form builder configuration:', error);
      throw error;
    }
  }
}

export default new TemplateAPI();
