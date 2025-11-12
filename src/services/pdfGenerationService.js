/**
 * PDF Generation Service for Frontend
 * Handles PDF generation requests to the backend API
 */

import apiService from './apiService';
import { getApiBaseUrl } from '../utils/apiConfig';

const API_BASE_URL = `${getApiBaseUrl()}/api`;

class PDFGenerationService {
  constructor() {
    this.baseURL = `${API_BASE_URL}/documents`;
    this.apiService = apiService;
  }

  /**
   * Generate PDF for TRF document
   * @param {Object} trfData - TRF form data
   * @returns {Promise<Blob>} PDF blob
   */
  async generateTRFPDF(trfData) {
    try {
      const headers = await this.apiService.getHeaders();
      
      const response = await fetch(`${this.baseURL}/generate-pdf/TRF`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentData: trfData })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate PDF');
      }

      // Return PDF as blob
      const pdfBlob = await response.blob();
      return pdfBlob;
    } catch (error) {
      console.error('❌ Error generating TRF PDF:', error);
      throw error;
    }
  }

  /**
   * Download PDF for TRF document
   * @param {Object} trfData - TRF form data
   * @param {string} filename - Optional filename
   */
  async downloadTRFPDF(trfData, filename = null) {
    try {
      const pdfBlob = await this.generateTRFPDF(trfData);
      
      // Create download link
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `TRF-${trfData.employeeName || 'Document'}-${new Date().toISOString().split('T')[0]}.pdf`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      console.log('✅ TRF PDF downloaded successfully');
    } catch (error) {
      console.error('❌ Error downloading TRF PDF:', error);
      throw error;
    }
  }

  /**
   * Preview PDF in new tab
   * @param {Object} trfData - TRF form data
   */
  async previewTRFPDF(trfData) {
    try {
      const pdfBlob = await this.generateTRFPDF(trfData);
      
      // Create blob URL and open in new tab
      const url = window.URL.createObjectURL(pdfBlob);
      const newTab = window.open(url, '_blank');
      
      if (!newTab) {
        throw new Error('Failed to open PDF preview. Please check popup blocker settings.');
      }
      
      // Cleanup URL after a delay
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 10000);
      
      console.log('✅ TRF PDF preview opened');
    } catch (error) {
      console.error('❌ Error previewing TRF PDF:', error);
      throw error;
    }
  }

  /**
   * Generate PDF for any document type
   * @param {string} documentType - Document type (TRF, PDS, etc.)
   * @param {Object} documentData - Document form data
   * @param {boolean} forDownload - Whether this is for download (adds query param)
   * @returns {Promise<Blob>} PDF blob
   */
  async generatePDF(documentType, documentData, forDownload = false) {
    try {
      const headers = await this.apiService.getHeaders();
      
      // Add download query parameter if needed
      const url = `${this.baseURL}/generate-pdf/${documentType.toUpperCase()}${forDownload ? '?download=true' : ''}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentData }),
        mode: 'cors',
        credentials: 'include'
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = { error: `HTTP ${response.status}: ${response.statusText}` };
        }
        throw new Error(errorData.error || 'Failed to generate PDF');
      }

      const pdfBlob = await response.blob();
      
      // Verify blob is valid PDF
      if (pdfBlob.size === 0) {
        throw new Error('Received empty PDF response');
      }
      
      console.log(`✅ Generated PDF blob: ${pdfBlob.size} bytes, type: ${pdfBlob.type}`);
      return pdfBlob;
    } catch (error) {
      console.error(`❌ Error generating ${documentType} PDF:`, error);
      throw error;
    }
  }

  /**
   * Download PDF for any document type
   * @param {string} documentType - Document type
   * @param {Object} documentData - Document form data
   * @param {string} filename - Optional filename
   */
  async downloadPDF(documentType, documentData, filename = null) {
    try {
      // Use download=true parameter for downloads
      const pdfBlob = await this.generatePDF(documentType, documentData, true);
      
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `${documentType}-${new Date().toISOString().split('T')[0]}.pdf`;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      console.log(`✅ ${documentType} PDF downloaded successfully`);
    } catch (error) {
      console.error(`❌ Error downloading ${documentType} PDF:`, error);
      throw error;
    }
  }

  /**
   * Generate HTML content for document preview
   * @param {string} documentType - Type of document (TRF, PDS, etc.)
   * @param {Object} documentData - Document form data
   * @returns {Promise<string>} HTML content
   */
  async generateHTML(documentType, documentData) {
    try {
      console.log(`🌐 Generating HTML for ${documentType}...`);
      
      // Use custom fetch since we need text response instead of JSON
      const headers = await this.apiService.getHeaders();
      
      const response = await fetch(`${this.baseURL}/generate-html/${documentType}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ 
          documentData
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate HTML');
      }

      const htmlContent = await response.text();
      console.log(`✅ ${documentType} HTML generated successfully`);
      
      return htmlContent;
    } catch (error) {
      console.error(`❌ Error generating ${documentType} HTML:`, error);
      throw error;
    }
  }
}

export default new PDFGenerationService();