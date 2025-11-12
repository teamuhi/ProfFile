import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../contexts/ThemeContext'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/AdminTrackingDarkMode.css';
import '../css/AdminTrackingLightMode.css';

function AdminTrackingDetail({ document, onBack, onUpdate }) {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [tracking, setTracking] = useState(document.tracking);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Form states
  const [showReceivingStatusForm, setShowReceivingStatusForm] = useState(false);
  const [showStepForm, setShowStepForm] = useState(false);
  const [showResultStatusForm, setShowResultStatusForm] = useState(false);
  const [showAttachmentForm, setShowAttachmentForm] = useState(false);
  
  // Form data
  const [receivingStatus, setReceivingStatus] = useState('');
  const [receivingComment, setReceivingComment] = useState('');
  const [stepTitle, setStepTitle] = useState('');
  const [stepDescription, setStepDescription] = useState('');
  const [stepFile, setStepFile] = useState(null);
  const [resultStatus, setResultStatus] = useState('');
  const [resultComment, setResultComment] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    setTracking(document.tracking);
  }, [document.tracking]);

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

  // Helper function to download linked document
  const downloadLinkedDocument = async () => {
    if (!document.pdfUrl && !document.downloadUrl) {
      alert('No document available for download');
      return;
    }

    try {
      const url = document.pdfUrl || document.downloadUrl;
      const link = window.document.createElement('a');
      link.href = url;
      link.download = `${document.documentType}_${document.id}.pdf`;
      link.target = '_blank';
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    } catch (err) {
      console.error('Error downloading document:', err);
      alert('Failed to download document');
    }
  };

  // Helper function to download tracking attachment
  const downloadAttachment = async (attachment) => {
    try {
      const link = window.document.createElement('a');
      link.href = attachment.url;
      link.download = attachment.name;
      link.target = '_blank';
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    } catch (err) {
      console.error('Error downloading attachment:', err);
      alert('Failed to download attachment');
    }
  };

  // Handle file selection for attachments
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const currentAttachments = tracking.attachments || [];
    
    // Check if adding these files would exceed the limit
    if (currentAttachments.length + files.length > 2) {
      setError(`You can only upload a maximum of 2 attachments. Currently ${currentAttachments.length} attached.`);
      return;
    }

    // Validate file size (max 10MB per file)
    const maxSize = 10 * 1024 * 1024; // 10MB
    const oversizedFiles = files.filter(file => file.size > maxSize);
    if (oversizedFiles.length > 0) {
      setError('Each file must be less than 10MB');
      return;
    }

    setSelectedFiles(files);
    setError('');
  };

  // Upload attachments
  const handleUploadAttachments = async () => {
    if (selectedFiles.length === 0) {
      setError('Please select files to upload');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setUploadProgress(0);

      const formData = new FormData();
      selectedFiles.forEach(file => {
        formData.append('attachments', file);
      });

      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/tracking/attachments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setTracking(result.tracking);
        setShowAttachmentForm(false);
        setSelectedFiles([]);
        setUploadProgress(0);
        onUpdate();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to upload attachments');
      }
    } catch (err) {
      console.error('Error uploading attachments:', err);
      setError('Failed to upload attachments');
    } finally {
      setLoading(false);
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

  const getStatusColor = (status) => {
    switch (status) {
      case 'Received': return '#28a745';
      case 'Partially Received': return '#ffc107';
      case 'Permanently Received': return '#17a2b8';
      case 'Rejected': return '#dc3545';
      case 'Done': return '#28a745';
      case 'Returned': return '#6f42c1';
      case 'Returned with Comments': return '#fd7e14';
      default: return '#6c757d';
    }
  };

  const getStepIcon = (type) => {
    switch (type) {
      case 'status_update': return '📋';
      case 'process_step': return '⚙️';
      case 'result': return '✅';
      default: return '📝';
    }
  };

  const handleUpdateReceivingStatus = async (e) => {
    e.preventDefault();
    if (!receivingStatus) return;

    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/tracking/receiving-status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({
          status: receivingStatus,
          comment: receivingComment
        })
      });

      if (response.ok) {
        const result = await response.json();
        setTracking(result.tracking);
        setShowReceivingStatusForm(false);
        setReceivingStatus('');
        setReceivingComment('');
        onUpdate();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to update receiving status');
      }
    } catch (error) {
      console.error('Error updating receiving status:', error);
      setError('Failed to update receiving status');
    } finally {
      setLoading(false);
    }
  };

  const handleAddStep = async (e) => {
    e.preventDefault();
    if (!stepTitle || !stepDescription) return;

    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      
      // Use FormData if file is attached
      let body, headers;
      if (stepFile) {
        const formData = new FormData();
        formData.append('title', stepTitle);
        formData.append('description', stepDescription);
        formData.append('attachment', stepFile);
        body = formData;
        headers = {
          'Authorization': `Bearer ${await user.getIdToken()}`
        };
      } else {
        body = JSON.stringify({
          title: stepTitle,
          description: stepDescription
        });
        headers = {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        };
      }
      
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/tracking/steps`, {
        method: 'POST',
        headers: headers,
        body: body
      });

      if (response.ok) {
        const result = await response.json();
        setTracking(result.tracking);
        setShowStepForm(false);
        setStepTitle('');
        setStepDescription('');
        setStepFile(null);
        onUpdate();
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

  const handleUpdateResultStatus = async (e) => {
    e.preventDefault();
    if (!resultStatus) return;

    try {
      setLoading(true);
      setError('');
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/tracking/result-status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({
          status: resultStatus,
          comment: resultComment
        })
      });

      if (response.ok) {
        const result = await response.json();
        setTracking(result.tracking);
        setShowResultStatusForm(false);
        setResultStatus('');
        setResultComment('');
        onUpdate();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to update result status');
      }
    } catch (error) {
      console.error('Error updating result status:', error);
      setError('Failed to update result status');
    } finally {
      setLoading(false);
    }
  };

  const canAddSteps = tracking.receivingStatus && tracking.isActive;
  const canSetResult = tracking.receivingStatus && tracking.isActive;

  return (
    <div className="admin-tracking-detail-container">
      <div className="admin-tracking-detail-header">
        <button className="btn-back" onClick={onBack}>
          &larr; Back to List
        </button>
        <h1>{getDocumentName()} - Admin Tracking</h1>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="admin-tracking-detail-content">
        {/* Status Overview */}
        <div className="status-overview">
          <div className="status-card">
            <h3>Current Status</h3>
            <div className="status-display">
              {tracking.receivingStatus && (
                <div className="status-item">
                  <span className="status-label">Receiving Status:</span>
                  <span 
                    className="status-value"
                    style={{ color: getStatusColor(tracking.receivingStatus) }}
                  >
                    {tracking.receivingStatus}
                  </span>
                </div>
              )}
              {tracking.resultStatus && (
                <div className="status-item">
                  <span className="status-label">Result Status:</span>
                  <span 
                    className="status-value"
                    style={{ color: getStatusColor(tracking.resultStatus) }}
                  >
                    {tracking.resultStatus}
                  </span>
                </div>
              )}
              {!tracking.receivingStatus && !tracking.resultStatus && (
                <div className="status-item">
                  <span className="status-value pending">Pending Review</span>
                </div>
              )}
            </div>
          </div>

          <div className="info-card">
            <h3>Tracking Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <span className="label">Started:</span>
                <span className="value">{formatDate(tracking.dateStarted)}</span>
              </div>
              <div className="info-item">
                <span className="label">Last Updated:</span>
                <span className="value">{formatDate(tracking.lastUpdated)}</span>
              </div>
              {tracking.dateCompleted && (
                <div className="info-item">
                  <span className="label">Completed:</span>
                  <span className="value">{formatDate(tracking.dateCompleted)}</span>
                </div>
              )}
              <div className="info-item">
                <span className="label">Total Steps:</span>
                <span className="value">{tracking.steps.length}</span>
              </div>
              <div className="info-item">
                <span className="label">Attachments:</span>
                <span className="value">{tracking.attachments?.length || 0} / 2</span>
              </div>
            </div>
          </div>
        </div>

        {/* Linked Document Download */}
        {(document.pdfUrl || document.downloadUrl) && (
          <div className="document-download-section">
            <h3>Linked Document</h3>
            <button 
              className="btn-download-document"
              onClick={downloadLinkedDocument}
            >
              📄 Download Document PDF
            </button>
          </div>
        )}

        {/* Attachments Section */}
        {tracking.attachments && tracking.attachments.length > 0 && (
          <div className="attachments-display-section">
            <h3>Attachments ({tracking.attachments.length}/2)</h3>
            <div className="attachments-list">
              {tracking.attachments.map((attachment, index) => (
                <div key={index} className="attachment-item">
                  <div className="attachment-info">
                    <span className="attachment-icon">📎</span>
                    <div className="attachment-details">
                      <span className="attachment-name">{attachment.name}</span>
                      <span className="attachment-size">
                        {(attachment.size / 1024).toFixed(2)} KB
                      </span>
                      <span className="attachment-date">
                        Uploaded: {formatDate(attachment.uploadedAt)}
                      </span>
                    </div>
                  </div>
                  <button 
                    className="btn-download-attachment"
                    onClick={() => downloadAttachment(attachment)}
                  >
                    ⬇️ Download
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Admin Actions */}
        {tracking.isActive && (
          <div className="admin-actions">
            <h3>Admin Actions</h3>
            <div className="action-buttons">
              {!tracking.receivingStatus && (
                <button 
                  className="btn-action"
                  onClick={() => setShowReceivingStatusForm(true)}
                >
                  Set Receiving Status
                </button>
              )}
              {canAddSteps && (
                <button 
                  className="btn-action"
                  onClick={() => setShowStepForm(true)}
                >
                  Add Step
                </button>
              )}
              {canSetResult && (
                <button 
                  className="btn-action"
                  onClick={() => setShowResultStatusForm(true)}
                >
                  Set Result Status
                </button>
              )}
              {((tracking.attachments?.length || 0) < 2) && (
                <button 
                  className="btn-action"
                  onClick={() => setShowAttachmentForm(true)}
                >
                  📎 Upload Attachments ({tracking.attachments?.length || 0}/2)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Receiving Status Form */}
        {showReceivingStatusForm && (
          <div className="form-modal">
            <div className="form-content">
              <h3>Set Receiving Status</h3>
              <form onSubmit={handleUpdateReceivingStatus}>
                <div className="form-group">
                  <label>Status:</label>
                  <select 
                    value={receivingStatus} 
                    onChange={(e) => setReceivingStatus(e.target.value)}
                    required
                  >
                    <option value="">Select Status</option>
                    <option value="Received">Received</option>
                    <option value="Partially Received">Partially Received</option>
                    <option value="Permanently Received">Permanently Received</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Comment (Optional):</label>
                  <textarea 
                    value={receivingComment} 
                    onChange={(e) => setReceivingComment(e.target.value)}
                    rows="3"
                    placeholder="Add any comments about the receiving status..."
                  />
                </div>
                <div className="form-actions">
                  <button type="button" onClick={() => setShowReceivingStatusForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={loading}>
                    {loading ? 'Updating...' : 'Update Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Step Form */}
        {showStepForm && (
          <div className="form-modal">
            <div className="form-content">
              <h3>Add Processing Step</h3>
              <form onSubmit={handleAddStep}>
                <div className="form-group">
                  <label>Step Title:</label>
                  <input 
                    type="text" 
                    value={stepTitle} 
                    onChange={(e) => setStepTitle(e.target.value)}
                    required
                    placeholder="Enter step title..."
                  />
                </div>
                <div className="form-group">
                  <label>Step Description:</label>
                  <textarea 
                    value={stepDescription} 
                    onChange={(e) => setStepDescription(e.target.value)}
                    rows="4"
                    required
                    placeholder="Describe what happened in this step..."
                  />
                </div>
                <div className="form-group">
                  <label>Attachment (Optional):</label>
                  <input 
                    type="file" 
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        // Validate file size (10MB)
                        const maxSize = 10 * 1024 * 1024;
                        if (file.size > maxSize) {
                          alert('File must be less than 10MB');
                          e.target.value = '';
                          return;
                        }
                        setStepFile(file);
                      }
                    }}
                  />
                  {stepFile && (
                    <div style={{ marginTop: '8px', fontSize: '14px', color: '#666' }}>
                      Selected: {stepFile.name} ({(stepFile.size / 1024 / 1024).toFixed(2)} MB)
                      <button 
                        type="button" 
                        onClick={() => setStepFile(null)}
                        style={{ marginLeft: '10px', padding: '2px 8px', fontSize: '12px' }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  <small style={{ display: 'block', marginTop: '4px', color: '#888' }}>
                    Max 1 file, 10MB. Accepted: Images (JPG, PNG, GIF) or PDF
                  </small>
                </div>
                <div className="form-actions">
                  <button type="button" onClick={() => setShowStepForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={loading}>
                    {loading ? 'Adding...' : 'Add Step'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Result Status Form */}
        {showResultStatusForm && (
          <div className="form-modal">
            <div className="form-content">
              <h3>Set Result Status</h3>
              <form onSubmit={handleUpdateResultStatus}>
                <div className="form-group">
                  <label>Result Status:</label>
                  <select 
                    value={resultStatus} 
                    onChange={(e) => setResultStatus(e.target.value)}
                    required
                  >
                    <option value="">Select Result</option>
                    {tracking.receivingStatus === 'Permanently Received' && (
                      <option value="Done">Done</option>
                    )}
                    <option value="Returned">Returned</option>
                    <option value="Returned with Comments">Returned with Comments</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Comment (Optional):</label>
                  <textarea 
                    value={resultComment} 
                    onChange={(e) => setResultComment(e.target.value)}
                    rows="3"
                    placeholder="Add any final comments..."
                  />
                </div>
                <div className="form-actions">
                  <button type="button" onClick={() => setShowResultStatusForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={loading}>
                    {loading ? 'Updating...' : 'Set Result'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Upload Attachments Form */}
        {showAttachmentForm && (
          <div className="form-modal">
            <div className="form-content">
              <h3>Upload Attachments</h3>
              <p className="form-note">
                You can upload up to {2 - (tracking.attachments?.length || 0)} more attachment(s). 
                Maximum file size: 10MB per file.
              </p>
              <div className="form-group">
                <label>Select Files:</label>
                <input 
                  type="file" 
                  onChange={handleFileSelect}
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls"
                />
                {selectedFiles.length > 0 && (
                  <div className="selected-files-preview">
                    <h4>Selected Files:</h4>
                    <ul>
                      {selectedFiles.map((file, index) => (
                        <li key={index}>
                          {file.name} ({(file.size / 1024).toFixed(2)} KB)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="upload-progress">
                  <div className="progress-bar" style={{ width: `${uploadProgress}%` }}>
                    {uploadProgress}%
                  </div>
                </div>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => {
                  setShowAttachmentForm(false);
                  setSelectedFiles([]);
                  setError('');
                }}>
                  Cancel
                </button>
                <button 
                  type="button" 
                  onClick={handleUploadAttachments}
                  disabled={loading || selectedFiles.length === 0}
                >
                  {loading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tracking Timeline */}
        <div className="tracking-timeline">
          <h3>Tracking Timeline</h3>
          {tracking.steps.length === 0 ? (
            <div className="empty-timeline">
              <p>No steps recorded yet.</p>
            </div>
          ) : (
            <div className="timeline">
              {[...tracking.steps].reverse().map((step, index) => (
                <div key={index} className="timeline-item">
                  <div className="timeline-marker">
                    <span className="step-icon">{getStepIcon(step.type)}</span>
                  </div>
                  <div className="timeline-content">
                    <div className="timeline-header">
                      <h4>{step.title}</h4>
                      <span className="timeline-date">{formatDate(step.timestamp)}</span>
                    </div>
                    <p className="timeline-description">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Comments Section */}
        {tracking.comments && tracking.comments.length > 0 && (
          <div className="comments-section">
            <h3>Comments & Notes</h3>
            <div className="comments-list">
              {tracking.comments.map((comment, index) => (
                <div key={index} className="comment-item">
                  <div className="comment-header">
                    <span className="comment-type">
                      {comment.type === 'receiving_status_update' ? 'Status Update' : 'Result Update'}
                    </span>
                    <span className="comment-date">{formatDate(comment.timestamp)}</span>
                  </div>
                  <p className="comment-content">{comment.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Final Status */}
        {tracking.resultStatus && (
          <div className="final-status">
            <div className="final-status-card">
              <h3>Final Result</h3>
              <div className="final-status-content">
                <div className="result-status">
                  <span 
                    className="result-badge"
                    style={{ backgroundColor: getStatusColor(tracking.resultStatus) }}
                  >
                    {tracking.resultStatus}
                  </span>
                </div>
                <p className="result-message">
                  {tracking.resultStatus === 'Done' && 'Document processing completed successfully.'}
                  {tracking.resultStatus === 'Returned' && 'Document has been returned to the user.'}
                  {tracking.resultStatus === 'Returned with Comments' && 'Document has been returned with additional comments.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminTrackingDetail;
