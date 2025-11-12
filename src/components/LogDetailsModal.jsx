import { motion, AnimatePresence } from 'framer-motion';
import '../css/LogDetailsModal.css';

const LogDetailsModal = ({ log, isOpen, onClose }) => {
  if (!isOpen || !log) return null;

  const formatJSON = (obj) => {
    try {
      return JSON.stringify(obj, null, 2);
    } catch (e) {
      return String(obj);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="log-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="log-modal-content"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="log-modal-header">
              <h2>Log Details</h2>
              <button className="log-modal-close" onClick={onClose}>
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>

            <div className="log-modal-body">
              {/* Basic Information */}
              <div className="log-section">
                <h3>Basic Information</h3>
                <div className="log-details-grid">
                  <div className="log-detail-item">
                    <span className="log-detail-label">Timestamp:</span>
                    <span className="log-detail-value">
                      {new Date(log.timestamp).toLocaleString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        timeZoneName: 'short'
                      })}
                    </span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Level:</span>
                    <span className={`log-badge log-badge-${log.level}`}>
                      {log.level?.toUpperCase()}
                    </span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Operation:</span>
                    <span className="log-detail-value">{log.operation || log.message || 'N/A'}</span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Method:</span>
                    <span className={`method-badge method-${log.method?.toLowerCase()}`}>
                      {log.method || 'N/A'}
                    </span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Endpoint:</span>
                    <span className="log-detail-value log-endpoint-value">{log.endpoint || 'N/A'}</span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Status Code:</span>
                    <span className={`status-badge status-${Math.floor(log.statusCode / 100)}xx`}>
                      {log.statusCode || 'N/A'}
                    </span>
                  </div>
                  <div className="log-detail-item">
                    <span className="log-detail-label">Response Time:</span>
                    <span className="log-detail-value">{log.responseTime || 'N/A'}</span>
                  </div>
                  {log.id && (
                    <div className="log-detail-item full-width">
                      <span className="log-detail-label">Log ID:</span>
                      <span className="log-detail-value log-id-value">{log.id}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* User Information */}
              {log.user && (
                <div className="log-section">
                  <h3>User Information</h3>
                  <div className="log-details-grid">
                    {log.user.uid && (
                      <div className="log-detail-item">
                        <span className="log-detail-label">User ID:</span>
                        <span className="log-detail-value">{log.user.uid}</span>
                      </div>
                    )}
                    {(log.user.firstName || log.user.lastName || log.user.name) && (
                      <div className="log-detail-item">
                        <span className="log-detail-label">Name:</span>
                        <span className="log-detail-value">
                          {log.user.firstName && log.user.lastName 
                            ? `${log.user.firstName} ${log.user.middleName ? log.user.middleName + ' ' : ''}${log.user.lastName}`
                            : log.user.name || 'N/A'
                          }
                        </span>
                      </div>
                    )}
                    {log.user.email && (
                      <div className="log-detail-item">
                        <span className="log-detail-label">Email:</span>
                        <span className="log-detail-value">{log.user.email}</span>
                      </div>
                    )}
                    {log.user.role && (
                      <div className="log-detail-item">
                        <span className="log-detail-label">Role:</span>
                        <span className={`role-badge ${log.user.role}`}>{log.user.role}</span>
                      </div>
                    )}
                    {log.user.department && (
                      <div className="log-detail-item">
                        <span className="log-detail-label">Department:</span>
                        <span className="log-detail-value">{log.user.department}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Request Details */}
              {(log.requestBody || log.requestQuery || log.requestParams) && (
                <div className="log-section">
                  <h3>Request Details</h3>
                  {log.requestBody && Object.keys(log.requestBody).length > 0 && (
                    <div className="log-code-block">
                      <h4>Request Body:</h4>
                      <pre>{formatJSON(log.requestBody)}</pre>
                    </div>
                  )}
                  {log.requestQuery && Object.keys(log.requestQuery).length > 0 && (
                    <div className="log-code-block">
                      <h4>Query Parameters:</h4>
                      <pre>{formatJSON(log.requestQuery)}</pre>
                    </div>
                  )}
                  {log.requestParams && Object.keys(log.requestParams).length > 0 && (
                    <div className="log-code-block">
                      <h4>Route Parameters:</h4>
                      <pre>{formatJSON(log.requestParams)}</pre>
                    </div>
                  )}
                </div>
              )}

              {/* Request Headers */}
              {log.headers && Object.keys(log.headers).length > 0 && (
                <div className="log-section">
                  <h3>Request Headers</h3>
                  <div className="log-code-block">
                    <pre>{formatJSON(log.headers)}</pre>
                  </div>
                </div>
              )}

              {/* Response Details */}
              {log.responseBody && (
                <div className="log-section">
                  <h3>Response Body</h3>
                  <div className="log-code-block">
                    <pre>{formatJSON(log.responseBody)}</pre>
                  </div>
                </div>
              )}

              {/* Error Details */}
              {(log.error || log.errorMessage || log.errorStack) && (
                <div className="log-section log-section-error">
                  <h3>🔴 Error Details</h3>
                  {(log.error?.message || log.errorMessage) && (
                    <div className="log-detail-item full-width">
                      <span className="log-detail-label">Error Message:</span>
                      <span className="log-detail-value error-text">{log.error?.message || log.errorMessage}</span>
                    </div>
                  )}
                  {log.error?.name && (
                    <div className="log-detail-item full-width">
                      <span className="log-detail-label">Error Type:</span>
                      <span className="log-detail-value error-text">{log.error.name}</span>
                    </div>
                  )}
                  {log.error?.code && (
                    <div className="log-detail-item full-width">
                      <span className="log-detail-label">Error Code:</span>
                      <span className="log-detail-value error-text">{log.error.code}</span>
                    </div>
                  )}
                  {(log.error?.stack || log.errorStack) && (
                    <div className="log-code-block">
                      <h4>Stack Trace:</h4>
                      <pre className="error-text">{log.error?.stack || log.errorStack}</pre>
                    </div>
                  )}
                  {log.error && typeof log.error === 'object' && !log.error.message && !log.error.stack && (
                    <div className="log-code-block">
                      <h4>Error Object:</h4>
                      <pre className="error-text">{formatJSON(log.error)}</pre>
                    </div>
                  )}
                </div>
              )}

              {/* Additional Metadata */}
              {log.metadata && Object.keys(log.metadata).length > 0 && (
                <div className="log-section">
                  <h3>Additional Metadata</h3>
                  <div className="log-code-block">
                    <pre>{formatJSON(log.metadata)}</pre>
                  </div>
                </div>
              )}
            </div>

            <div className="log-modal-footer">
              <button className="btn-close-modal" onClick={onClose}>
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default LogDetailsModal;
