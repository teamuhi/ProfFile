import { auth } from '../config/firebase';
import { getApiBaseUrl } from '../utils/apiConfig';

const API_BASE_URL = `${getApiBaseUrl()}/api`;

class ChatbotAPI {
  constructor() {
    this.baseURL = `${API_BASE_URL}/chatbot`;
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
   * Send a message to the chatbot
   * @param {string} message - The message to send
   * @param {File} imageFile - Optional image file for context
   * @returns {Promise<Object>} Response from the chatbot
   */
  async sendMessage(message, imageFile = null) {
    try {
      const formData = new FormData();
      formData.append('message', message);

      if (imageFile) {
        formData.append('image', imageFile);
      }

      console.log('💬 Sending message to chatbot:', message.substring(0, 50) + '...');

      const response = await fetch(`${this.baseURL}/message`, {
        method: 'POST',
        headers: await this.getAuthHeaders(),
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to send message');
      }

      const result = await response.json();
      console.log('✅ Chatbot response received');
      return result.data;
    } catch (error) {
      console.error('❌ Error sending message:', error);
      throw error;
    }
  }

  /**
   * Get conversation history
   * @param {number} limit - Maximum number of messages to retrieve
   * @returns {Promise<Array>} Array of conversation messages
   */
  async getHistory(limit = 50) {
    try {
      console.log('📜 Fetching conversation history...');

      const response = await fetch(`${this.baseURL}/history?limit=${limit}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to get history');
      }

      const result = await response.json();
      console.log('✅ History retrieved:', result.data.count, 'messages');
      return result.data.messages;
    } catch (error) {
      console.error('❌ Error getting history:', error);
      throw error;
    }
  }

  /**
   * Clear conversation history
   * @returns {Promise<Object>} Success response
   */
  async clearHistory() {
    try {
      console.log('🗑️ Clearing conversation history...');

      const response = await fetch(`${this.baseURL}/history`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to clear history');
      }

      const result = await response.json();
      console.log('✅ History cleared successfully');
      return result;
    } catch (error) {
      console.error('❌ Error clearing history:', error);
      throw error;
    }
  }

  /**
   * Save a memory/preference
   * @param {string} key - Memory key
   * @param {any} value - Memory value
   * @returns {Promise<Object>} Success response
   */
  async saveMemory(key, value) {
    try {
      console.log('🧠 Saving memory:', key);

      const response = await fetch(`${this.baseURL}/memory`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
        body: JSON.stringify({ key, value }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to save memory');
      }

      const result = await response.json();
      console.log('✅ Memory saved successfully');
      return result.data;
    } catch (error) {
      console.error('❌ Error saving memory:', error);
      throw error;
    }
  }

  /**
   * Get a specific memory
   * @param {string} key - Memory key
   * @returns {Promise<any>} Memory value
   */
  async getMemory(key) {
    try {
      console.log('🧠 Getting memory:', key);

      const response = await fetch(`${this.baseURL}/memory/${key}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to get memory');
      }

      const result = await response.json();
      console.log('✅ Memory retrieved');
      return result.data.value;
    } catch (error) {
      console.error('❌ Error getting memory:', error);
      throw error;
    }
  }

  /**
   * Get conversation statistics
   * @returns {Promise<Object>} Statistics object
   */
  async getStats() {
    try {
      console.log('📊 Fetching conversation stats...');

      const response = await fetch(`${this.baseURL}/stats`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to get stats');
      }

      const result = await response.json();
      console.log('✅ Stats retrieved');
      return result.data;
    } catch (error) {
      console.error('❌ Error getting stats:', error);
      throw error;
    }
  }

  /**
   * Check chatbot health
   * @returns {Promise<Object>} Health status
   */
  async checkHealth() {
    try {
      const response = await fetch(`${this.baseURL}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(await this.getAuthHeaders()),
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Health check failed');
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('❌ Error checking health:', error);
      throw error;
    }
  }

  /**
   * Add a journey step with attachment directly from chatbot
   * @param {string} journeyId - The journey ID
   * @param {string} title - Step title
   * @param {string} description - Step description (optional)
   * @param {File} imageFile - Image file to attach (optional for non-first steps)
   * @returns {Promise<Object>} Updated journey object with new step
   */
  async addJourneyStepWithAttachment(journeyId, title, description = '', imageFile = null) {
    try {
      console.log('📝 Adding journey step from chatbot:', title);

      const formData = new FormData();
      formData.append('title', title);
      if (description) {
        formData.append('description', description);
      }
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const response = await fetch(`${this.baseURL}/journey/${journeyId}/add-step`, {
        method: 'POST',
        headers: await this.getAuthHeaders(),
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to add journey step');
      }

      const result = await response.json();
      console.log('✅ Journey step added successfully');
      return result.data;
    } catch (error) {
      console.error('❌ Error adding journey step:', error);
      throw error;
    }
  }
}

export default new ChatbotAPI();
