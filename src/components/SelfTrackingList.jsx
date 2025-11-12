import { useState } from 'react';
import { useAuth } from '../hooks/useAuth'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/SelfTracking.css';

function SelfTrackingList({ documents, onDocumentSelect, onRefresh }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // all, active, completed
  const [isListView, setIsListView] = useState(false); // false = card view (default), true = list view

  // Helper function to get document display name
  const getDocumentName = (doc) => {
    console.log('🔍 SelfTrackingList - getDocumentName called for doc:', doc.id);
    console.log('🔍 SelfTrackingList - doc.data:', doc.data);
    console.log('🔍 SelfTrackingList - doc.data?.title:', doc.data?.title);
    console.log('🔍 SelfTrackingList - doc.data?.templateName:', doc.data?.templateName);
    console.log('🔍 SelfTrackingList - doc.documentType:', doc.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (doc.data?.title) {
      console.log('🔍 SelfTrackingList - Using data.title:', doc.data.title);
      return doc.data.title;
    }
    if (doc.data?.templateName) {
      console.log('🔍 SelfTrackingList - Using data.templateName:', doc.data.templateName);
      return doc.data.templateName;
    }
    console.log('🔍 SelfTrackingList - Using documentType:', doc.documentType);
    return doc.documentType || 'Document';
  };

  const filteredDocuments = documents.filter(doc => {
    if (filter === 'active') return doc.tracking.isActive;
    if (filter === 'completed') return !doc.tracking.isActive;
    return true;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ffc107';
      case 'in_progress': return '#17a2b8';
      case 'completed': return '#28a745';
      default: return '#6c757d';
    }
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
      // Handle string dates (parse and reformat for consistency)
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
        return dateValue; // Return as-is if can't parse
      }
      return 'Unknown date';
    } catch (error) {
      return 'Unknown date';
    }
  };

  const startTracking = async (documentId, mode = 'self') => {
    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${documentId}/start-tracking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ mode })
      });

      if (response.ok) {
        console.log('Tracking started successfully');
        onRefresh(); // Refresh the list
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to start tracking');
      }
    } catch (error) {
      console.error('Error starting tracking:', error);
      setError('Failed to start tracking');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="self-tracking-list-container">
      <div className="self-tracking-header">
        <h1>My Document Tracking</h1>
        <p>Track your own document processing steps</p>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="self-tracking-content">
        {/* Filter Controls */}
        <div className="filter-controls">
          <div className="filter-buttons">
            <button 
              className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({documents.length})
            </button>
            <button 
              className={`filter-btn ${filter === 'active' ? 'active' : ''}`}
              onClick={() => setFilter('active')}
            >
              Active ({documents.filter(d => d.tracking.isActive).length})
            </button>
            <button 
              className={`filter-btn ${filter === 'completed' ? 'active' : ''}`}
              onClick={() => setFilter('completed')}
            >
              Completed ({documents.filter(d => !d.tracking.isActive).length})
            </button>
          </div>
          <div className="view-toggle-wrapper">
            <button 
              type="button" 
              className="view-toggle-btn"
              onClick={() => setIsListView(v => !v)}
            >
              {isListView ? "Card View" : "List View"}
            </button>
          </div>
        </div>

        {filteredDocuments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No tracked documents</h3>
            <p>No documents match the current filter.</p>
          </div>
        ) : isListView ? (
          <div className="self-tracking-table-container">
            <table className="self-tracking-table">
              <thead>
                <tr>
                  <th>Document Name</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th>Started</th>
                  <th>Last Updated</th>
                  <th>Steps/Comments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.map((doc) => {
                  const displayName = getDocumentName(doc);
                  return (
                    <tr key={doc.id}>
                      <td className="doc-name">{displayName}</td>
                      <td>{doc.tracking.mode || 'admin'}</td>
                      <td>
                        {doc.tracking.isActive ? (
                          <span className="status-badge active">Active</span>
                        ) : (
                          <span className="status-badge completed">Completed</span>
                        )}
                      </td>
                      <td>{formatDate(doc.tracking.dateStarted)}</td>
                      <td>{formatDate(doc.tracking.lastUpdated)}</td>
                      <td>
                        {doc.tracking.mode === 'self' && doc.tracking.customSteps ? (
                          <span>{doc.tracking.customSteps.filter(step => step.status === 'completed').length} / {doc.tracking.customSteps.length}</span>
                        ) : (
                          <span>{doc.tracking.comments.length} comments</span>
                        )}
                      </td>
                      <td>
                        {!doc.tracking ? (
                          <button 
                            className="btn-primary-table"
                            onClick={() => startTracking(doc.id, 'self')}
                            disabled={loading}
                          >
                            {loading ? 'Starting...' : 'Start'}
                          </button>
                        ) : (
                          <button 
                            className="btn-primary-table"
                            onClick={() => onDocumentSelect(doc)}
                          >
                            Manage
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="self-tracking-grid">
            {filteredDocuments.map((doc) => {
              const displayName = getDocumentName(doc);
              console.log(`🎨 Self RENDERING - doc.id: ${doc.id}, displayName: "${displayName}", doc.data:`, doc.data);
              return (
              <div key={doc.id} className="self-tracking-card">
                <div className="self-tracking-card-header">
                  <div className="document-info">
                    <h3>{displayName}</h3>
                    <p className="tracking-mode">Mode: {doc.tracking.mode || 'admin'}</p>
                  </div>
                  <div className="tracking-status">
                    {doc.tracking.mode === 'self' && doc.tracking.customSteps && (
                      <div className="step-summary">
                        {doc.tracking.customSteps.filter(step => step.status === 'completed').length} / {doc.tracking.customSteps.length} completed
                      </div>
                    )}
                    {doc.tracking.isActive ? (
                      <span className="status-badge active">Active</span>
                    ) : (
                      <span className="status-badge completed">Completed</span>
                    )}
                  </div>
                </div>

                <div className="self-tracking-card-body">
                  <div className="tracking-info">
                    <div className="info-item">
                      <span className="label">Started:</span>
                      <span className="value">{formatDate(doc.tracking.dateStarted)}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Last Updated:</span>
                      <span className="value">{formatDate(doc.tracking.lastUpdated)}</span>
                    </div>
                    {doc.tracking.mode === 'self' && doc.tracking.customSteps && (
                      <div className="info-item">
                        <span className="label">Custom Steps:</span>
                        <span className="value">{doc.tracking.customSteps.length}</span>
                      </div>
                    )}
                    <div className="info-item">
                      <span className="label">Comments:</span>
                      <span className="value">{doc.tracking.comments.length}</span>
                    </div>
                  </div>

                  <div className="tracking-actions">
                    {!doc.tracking ? (
                      <button 
                        className="btn-primary"
                        onClick={() => startTracking(doc.id, 'self')}
                        disabled={loading}
                      >
                        {loading ? 'Starting...' : 'Start Self Tracking'}
                      </button>
                    ) : (
                      <button 
                        className="btn-primary"
                        onClick={() => onDocumentSelect(doc)}
                      >
                        Manage Tracking
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default SelfTrackingList;
