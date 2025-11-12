import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import templateAPI from '../services/templateAPI';
import '../css/TemplateListForUsers.css';

function TemplateListForUsers({ onTemplateSelect, selectedTemplateId }) {
  const { user } = useAuth();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      loadActiveTemplates();
    }
  }, [user]);

  const loadActiveTemplates = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await templateAPI.getActiveTemplates();
      // Filter templates that have been configured (simplified structure)
      const activeTemplates = response.data.filter(template => 
        template.formBuilder &&
        template.formBuilder.categories &&
        template.formBuilder.categories.length > 0
      );
      
      setTemplates(activeTemplates);
      console.log('✅ Loaded active templates:', activeTemplates.length);
    } catch (error) {
      console.error('❌ Error loading templates:', error);
      setError('Failed to load templates: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'status-active';
      case 'configured': return 'status-configured';
      case 'analyzed': return 'status-analyzed';
      default: return 'status-analyzed';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'active': return 'Active';
      case 'configured': return 'Configured';
      case 'analyzed': return 'Ready for Setup';
      default: return 'Unknown';
    }
  };

  if (loading) {
    return (
      <div className="template-list-container">
        <div className="template-list-header">
          <h2>Available Templates</h2>
        </div>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading templates...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="template-list-container">
        <div className="template-list-header">
          <h2>Available Templates</h2>
        </div>
        <div className="error-state">
          <span className="error-icon">⚠️</span>
          <p>{error}</p>
          <button onClick={loadActiveTemplates} className="retry-button">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="template-list-container">
        <div className="template-list-header">
          <h2>Available Templates</h2>
        </div>
        <div className="empty-state">
          <span className="empty-icon">📄</span>
          <p>No active templates available</p>
          <p className="empty-description">
            Contact your administrator to activate templates for use.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="template-list-container">
      <div className="template-list-header">
        <h2>Available Templates</h2>
        <p className="template-count">{templates.length} template{templates.length !== 1 ? 's' : ''} available</p>
      </div>
      
      <div className="template-list">
        {templates.map(template => (
          <div
            key={template.id}
            className={`template-item ${selectedTemplateId === template.id ? 'selected' : ''}`}
            onClick={() => onTemplateSelect(template)}
          >
            <div className="template-item-header">
              <h3 className="template-name">{template.name}</h3>
              <span className={`template-status ${getStatusColor(template.status)}`}>
                {getStatusText(template.status)}
              </span>
            </div>
            
            {template.description && (
              <p className="template-description">{template.description}</p>
            )}
            
            <div className="template-meta">
              <span className="template-date">
                Created: {new Date(template.createdAt).toLocaleDateString()}
              </span>
              {template.formBuilder && template.formBuilder.categories && (
                <span className="template-fields">
                  {template.formBuilder.categories.length} categor{template.formBuilder.categories.length !== 1 ? 'ies' : 'y'}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TemplateListForUsers;
