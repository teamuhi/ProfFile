import React, { useState, useEffect } from 'react';
import documentAPI from '../services/documentAPI';
import '../css/DocumentSubmissionModal.css';

function DocumentSubmissionModal({ isOpen, onClose, onSubmit }) {
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showUserSelection, setShowUserSelection] = useState(false);
  const [documentName, setDocumentName] = useState('');
  const [actionOptions, setActionOptions] = useState({
    tagUsers: false,
    startTracking: false,
    startJourney: false
  });

  // Fetch available users when modal opens and user selection is shown
  useEffect(() => {
    const fetchAvailableUsers = async () => {
      try {
        setLoadingUsers(true);
        
        // Use documentAPI to search users with proper authentication
        const users = await documentAPI.searchUsers(searchQuery);
        setAvailableUsers(users);
        
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        setLoadingUsers(false);
      }
    };

    if (isOpen && showUserSelection) {
      fetchAvailableUsers();
    }
  }, [isOpen, showUserSelection, searchQuery]);

  const fetchUsersWithQuery = async () => {
    try {
      setLoadingUsers(true);
      
      // Use documentAPI to search users with proper authentication
      const users = await documentAPI.searchUsers(searchQuery);
      setAvailableUsers(users);
      
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleUserToggle = (userId) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleSearchSubmit = () => {
    fetchUsersWithQuery();
  };

  const handleActionToggle = (action) => {
    setActionOptions(prev => ({
      ...prev,
      [action]: !prev[action]
    }));

    // Show user selection panel when tagUsers is selected
    if (action === 'tagUsers' && !actionOptions.tagUsers) {
      setShowUserSelection(true);
    } else if (action === 'tagUsers' && actionOptions.tagUsers) {
      setShowUserSelection(false);
      setSelectedUsers([]);
    }
  };

  const handleSubmitDocument = () => {
    // Call the onSubmit callback with submission options
    onSubmit({
      documentName: documentName.trim() || null,
      taggedUsers: actionOptions.tagUsers ? selectedUsers : [],
      startTracking: actionOptions.startTracking,
      startJourney: actionOptions.startJourney
    });
  };

  const handleCancel = () => {
    // Reset all states
    setSelectedUsers([]);
    setSearchQuery('');
    setDocumentName('');
    setShowUserSelection(false);
    setActionOptions({
      tagUsers: false,
      startTracking: false,
      startJourney: false
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleCancel}>
      <div className="submit-doc-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Submit Document</h2>
          <button className="modal-close-btn" onClick={handleCancel}>×</button>
        </div>

        <div className="modal-body save-document">

          {/* Document Name Input */}
          <div className="document-name-section">
            <p className="modal-description">
              Your document will be saved. You can optionally tag users, start tracking, or begin a journey.
            </p>
            <label htmlFor="documentName" className="document-name-label">
              Document Name (Optional):
            </label>
            <input
              type="text"
              id="documentName"
              className="document-name-input"
              placeholder="Enter a custom name for this document"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              maxLength={100}
            />
            <small className="input-hint">Leave empty to use default name</small>
          </div>

          <div className="action-options">
            <label className="action-option">
              <input
                type="checkbox"
                checked={actionOptions.tagUsers}
                onChange={() => handleActionToggle('tagUsers')}
              />
              <span className="action-label">
                <strong>Tag Users</strong>
                <small>Share this document with specific users</small>
              </span>
            </label>

            <label className="action-option">
              <input
                type="checkbox"
                checked={actionOptions.startTracking}
                onChange={() => handleActionToggle('startTracking')}
              />
              <span className="action-label">
                <strong>Start Tracking</strong>
                <small>Enable tracking for this document</small>
              </span>
            </label>

            <label className="action-option">
              <input
                type="checkbox"
                checked={actionOptions.startJourney}
                onChange={() => handleActionToggle('startJourney')}
              />
              <span className="action-label">
                <strong>Start Journey</strong>
                <small>Begin a journey for this document</small>
              </span>
            </label>
          </div>

          {showUserSelection && (
            <div className="user-selection-panel">
              <h3>Select Users to Tag</h3>
              
              <div className="user-search">
                <input
                  type="text"
                  placeholder="Search users by name or email..."
                  value={searchQuery}
                  onChange={handleSearchChange}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearchSubmit()}
                  className="user-search-input"
                />
                <button onClick={handleSearchSubmit} className="search-btn">
                  Search
                </button>
              </div>

              {selectedUsers.length > 0 && (
                <div className="selected-users-summary">
                  <strong>{selectedUsers.length}</strong> user(s) selected
                </div>
              )}

              <div className="available-users-list">
                {loadingUsers ? (
                  <div className="loading-message">Loading users...</div>
                ) : availableUsers.length === 0 ? (
                  <div className="no-users-message">
                    No users found. Try a different search term.
                  </div>
                ) : (
                  availableUsers.map(user => (
                    <label key={user.uid} className="user-item">
                      <input
                        type="checkbox"
                        checked={selectedUsers.includes(user.uid)}
                        onChange={() => handleUserToggle(user.uid)}
                      />
                      <div className="user-info">
                        {user.photoURL && (
                          <img 
                            src={user.photoURL} 
                            alt={user.displayName}
                            className="user-avatar"
                          />
                        )}
                        <div className="user-details">
                          <div className="user-name">{user.displayName}</div>
                          {user.email && (
                            <div className="user-email">{user.email}</div>
                          )}
                        </div>
                      </div>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button 
            className="btn-submit" 
            onClick={handleSubmitDocument}
            disabled={actionOptions.tagUsers && selectedUsers.length === 0}
          >
            Submit Document
          </button>
          <button className="btn-cancel" onClick={handleCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default DocumentSubmissionModal;
