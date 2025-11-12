import { auth } from '../config/firebase';
import { getApiBaseUrl } from '../utils/apiConfig';

const API_BASE_URL = `${getApiBaseUrl()}/api`;

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // Get auth token from Firebase
  async getAuthToken() {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('User not authenticated');
    }
    return await user.getIdToken();
  }

  // Create request headers with auth token
  async getHeaders(isFormData = false) {
    const token = await this.getAuthToken();
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    
    return headers;
  }

  // Generic request method
  async request(endpoint, options = {}) {
    try {
      const url = endpoint.startsWith('http') ? endpoint : `${this.baseURL}${endpoint}`;
      const isFormData = options.body instanceof FormData;
      const headers = options.requiresAuth !== false ? await this.getHeaders(isFormData) : { 'Content-Type': 'application/json' };
      
      const response = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...options.headers
        }
      });

      const result = await response.json();
      
      if (!response.ok) {
        const errorMessage = result.message || result.error || 'Request failed';
        
        // Check if this is a "user not found" or "profile not found" error
        if (
          response.status === 404 && 
          (errorMessage.toLowerCase().includes('user') && errorMessage.toLowerCase().includes('not found')) ||
          errorMessage.toLowerCase().includes('profile not found')
        ) {
          console.error('🚨 User account not found - triggering logout and cleanup');
          
          // Create a special error type for deleted users
          const deletedUserError = new Error('USER_DELETED');
          deletedUserError.isUserDeleted = true;
          deletedUserError.originalMessage = errorMessage;
          throw deletedUserError;
        }
        
        throw new Error(errorMessage);
      }

      return result;
    } catch (error) {
      console.error(`API Error (${endpoint}):`, error);
      
      // If this is a user deleted error, trigger logout
      if (error.isUserDeleted) {
        // Import auth dynamically to avoid circular dependencies
        import('../config/firebase').then(({ auth }) => {
          import('firebase/auth').then(({ signOut }) => {
            signOut(auth).then(() => {
              console.log('✅ User signed out due to deleted account');
              // Redirect to login
              window.location.href = '/signInPage';
            }).catch((signOutError) => {
              console.error('❌ Error signing out:', signOutError);
              // Force redirect anyway
              window.location.href = '/signInPage';
            });
          });
        });
      }
      
      throw error;
    }
  }

  // Auth endpoints
  async signInWithGoogle(idToken) {
    return this.request('/auth/google', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({ idToken })
    });
  }

  async verifyToken() {
    return this.request('/auth/verify', {
      method: 'POST'
    });
  }

  async getUserProfile() {
    return this.request('/auth/profile', {
      method: 'GET'
    });
  }

  async getUserData() {
    return this.request('/auth/user-data', {
      method: 'GET'
    });
  }

  async searchUsers(searchQuery = '') {
    // Use the document tagging endpoint which doesn't require admin privileges
    return this.request(`/documents/users/search-for-tagging?q=${encodeURIComponent(searchQuery)}`, {
      method: 'GET'
    });
  }

  async updateUserProfile(userData) {
    return this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
  }

  async revokeTokens() {
    return this.request('/auth/revoke', {
      method: 'POST'
    });
  }

  async deleteAccount() {
    return this.request('/auth/delete', {
      method: 'DELETE'
    });
  }

  // Document endpoints (delegating to existing documentAPI)
  async saveDocument(documentType, data) {
    return this.request('/documents', {
      method: 'POST',
      body: JSON.stringify({ documentType, data })
    });
  }

  async getDocuments(documentType = null) {
    const url = documentType ? `/documents?type=${encodeURIComponent(documentType)}` : '/documents';
    return this.request(url, {
      method: 'GET'
    });
  }

  async getDocument(documentId) {
    return this.request(`/documents/${documentId}`, {
      method: 'GET'
    });
  }

  async updateDocument(documentId, data) {
    return this.request(`/documents/${documentId}`, {
      method: 'PUT',
      body: JSON.stringify({ data })
    });
  }

  async deleteDocument(documentId) {
    return this.request(`/documents/${documentId}`, {
      method: 'DELETE'
    });
  }

  async recordDownload(documentId) {
    return this.request(`/documents/${documentId}/download`, {
      method: 'POST'
    });
  }

  async getDocumentStats() {
    return this.request('/documents/stats', {
      method: 'GET'
    });
  }

  async getRecentDocuments(limit = 5) {
    return this.request(`/documents/recent/list?limit=${limit}`, {
      method: 'GET'
    });
  }

  // Announcements endpoints
  async getAnnouncements(includeAll = false) {
    const queryParam = includeAll ? '?includeAll=true' : '';
    return this.request(`/announcements${queryParam}`, {
      method: 'GET'
    });
  }

  async getAnnouncement(announcementId) {
    return this.request(`/announcements/${announcementId}`, {
      method: 'GET'
    });
  }

  async createAnnouncement(announcementData) {
    // Check if it's FormData (for file uploads)
    if (announcementData instanceof FormData) {
      return this.request('/announcements', {
        method: 'POST',
        body: announcementData,
        headers: {} // Don't set Content-Type, let browser set it with boundary
      });
    } else {
      return this.request('/announcements', {
        method: 'POST',
        body: JSON.stringify(announcementData)
      });
    }
  }

  async updateAnnouncement(announcementId, announcementData) {
    // Check if it's FormData (for file uploads)
    if (announcementData instanceof FormData) {
      return this.request(`/announcements/${announcementId}`, {
        method: 'PUT',
        body: announcementData,
        headers: {} // Don't set Content-Type, let browser set it with boundary
      });
    } else {
      return this.request(`/announcements/${announcementId}`, {
        method: 'PUT',
        body: JSON.stringify(announcementData)
      });
    }
  }

  async deleteAnnouncement(announcementId) {
    return this.request(`/announcements/${announcementId}`, {
      method: 'DELETE'
    });
  }

  // Health check
  async healthCheck() {
    return this.request('/auth/health', {
      method: 'GET',
      requiresAuth: false
    });
  }

  // Get all users (Admin only)
  async getAllUsers() {
    return this.request('/auth/users', {
      method: 'GET'
    });
  }

  // Get detailed user information by ID (Admin only)
  async getUserDetails(userId) {
    return this.request(`/auth/users/${userId}`, {
      method: 'GET'
    });
  }

  // Update user role (Super Admin only)
  async updateUserRole(userId, role) {
    return this.request(`/auth/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role })
    });
  }

  // Update user profile (Admin only)
  async updateUserProfileAdmin(userId, userData) {
    return this.request(`/auth/users/${userId}/profile`, {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
  }

  // Delete user (Super Admin only)
  async deleteUser(userId) {
    return this.request(`/auth/users/${userId}`, {
      method: 'DELETE'
    });
  }

  // Document tracking methods
  async getTrackedDocuments() {
    return this.request('/documents/tracking/all', {
      method: 'GET'
    });
  }

  async updateReceivingStatus(documentId, formData) {
    const token = await this.getAuthToken();
    const response = await fetch(`${API_BASE_URL}/documents/${documentId}/tracking/receiving-status`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
        // Don't set Content-Type - browser will set it with boundary for FormData
      },
      body: formData
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || error.message || 'Failed to update receiving status');
    }

    return response.json();
  }

  async addTrackingStep(documentId, title, description) {
    return this.request(`/documents/${documentId}/tracking/steps`, {
      method: 'POST',
      body: JSON.stringify({ title, description })
    });
  }

  async addTrackingStepWithFile(documentId, formData) {
    const token = await this.getAuthToken();
    const response = await fetch(`${this.baseURL}/documents/${documentId}/tracking/steps`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to add tracking step');
    }

    return response.json();
  }

  async updateResultStatus(documentId, status, comment = '') {
    return this.request(`/documents/${documentId}/tracking/result-status`, {
      method: 'PUT',
      body: JSON.stringify({ status, comment })
    });
  }

  async updateResultStatusWithFile(documentId, formData) {
    const token = await this.getAuthToken();
    const response = await fetch(`${this.baseURL}/documents/${documentId}/tracking/result-status`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update result status');
    }

    return response.json();
  }

  // System statistics endpoints
  async getSystemStats() {
    return this.request('/admin/stats', {
      method: 'GET'
    });
  }

  // System logs endpoints
  async getSystemLogs(filters = {}) {
    const params = new URLSearchParams();
    if (filters.level) params.append('level', filters.level);
    if (filters.limit) params.append('limit', filters.limit);
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.userId) params.append('userId', filters.userId);
    if (filters.operationType) params.append('operationType', filters.operationType);
    
    const queryString = params.toString();
    return this.request(`/logs${queryString ? '?' + queryString : ''}`, {
      method: 'GET'
    });
  }

  async getLogStats() {
    return this.request('/logs/stats', {
      method: 'GET'
    });
  }

  async clearOldLogs(olderThanDays = 30) {
    return this.request(`/logs/clear?olderThan=${olderThanDays}`, {
      method: 'DELETE'
    });
  }

  // Document settings endpoints
  async getDocumentSettings() {
    return this.request('/admin/document-settings', {
      method: 'GET'
    });
  }

  async updateDocumentSettings(documentType, settings) {
    return this.request(`/admin/document-settings/${documentType}`, {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  }

  async updateGenerationDates(documentType, dates) {
    return this.request(`/admin/generation-dates/${documentType}`, {
      method: 'PUT',
      body: JSON.stringify(dates)
    });
  }

  async updateDocumentRestrictions(department, documentType, allowed) {
    return this.request(`/admin/restrictions/${department}/${documentType}`, {
      method: 'PUT',
      body: JSON.stringify({ allowed })
    });
  }

  // Categories endpoints
  // Get categories (public endpoint - accessible to all authenticated users)
  async getCategories() {
    return this.request('/templates/categories', {
      method: 'GET'
    });
  }

  // Admin-only category management
  async getCategoriesAdmin() {
    return this.request('/admin/categories', {
      method: 'GET'
    });
  }

  async createCategory(name, description) {
    return this.request('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name, description })
    });
  }

  async updateCategory(categoryId, name, description) {
    return this.request(`/admin/categories/${categoryId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, description })
    });
  }

  async deleteCategory(categoryId) {
    return this.request(`/admin/categories/${categoryId}`, {
      method: 'DELETE'
    });
  }

  // Departments endpoints
  // Public endpoint - all authenticated users can read departments
  async getDepartments() {
    return this.request('/auth/departments', {
      method: 'GET'
    });
  }

  async createDepartment(code, name, description) {
    return this.request('/admin/departments', {
      method: 'POST',
      body: JSON.stringify({ code, name, description })
    });
  }

  async updateDepartment(departmentId, code, name, description) {
    return this.request(`/admin/departments/${departmentId}`, {
      method: 'PUT',
      body: JSON.stringify({ code, name, description })
    });
  }

  async deleteDepartment(departmentId) {
    return this.request(`/admin/departments/${departmentId}`, {
      method: 'DELETE'
    });
  }

  // Template access restrictions endpoints
  async getTemplateAccess(templateId) {
    return this.request(`/admin/template-access/${templateId}`, {
      method: 'GET'
    });
  }

  async updateTemplateAccess(templateId, allowedDepartments) {
    return this.request(`/admin/template-access/${templateId}`, {
      method: 'PUT',
      body: JSON.stringify({ allowedDepartments })
    });
  }

  // Template endpoints
  async getTemplates() {
    return this.request('/templates', {
      method: 'GET'
    });
  }

  // ===== ADMIN DELETE/LIST UTILITIES =====
  // Documents (admin-wide)
  async adminListDocuments({ owner, templateId, search, hasTracking } = {}) {
    const params = new URLSearchParams();
    if (owner) params.append('owner', owner);
    if (templateId) params.append('templateId', templateId);
    if (search) params.append('search', search);
    if (hasTracking !== undefined) params.append('hasTracking', String(hasTracking));
    const qs = params.toString();
    return this.request(`/admin/documents${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  async adminDeleteDocument(documentId, { deleteTracking = false, deleteJourney = false } = {}) {
    const params = new URLSearchParams();
    params.append('deleteTracking', String(!!deleteTracking));
    params.append('deleteJourney', String(!!deleteJourney));
    const qs = params.toString();
    return this.request(`/admin/documents/${documentId}${qs ? `?${qs}` : ''}`, { method: 'DELETE' });
  }

  // Tracking (admin-wide)
  async adminListTracking({ owner, templateId, search } = {}) {
    const params = new URLSearchParams();
    if (owner) params.append('owner', owner);
    if (templateId) params.append('templateId', templateId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return this.request(`/admin/tracking${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  async adminClearTracking(documentId) {
    return this.request(`/admin/tracking/${documentId}`, { method: 'DELETE' });
  }

  // Journeys (admin-wide)
  async adminListJourneys({ owner, templateId, search } = {}) {
    const params = new URLSearchParams();
    if (owner) params.append('owner', owner);
    if (templateId) params.append('templateId', templateId);
    if (search) params.append('search', search);
    const qs = params.toString();
    return this.request(`/admin/journeys${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  async adminDeleteJourney(journeyId) {
    return this.request(`/admin/journeys/${journeyId}`, { method: 'DELETE' });
  }

  // Templates (admin-wide)
  async adminDeleteTemplate(templateId, { cascadeDocuments = false } = {}) {
    const params = new URLSearchParams();
    params.append('cascadeDocuments', String(!!cascadeDocuments));
    const qs = params.toString();
    return this.request(`/admin/templates/${templateId}${qs ? `?${qs}` : ''}`, { method: 'DELETE' });
  }
}

export default new ApiService();