import { useState } from 'react';
import { useAuth } from '../hooks/useAuth'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/SelfTracking.css';

function SelfTrackingDetail({ document, onBack, onUpdate }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAddStepForm, setShowAddStepForm] = useState(false);
  const [newStep, setNewStep] = useState({ title: '', description: '' });
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [finalComment, setFinalComment] = useState('');

  // Helper function to get document name
  const getDocumentName = () => {
    // Priority: data.title > data.templateName > documentType
    if (document.data?.title) {
      return document.data.title;
    }
    if (document.data?.templateName) {
      return document.data.templateName;
    }
    return document.documentType || 'Document';
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Unknown date';
    
    try {
      // Handle Firestore timestamp objects
      if (dateValue.seconds) {
        return new Date(dateValue.seconds * 1000).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      }
      // Handle Date objects
      if (dateValue instanceof Date) {
        return dateValue.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      }
      // Handle string dates
      if (typeof dateValue === 'string') {
        const parsedDate = new Date(dateValue);
        if (!isNaN(parsedDate.getTime())) {
          return parsedDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        }
        return dateValue;
      }
      return 'Unknown date';
    } catch (error) {
      return 'Unknown date';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ffc107';
      case 'in_progress': return '#17a2b8';
      case 'completed': return '#28a745';
      default: return '#6c757d';
    }
  };

  const addStep = async () => {
    if (!newStep.title.trim()) {
      setError('Step title is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/self-tracking/steps`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify(newStep)
      });

      if (response.ok) {
        setNewStep({ title: '', description: '' });
        setShowAddStepForm(false);
        onUpdate(); // Refresh the document
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to add step');
      }
    } catch (error) {
      console.error('Error adding step:', error);
      setError('Failed to add step');
    } finally {
      setLoading(false);
    }
  };

  const updateStepStatus = async (stepId, status, comment = '') => {
    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/self-tracking/steps/${stepId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ status, comment })
      });

      if (response.ok) {
        onUpdate(); // Refresh the document
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to update step status');
      }
    } catch (error) {
      console.error('Error updating step status:', error);
      setError('Failed to update step status');
    } finally {
      setLoading(false);
    }
  };

  const deleteStep = async (stepId) => {
    if (!window.confirm('Are you sure you want to delete this step?')) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/self-tracking/steps/${stepId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        onUpdate(); // Refresh the document
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to delete step');
      }
    } catch (error) {
      console.error('Error deleting step:', error);
      setError('Failed to delete step');
    } finally {
      setLoading(false);
    }
  };

  const completeTracking = async () => {
    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/self-tracking/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ finalComment })
      });

      if (response.ok) {
        setShowCompleteForm(false);
        setFinalComment('');
        onUpdate(); // Refresh the document
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to complete tracking');
      }
    } catch (error) {
      console.error('Error completing tracking:', error);
      setError('Failed to complete tracking');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="self-tracking-detail-container">
      <div className="self-tracking-detail-header">
        <button className="btn-secondary" onClick={onBack}>
          ← Back to List
        </button>
        <h1>{getDocumentName()} - Self Tracking</h1>
        <div className="tracking-status">
          {document.tracking.isActive ? (
            <span className="status-badge active">Active</span>
          ) : (
            <span className="status-badge completed">Completed</span>
          )}  
        </div>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="self-tracking-detail-content">
        {/* Tracking Overview */}
        <div className="tracking-overview">
          <h2>Tracking Overview</h2>
          <div className="overview-grid">
            <div className="overview-item">
              <span className="label">Started:</span>
              <span className="value">{formatDate(document.tracking.dateStarted)}</span>
            </div>
            <div className="overview-item">
              <span className="label">Last Updated:</span>
              <span className="value">{formatDate(document.tracking.lastUpdated)}</span>
            </div>
            <div className="overview-item">
              <span className="label">Mode:</span>
              <span className="value">{document.tracking.mode || 'admin'}</span>
            </div>
            {document.tracking.dateCompleted && (
              <div className="overview-item">
                <span className="label">Completed:</span>
                <span className="value">{formatDate(document.tracking.dateCompleted)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Custom Steps */}
        {document.tracking.mode === 'self' && (
          <div className="custom-steps-section">
            <div className="section-header">
              <h2>Custom Steps</h2>
              {document.tracking.isActive && (
                <button 
                  className="btn-primary"
                  onClick={() => setShowAddStepForm(true)}
                  disabled={loading}
                >
                  Add Step
                </button>
              )}
            </div>

            {/* Add Step Form */}
            {showAddStepForm && (
              <div className="add-step-form">
                <h3>Add New Step</h3>
                <div className="form-group">
                  <label>Step Title:</label>
                  <input
                    type="text"
                    value={newStep.title}
                    onChange={(e) => setNewStep({ ...newStep, title: e.target.value })}
                    placeholder="Enter step title"
                  />
                </div>
                <div className="form-group">
                  <label>Description:</label>
                  <textarea
                    value={newStep.description}
                    onChange={(e) => setNewStep({ ...newStep, description: e.target.value })}
                    placeholder="Enter step description"
                    rows="3"
                  />
                </div>
                <div className="form-actions">
                  <button 
                    className="btn-primary"
                    onClick={addStep}
                    disabled={loading}
                  >
                    {loading ? 'Adding...' : 'Add Step'}
                  </button>
                  <button 
                    className="btn-secondary"
                    onClick={() => {
                      setShowAddStepForm(false);
                      setNewStep({ title: '', description: '' });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Steps List */}
            {document.tracking.customSteps && document.tracking.customSteps.length > 0 ? (
              <div className="steps-list">
                {document.tracking.customSteps.map((step, index) => (
                  <div key={step.id} className="step-item">
                    <div className="step-header">
                      <div className="step-info">
                        <h4>{step.title}</h4>
                        <p className="step-description">{step.description}</p>
                        <div className="step-meta">
                          <span>Created: {formatDate(step.createdAt)}</span>
                          {step.completedAt && (
                            <span>Completed: {formatDate(step.completedAt)}</span>
                          )}
                        </div>
                      </div>
                      <div className="step-actions">
                        <span 
                          className="status-badge"
                          style={{ backgroundColor: getStatusColor(step.status) }}
                        >
                          {step.status}
                        </span>
                        {document.tracking.isActive && (
                          <div className="step-buttons">
                            {step.status !== 'in_progress' && (
                              <button 
                                className="btn-small btn-primary"
                                onClick={() => updateStepStatus(step.id, 'in_progress')}
                                disabled={loading}
                              >
                                Start
                              </button>
                            )}
                            {step.status !== 'completed' && (
                              <button 
                                className="btn-small btn-success"
                                onClick={() => updateStepStatus(step.id, 'completed')}
                                disabled={loading}
                              >
                                Complete
                              </button>
                            )}
                            <button 
                              className="btn-small btn-danger"
                              onClick={() => deleteStep(step.id)}
                              disabled={loading}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <p>No custom steps added yet.</p>
                {document.tracking.isActive && (
                  <button 
                    className="btn-primary"
                    onClick={() => setShowAddStepForm(true)}
                  >
                    Add Your First Step
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Comments */}
        {document.tracking.comments && document.tracking.comments.length > 0 && (
          <div className="comments-section">
            <h2>Comments</h2>
            <div className="comments-list">
              {document.tracking.comments.map((comment, index) => (
                <div key={index} className="comment-item">
                  <div className="comment-header">
                    <span className="comment-type">{comment.type}</span>
                    <span className="comment-date">{formatDate(comment.timestamp)}</span>
                  </div>
                  <p className="comment-content">{comment.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Complete Tracking */}
        {document.tracking.isActive && document.tracking.mode === 'self' && (
          <div className="complete-tracking-section">
            <button 
              className="btn-success btn-large"
              onClick={() => setShowCompleteForm(true)}
            >
              Complete Tracking
            </button>
          </div>
        )}

        {/* Complete Form */}
        {showCompleteForm && (
          <div className="complete-form">
            <h3>Complete Self Tracking</h3>
            <div className="form-group">
              <label>Final Comment (Optional):</label>
              <textarea
                value={finalComment}
                onChange={(e) => setFinalComment(e.target.value)}
                placeholder="Enter any final comments about the tracking process"
                rows="3"
              />
            </div>
            <div className="form-actions">
              <button 
                className="btn-success"
                onClick={completeTracking}
                disabled={loading}
              >
                {loading ? 'Completing...' : 'Complete Tracking'}
              </button>
              <button 
                className="btn-secondary"
                onClick={() => {
                  setShowCompleteForm(false);
                  setFinalComment('');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SelfTrackingDetail;
