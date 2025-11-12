import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import templateAPI from '../services/templateAPI';
import TemplateUploadWizard from '../components/TemplateUploadWizard';
import TemplateList from '../components/TemplateList';
import TemplateEditor from '../components/TemplateEditor';
import '../css/TemplateManagement.css';

function TemplateManagementPage() {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  
  // State management
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentView, setCurrentView] = useState('list'); // 'list', 'upload', 'edit'
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [autofillKeys, setAutofillKeys] = useState([]);

  // Check authentication
  useEffect(() => {
    if (!user) {
      navigate('/signin');
      return;
    }

    // Check if user is admin (temporarily allow all authenticated users for testing)
    if (!userRole) {
      setError('Unauthorized: Admin access required');
      return;
    }
    
    // TODO: Re-enable strict role checking after implementing role management
    // if (userRole !== 'admin' && userRole !== 'sadmin') {
    //   setError('Unauthorized: Admin access required');
    //   return;
    // }
  }, [user, userRole, navigate]);

  // Load templates and autofill keys on component mount
  useEffect(() => {
    if (user && userRole) {
      loadTemplates();
      loadAutofillKeys();
    }
  }, [user, userRole]);

  /**
   * Load all templates for the current user
   */
  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await templateAPI.getTemplates();
      setTemplates(response.data || []);
      
      console.log('✅ Templates loaded:', response.data?.length || 0);
    } catch (error) {
      console.error('❌ Error loading templates:', error);
      setError('Failed to load templates: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Load available autofill keys
   */
  const loadAutofillKeys = async () => {
    try {
      const response = await templateAPI.getAutofillKeys();
      setAutofillKeys(response.data || []);
      
      console.log('✅ Autofill keys loaded:', response.data?.length || 0);
    } catch (error) {
      console.error('❌ Error loading autofill keys:', error);
      // Don't show error for autofill keys, just log it
    }
  };

  /**
   * Handle template upload completion
   */
  const handleTemplateUploaded = (template) => {
    console.log('✅ Template uploaded successfully:', template);
    
    // Add the new template to the list
    setTemplates(prev => [template, ...prev]);
    
    // Switch to edit mode for the new template
    setSelectedTemplate(template);
    setCurrentView('edit');
    
    setError('');
  };

  /**
   * Handle template edit
   */
  const handleEditTemplate = (template) => {
    setSelectedTemplate(template);
    setCurrentView('edit');
  };

  /**
   * Handle uploading a new version of a template
   */
  const handleUploadNewVersion = async (templateId) => {
    const template = templates.find(t => t.id === templateId);
    if (!template) {
      setError('Template not found');
      return;
    }

    // Create file input element
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx';
    
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Validate file type
      if (!file.name.endsWith('.docx')) {
        setError('Please select a DOCX file');
        return;
      }

      try {
        setLoading(true);
        setError('');

        console.log(`📤 Uploading new version for template: ${templateId}`);

        const response = await templateAPI.uploadNewVersion(templateId, file);
        
        if (response.success) {
          // Update template in list
          setTemplates(prev => prev.map(t => 
            t.id === templateId ? response.data : t
          ));
          
          // If we're editing this template, update selected template
          if (selectedTemplate && selectedTemplate.id === templateId) {
            setSelectedTemplate(response.data);
          }
          
          alert(`✅ New version uploaded successfully! Now on version ${response.data.version}`);
          console.log('✅ New template version uploaded:', response.data);
        }
      } catch (error) {
        console.error('❌ Error uploading new version:', error);
        setError('Failed to upload new version: ' + error.message);
        alert('Failed to upload new version: ' + error.message);
      } finally {
        setLoading(false);
      }
    };

    input.click();
  };

  /**
   * Handle template deletion
   */
  const handleDeleteTemplate = async (templateId) => {
    if (!window.confirm('Are you sure you want to delete this template? This action cannot be undone.')) {
      return;
    }

    try {
      setLoading(true);
      await templateAPI.deleteTemplate(templateId);
      
      // Remove template from list
      setTemplates(prev => prev.filter(t => t.id !== templateId));
      
      // If we're editing the deleted template, go back to list
      if (selectedTemplate && selectedTemplate.id === templateId) {
        setCurrentView('list');
        setSelectedTemplate(null);
      }
      
      console.log('✅ Template deleted successfully');
    } catch (error) {
      console.error('❌ Error deleting template:', error);
      setError('Failed to delete template: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle template deactivation
   */
  const handleDeactivateTemplate = async (templateId) => {
    if (!window.confirm('Are you sure you want to deactivate this template? It will no longer be available for use.')) {
      return;
    }

    try {
      setLoading(true);
      await templateAPI.deactivateTemplate(templateId);
      
      // Update template status in the list
      setTemplates(prev => prev.map(t => 
        t.id === templateId ? { ...t, status: 'configured', isActive: false } : t
      ));
      
      console.log('✅ Template deactivated successfully');
    } catch (error) {
      console.error('❌ Error deactivating template:', error);
      setError('Failed to deactivate template: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle template configuration update
   */
  const handleTemplateUpdated = (updatedTemplate) => {
    // Update template in the list
    setTemplates(prev => prev.map(t => 
      t.id === updatedTemplate.id ? updatedTemplate : t
    ));
    
    // Update selected template if it's the same one
    if (selectedTemplate && selectedTemplate.id === updatedTemplate.id) {
      setSelectedTemplate(updatedTemplate);
    }
  };

  /**
   * Handle template save (make active)
   */
  const handleTemplateSaved = (savedTemplate) => {
    // Update template in the list
    setTemplates(prev => prev.map(t => 
      t.id === savedTemplate.id ? savedTemplate : t
    ));
    
    // Update selected template
    setSelectedTemplate(savedTemplate);
    
    console.log('✅ Template saved and activated successfully');
  };

  /**
   * Handle navigation
   */
  const handleNavigateToUpload = () => {
    setCurrentView('upload');
    setSelectedTemplate(null);
    setError('');
  };

  const handleNavigateToList = () => {
    setCurrentView('list');
    setSelectedTemplate(null);
    setError('');
  };

  const handleNavigateToEdit = (template) => {
    setSelectedTemplate(template);
    setCurrentView('edit');
    setError('');
  };

  // Show error if user is not authorized
  if (error && error.includes('Unauthorized')) {
    return (
      <div className="template-management-container">
        <div className="template-error">
          <h2>Access Denied</h2>
          <p>{error}</p>
          <button onClick={() => navigate('/')}>Go Home</button>
        </div>
      </div>
    );
  }

  return (
    <div className="template-management-container">
      {/* Header */}
      <div className="template-header">
        <div className="header-content">
          <h1>Template Management</h1>
          <p>Create and manage document templates for your organization</p>
        </div>
        <div className="header-actions">
          {currentView === 'list' && (
            <button 
              className="btn btn-primary"
              onClick={handleNavigateToUpload}
            >
              <span className="btn-icon">📄</span>
              Upload New Template
            </button>
          )}
          {currentView !== 'list' && (
            <button 
              className="btn btn-secondary"
              onClick={handleNavigateToList}
            >
              <span className="btn-icon">←</span>
              Back to Templates
            </button>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="template-error-banner">
          <span className="error-icon">⚠️</span>
          <span className="error-message">{error}</span>
          <button 
            className="error-close"
            onClick={() => setError('')}
          >
            ×
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="template-loading">
          <div className="loading-spinner"></div>
          <span>Loading...</span>
        </div>
      )}

      {/* Main Content */}
      <div className="template-content">
        {currentView === 'list' && (
          <TemplateList
            templates={templates}
            onEditTemplate={handleEditTemplate}
            onDeactivateTemplate={handleDeactivateTemplate}
            onNavigateToUpload={handleNavigateToUpload}
            onUploadNewVersion={handleUploadNewVersion}
            loading={loading}
          />
        )}

        {currentView === 'upload' && (
          <TemplateUploadWizard
            onTemplateUploaded={handleTemplateUploaded}
            onCancel={handleNavigateToList}
            autofillKeys={autofillKeys}
          />
        )}

        {currentView === 'edit' && selectedTemplate && (
          <TemplateEditor
            template={selectedTemplate}
            autofillKeys={autofillKeys}
            onTemplateUpdated={handleTemplateUpdated}
            onTemplateSaved={handleTemplateSaved}
            onCancel={handleNavigateToList}
          />
        )}
      </div>
    </div>
  );
}

export default TemplateManagementPage;
