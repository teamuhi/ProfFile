import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import documentAPI from '../services/documentAPI'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/DocumentEditModal.css';
import { useTheme } from '../contexts/ThemeContext';

function DocumentEditModal({ isOpen, onClose, document, onSave }) {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [formData, setFormData] = useState({});
  const [originalData, setOriginalData] = useState({});
  const [documentName, setDocumentName] = useState('');
  const [documentStatus, setDocumentStatus] = useState('draft');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finalizingStatus, setFinalizingStatus] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Tagging states
  const [taggedUsers, setTaggedUsers] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [tagChanges, setTagChanges] = useState({ added: [], removed: [] });

  // Load document data when modal opens
  useEffect(() => {
    const loadDocumentData = () => {
      try {
        setLoading(true);
        
        console.log('📄 Loading document in edit modal:', document);
        console.log('📦 Document data:', document.data);
        console.log('📋 Form data:', document.data?.formData);
        console.log('🔍 Document structure check:', {
          hasData: !!document.data,
          dataKeys: document.data ? Object.keys(document.data) : [],
          hasFormData: !!document.data?.formData,
          formDataKeys: document.data?.formData ? Object.keys(document.data.formData) : []
        });
        
        // Extract form data from the document
        // Try multiple possible locations for the form data
        let data = {};
        if (document.data?.formData) {
          // Standard template document structure
          data = document.data.formData;
        } else if (document.data && typeof document.data === 'object') {
          // If data exists but no formData property, use data directly
          // (might be for non-template documents)
          data = document.data;
        }
        
        setFormData({ ...data });
        setOriginalData({ ...data });
        
        // Load document name from data.title field (the new approach)
        setDocumentName(document.data?.title || '');
        
        // Load document status
        setDocumentStatus(document.status || 'draft');
        
        console.log('✅ Form data loaded:', data);
        console.log('📝 Number of fields:', Object.keys(data).length);
        console.log('📊 Document status:', document.status || 'draft');
        
        setError('');
      } catch (err) {
        console.error('Error loading document data:', err);
        setError('Failed to load document data');
      } finally {
        setLoading(false);
      }
    };

    const loadTaggedUsers = async () => {
      try {
        // Get currently tagged users
        const currentTags = document.taggedUsers || [];
        setTaggedUsers(currentTags);
        
        // Fetch user details for tagged users
        if (currentTags.length > 0) {
          // Use documentAPI to search users with proper authentication
          const allUsers = await documentAPI.searchUsers('');
          
          // Filter to only show currently tagged users
          const taggedUserDetails = allUsers.filter(u => currentTags.includes(u.uid));
          setAvailableUsers(taggedUserDetails);
        }
      } catch (err) {
        console.error('Error loading tagged users:', err);
      }
    };

    if (isOpen && document) {
      loadDocumentData();
      loadTaggedUsers();
    }
  }, [isOpen, document, user]);

  const fetchAvailableUsers = async () => {
    try {
      setLoadingUsers(true);
      
      // Use documentAPI to search users with proper authentication
      const users = await documentAPI.searchUsers(searchQuery);
      setAvailableUsers(users);
      
    } catch (error) {
      console.error('Error fetching users:', error);
      setError('Failed to search users. Please try again.');
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleInputChange = (fieldName, value) => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };

  const handleAddTag = (userId) => {
    if (!taggedUsers.includes(userId)) {
      setTaggedUsers(prev => [...prev, userId]);
      
      // Track changes
      setTagChanges(prev => ({
        added: prev.removed.includes(userId) 
          ? prev.added 
          : [...prev.added, userId],
        removed: prev.removed.filter(id => id !== userId)
      }));
    }
  };

  const handleRemoveTag = (userId) => {
    setTaggedUsers(prev => prev.filter(id => id !== userId));
    
    // Track changes
    const wasOriginallyTagged = (document.taggedUsers || []).includes(userId);
    setTagChanges(prev => ({
      added: prev.added.filter(id => id !== userId),
      removed: wasOriginallyTagged && !prev.removed.includes(userId)
        ? [...prev.removed, userId]
        : prev.removed
    }));
  };

  const handleSearchUsers = () => {
    setShowUserSearch(!showUserSearch);
    if (!showUserSearch) {
      fetchAvailableUsers();
    }
  };

  const handleCloseUserSearch = () => {
    setShowUserSearch(false);
    setSearchQuery('');
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      // Check if form data changed
      const dataChanged = JSON.stringify(formData) !== JSON.stringify(originalData);
      const nameChanged = documentName !== (document.data?.title || '');
      
      // Update document data if changed
      if (dataChanged || nameChanged) {
        // Preserve all existing data fields and only update formData and title
        // This ensures templateName, templateId, etc. are not lost
        const updatedData = {
          ...document.data, // Preserve all existing fields
          formData: formData // Update only the form data
        };

        // Update title inside data if name changed
        if (nameChanged) {
          updatedData.title = documentName.trim() || null;
        }

        console.log('💾 Saving document with updated data:', {
          documentId: document.id,
          existingData: document.data,
          updatedData: updatedData,
          newTitle: documentName
        });

        await documentAPI.updateDocument(document.id, updatedData);
        console.log('✅ Document data updated successfully');
      }

      // Handle tag changes
      if (tagChanges.added.length > 0) {
        await documentAPI.tagUsers(document.id, tagChanges.added);
        console.log('✅ Users tagged:', tagChanges.added);
      }

      if (tagChanges.removed.length > 0) {
        await documentAPI.removeTaggedUsers(document.id, tagChanges.removed);
        console.log('✅ Users untagged:', tagChanges.removed);
      }

      setSuccess('Document updated successfully!');
      
      // Call onSave callback to refresh parent component
      setTimeout(() => {
        onSave();
        handleClose();
      }, 1500);

    } catch (err) {
      console.error('Error saving document:', err);
      setError('Failed to save changes: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setFormData({});
    setOriginalData({});
    setDocumentName('');
    setDocumentStatus('draft');
    setTaggedUsers([]);
    setAvailableUsers([]);
    setSearchQuery('');
    setShowUserSearch(false);
    setTagChanges({ added: [], removed: [] });
    setError('');
    setSuccess('');
    onClose();
  };

  const handleMarkAsFinal = async () => {
    try {
      setFinalizingStatus(true);
      setError('');

      console.log('🔄 Marking document as finalized...');
      
      // Update document status to finalized
      const token = await user.getIdToken();
      const response = await fetch(`${getApiBaseUrl()}/api/documents/${document.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: 'finalized'
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to finalize document');
      }

      console.log('✅ Document marked as finalized');
      setDocumentStatus('finalized');
      setSuccess('Document marked as final!');
      
      // Refresh parent component after a short delay
      setTimeout(() => {
        onSave();
      }, 1500);

    } catch (err) {
      console.error('Error marking document as final:', err);
      setError('Failed to mark as final: ' + err.message);
    } finally {
      setFinalizingStatus(false);
    }
  };

  const renderField = (fieldName, fieldValue, fieldConfig) => {
    const dataType = fieldConfig?.dataType || 'text';
    const options = fieldConfig?.options || [];
    const isFinalized = documentStatus === 'finalized';

    switch (dataType) {
      case 'textarea':
        return (
          <textarea
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-[2px] border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all duration-200 bg-white ${isDarkMode ? "bg-[#444444] border-[rgba(255,255,255,0.1)] text-white" : ""}`}
            rows={4}
            disabled={isFinalized}
            readOnly={isFinalized}
          />
        );
      
      case 'number':
        return (
          <input
            type="number"
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-[2px] border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all duration-200 bg-white ${isDarkMode ? "bg-[#444444] border-[rgba(255,255,255,0.1)] text-white" : ""}`}
            disabled={isFinalized}
            readOnly={isFinalized}
          />
        );
      
      case 'email':
        return (
          <input
            type="email"
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-[2px] border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all duration-200 bg-white ${isDarkMode ? 'bg-[#444444] border-[rgba(255,255,255,0.1)] text-white placeholder:text-gray-400' : ''}`}
            disabled={isFinalized}
            readOnly={isFinalized}
          />
        );
      
      case 'date':
        return (
          <input
            type="date"
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-[2px] border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all duration-200 bg-white ${isDarkMode ? 'bg-[#444444] border-[rgba(255,255,255,0.1)] text-white focus:border-[#ff6b6b]' : ''}`}
            style={isDarkMode ? { colorScheme: 'dark' } : undefined}
            disabled={isFinalized}
            readOnly={isFinalized}
          />
        );
      
      case 'dropdown':
        return (
          <select
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-[2px] border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all duration-200 bg-white ${isDarkMode ? "bg-[#444444] border-[rgba(255,255,255,0.1)] text-white" : ""}`}
            disabled={isFinalized}
          >
            <option value="">Select an option</option>
            {options.map((option, index) => (
              <option key={index} value={option}>
                {option}
              </option>
            ))}
          </select>
        );
      
      default:
        return (
          <input
            type="text"
            value={fieldValue || ''}
            onChange={(e) => handleInputChange(fieldName, e.target.value)}
            className={`p-[1em] border-2 border-[rgba(0,0,0,0.3)] rounded-[6px] font-inherit transition-all ${isDarkMode ? "bg-[#444444] border-[rgba(255,255,255,0.1)] text-white" : ""}`}
            disabled={isFinalized}
            readOnly={isFinalized}
          />
        );
    }
  };

  if (!isOpen) return null;

  const isOwner = !document?.isTagged;
  const placeholders = document?.templateSnapshot?.placeholders || document?.data?.templatePlaceholders || {};

  return (
    <div className="fixed inset-0 bg-[rgba(0,0,0,0.7)] flex justify-center items-center z-[10000] animate-[fadeIn_0.2s_ease-in-out]" onClick={handleClose}>
      <div className={`flex flex-col justify-between rounded-[12px] w-[75%] h-[85vh] min-w-[50%] max-h-[90vh] shadow-[0_10px_40px_rgba(0,0,0,0.3)] animate-[slideUp_0.3s_ease-out] transition-all duration-300 ease ${isDarkMode ? "bg-[#2a2a2a]" : "bg-white"}`} onClick={(e) => e.stopPropagation()}>
        <div className={`flex justify-between items-center px-[28px] py-[24px] border-b-2 text-white ${isDarkMode ? "bg-[#1a1a1a] border-[#444444]" : "bg-[#991111] border-[#5c5c5c]"}`}>
          <h2 className='m-[0] text-[26px] font-[500]'>Edit Document</h2>
          <button className="bg-[rgba(255,255,255,0.2)] border-none text-[32px] leading-[1] text-white cursor-pointer p-0 w-[36px] h-[36px] flex items-center justify-center rounded-[6px] transition-colors duration-200 hover:bg-[rgba(255,255,255,0.1)]" onClick={handleClose}>×</button>
        </div>

        {error && (
          <div className="edit-error-banner">
            <span className="error-icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="edit-success-banner">
            <span className="success-icon">✅</span>
            <span>{success}</span>
          </div>
        )}

        <div className="grid gap-[1em] [grid-template-areas:'rename_edit''tags_edit'] [grid-template-columns:1fr_1fr] px-[1em] max-h-[50vh] overflow-y-auto">
          {/* Document Name Section */}
          <div className={`p-[28px] overflow-y-auto flex flex-col rounded-[8px] border-2 ${isDarkMode ? "bg-[#1a1a1a] border-[#444444]" : "bg-[#f9fafb] border-[#929292]"}`}>
            <h3 className={`m-[0_0_20px_0] pb-[8px] text-[18px] font-semibold flex items-center gap-[8px] border-b-2 ${isDarkMode ? "text-white border-[#555555]" : "text-[#333] border-[#e5e7eb]"}`}>📄 Document Name</h3>
            <div className="flex flex-col gap-[8px]">
              <label className={`text-[14px] font-[500] ${isDarkMode ? "text-gray-50" : "text-[#374151]"}`}>
                Custom Document Name (Optional)
              </label>
              <input
                type="text"
                className={`p-[1em] border-2 rounded-[8px] outline-none transition-all duration-200 ${isDarkMode ? "bg-[#333333] border-[#555555] text-white hover:border-[#777777] focus:border-[#ff6b6b]" : "bg-white border-[rgba(0,0,0,0.3)] hover:border-[rgba(0,0,0,0.5)] focus:border-[#c70101]"}`}
                placeholder="Enter a custom name for this document"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                maxLength={100}
                disabled={documentStatus === 'finalized'}
                readOnly={documentStatus === 'finalized'}
              />
              <small className={`text-[12px] italic ml-[0.5em] ${isDarkMode ? "text-gray-400" : "text-[#6b7280]"}`}>
                {documentStatus === 'finalized' 
                  ? '🔒 Document is finalized and cannot be edited' 
                  : 'Leave empty to use default name based on template/type'}
              </small>
            </div>
          </div>

          {/* Left Side: Edit Document Data */}
          <div className={`p-[28px] overflow-y-auto flex flex-col rounded-[8px] border-2 [grid-area:edit] ${isDarkMode ? "bg-[#1a1a1a] border-[#444444]" : "bg-[#f9fafb] border-[#929292]"}`}>
          <h3 className={`m-[0_0_20px_0] pb-[8px] text-[18px] font-semibold flex items-center gap-[8px] border-b-2 ${isDarkMode ? "text-white border-[#555555]" : "text-[#333] border-[#e5e7eb]"}`}>📄 Document Data</h3>
            
            {loading ? (
              <div className="loading-message">Loading document data...</div>
            ) : (
              <div className="flex flex-col gap-[20px]">
                {Object.keys(formData).length === 0 ? (
                  <div className="no-data-message">No editable fields found</div>
                ) : (
                  Object.keys(formData).map((fieldName, index) => {
                    const fieldConfig = placeholders[fieldName];
                    const fieldValue = formData[fieldName];
                    const displayName = fieldConfig?.label || fieldName.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();

                    return (
                      <div key={index} className="flex flex-col gap-[8px]">
                        <label className={`text-[14px] font-[500] text-[#374151] ${isDarkMode ? "text-white" : ""}`}>
                          {displayName}
                          {fieldConfig?.isRequired && <span className="required">*</span>}
                        </label>
                        {renderField(fieldName, fieldValue, fieldConfig)}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Right Side: Document Tagging */}
          <div className={`[grid-area:tags] p-[28px] overflow-y-auto flex flex-col rounded-[8px] border-[2px] ${isDarkMode ? "bg-[#1a1a1a] border-[#444444]" : "bg-white border-[#929292]"}`}>
            <h3 className={`m-[0_0_20px_0] pb-[8px] text-[18px] font-semibold flex items-center gap-[8px] border-b-2 ${isDarkMode ? "text-white border-[#555555]" : "text-[#333] border-[#e5e7eb]"}`}>📄 Document Tagging</h3>
            
            {!isOwner ? (
              <div className="info-message">
                <p>You are tagged in this document. Only the owner can manage tags.</p>
              </div>
            ) : (
              <>
                <div className="mb-[24px]">
                  <h4 className={`m-[0_0_12px_0] text-[16px] font-semibold text-[#374151] ${isDarkMode ? "text-white" : ""}`}>Currently Tagged Users</h4>
                  {taggedUsers.length === 0 ? (
                    <div className={`p-[24px] text-center text-[14px] rounded-[8px] ${isDarkMode ? 'bg-[#2f2f2f] text-gray-300 border border-[#444]' : 'bg-[#f3f4f6] text-[#6b7280]'}`}>No users tagged yet</div>
                  ) : (
                    <div className="flex flex-col gap-[12px]">
                      {availableUsers
                        .filter(u => taggedUsers.includes(u.uid))
                        .map(user => (
                          <div key={user.uid} className={`flex items-center justify-between p-[12px] rounded-[8px] transition-all duration-200 hover:[border:1px_solid_rgba(0,0,0,0.4)] hover:[background:rgba(0,0,0,0.03)] border ${isDarkMode ? 'bg-[#2d2d2d] border-[#484848] hover:[background:rgba(255,255,255,0.05)] hover:[border:1px_solid_rgba(255,255,255,0.3)]' : 'bg-[#f9fafb] border-[#e5e7eb]'} `}>
                            <div className="flex items-center gap-[12px] flex-1"> 
                              {user.photoURL && (
                                <img 
                                  src={user.photoURL} 
                                  alt={user.displayName}
                                  className={`w-[40px] h-[40px] rounded-full object-cover border-2 max-w-full block align-middle ${isDarkMode ? 'border-[#5a5a5a]' : 'border-[#e5e7eb]'}`}
                                />
                              )}
                              <div className="flex flex-col">
                                <div className={`text-[14px] font-[500] text-[#1f2937] ${isDarkMode ? "text-white" : ""}`}>{user.displayName}</div>
                                {user.email && (
                                  <div className={`text-[12px] text-[#6b7280] mt-[2px] ${isDarkMode ? "text-[#cccccc]" : ""}`}>{user.email}</div>
                                )}
                              </div>
                            </div>
                            <button
                              className={`border-none w-[28px] h-[28px] rounded-full text-[20px] leading-[1] cursor-pointer transition-all duration-200 flex items-center justify-center ${isDarkMode ? 'bg-[#3b1818] text-[#ff8a8a] hover:bg-[#511f1f] hover:[border:1px_solid_rgba(255,255,255,0.2)]' : 'bg-[#fecaca] text-[#991b1b] hover:bg-[#fecaca58] hover:[border:1px_solid_rgba(0,0,0,0.4)]'}`}
                              onClick={() => handleRemoveTag(user.uid)}
                              title="Remove tag"
                              disabled={documentStatus === 'finalized'}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div className="relative flex flex-col gap-[16px]">
                  <button
                    className="px-[20px] py-[12px] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[14px] font-medium cursor-pointer transition-transform duration-200 flex items-center justify-center gap-[8px] self-start"
                    onClick={handleSearchUsers}
                    disabled={documentStatus === 'finalized'}
                  >
                    ➕ Add Users
                  </button>

                  {showUserSearch && (
                    <div className={`absolute top-[calc(100%+8px)] left-0 right-0 p-[1em] rounded-[8px] flex flex-col gap-[16px] z-[1000] shadow-[0_10px_25px_rgba(0,0,0,0.15),0_4px_6px_rgba(0,0,0,0.1)] animate-[dropdownSlideIn_0.2s_ease-out] ${isDarkMode ? 'bg-[#2a2a2a] [border:1px_solid_rgba(255,255,255,0.15)]' : 'bg-white border border-[#e5e7eb]'}`}>
                      <div className={`flex justify-between items-center pb-[12px] mb-[8px] border-b ${isDarkMode ? 'border-[#3f3f3f]' : 'border-[#e5e7eb]'}`}>
                        <h4 className={`m-[0] text-[16px] font-[600] ${isDarkMode ? "text-white" : "text-[#111827]"}`}>Add Users to Document</h4>
                        <button 
                          className={`bg-none border-none text-[28px] leading-[1] cursor-pointer p-0 w-[32px] h-[32px] flex items-center justify-center rounded-[6px] transition-colors duration-200 ${isDarkMode ? 'text-gray-300 hover:text-gray-100 hover:bg-[#3a3a3a]' : 'text-[#6b7280] hover:text-[black] hover:bg-[rgba(0,0,0,0.08)]'}`}
                          onClick={handleCloseUserSearch}
                          title="Close"
                        >
                          ×
                        </button>
                      </div>
                      <div className="flex gap-[8px]">
                        <input
                          type="text"
                          placeholder="Search users by name or email..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && fetchAvailableUsers()}
                          className={`flex-1 px-[14px] py-[15px] border-2 rounded-[6px] text-[14px] transition-colors duration-200 outline-none hover:border-[#a72020] focus:border-[#a72020] ${isDarkMode ? 'bg-[#353535] [border:2px_solid_rgba(255,255,255,0.2)] text-white placeholder-[#a1a1a1]' : 'bg-white border-[rgba(0,0,0,0.1)] text-inherit'}`}
                        />
                        <button onClick={fetchAvailableUsers} className={`px-[20px] py-[10px] rounded-[6px] text-[14px] font-medium cursor-pointer transition-colors duration-200 ${isDarkMode ? 'bg-[#a72020] text-white hover:bg-[#c62828]' : 'bg-[#c62828] text-white hover:bg-[#a72020]'}`}>
                          Search
                        </button>
                      </div>

                      <div className="max-h-[300px] overflow-y-auto flex flex-col gap-[8px] ![&::-webkit-scrollbar]:hidden ![-ms-overflow-style:none] ![scrollbar-width:none]">
                        {loadingUsers ? (
                          <div className="loading-message">Loading users...</div>
                        ) : availableUsers.length === 0 ? (
                          <div className={`no-users-message ${isDarkMode ? 'text-gray-300' : ''}`}>
                            No users found. Try a different search term.
                          </div>
                        ) : (
                          availableUsers
                            .filter(u => !taggedUsers.includes(u.uid))
                            .map(user => (
                              <div key={user.uid} className={`flex items-center justify-between p-[12px] rounded-[6px] transition-all duration-200 border ${isDarkMode ? '!bg-[#363636] [border:1px_solid_rgba(255,255,255,0.15)] hover:[border-color:rgba(255,255,255,0.25)] hover:bg-[#404040]' : 'bg-white border-[#e5e7eb] hover:border-[rgba(0,0,0,0.4)] hover:bg-[rgba(0,0,0,0.06)]'}`}>
                                <div className="flex items-center gap-[12px] flex-1">
                                  {user.photoURL && (
                                    <img 
                                      src={user.photoURL} 
                                      alt={user.displayName}
                                      className={`flex items-center justify-center w-[40px] h-[40px] rounded-full object-cover border-2 max-w-full ${isDarkMode ? 'border-[#5a5a5a]' : 'border-[#e5e7eb]'}`}
                                    />
                                  )}
                                  <div className="flex flex-col">
                                    <div className={`flex flex-col gap-[2px] text-[14px] font-medium ${isDarkMode ? "text-white" : "text-[#1f2937]"}`}>{user.displayName}</div>
                                    {user.email && (
                                      <div className={`text-[#4a5568] text-[0.85rem] mt-[2px] ${isDarkMode ? "text-[#cccccc]" : ""}`}>{user.email}</div>
                                    )}
                                  </div>
                                </div>
                                <button
                                  className={`px-[16px] py-[8px] rounded-[6px] text-[13px] font-medium cursor-pointer transition-all duration-200 ${isDarkMode ? 'bg-[#a72020] text-white hover:bg-[#c62828]' : 'bg-[#f34646] text-white hover:bg-[#c33737]'}`}
                                  onClick={() => handleAddTag(user.uid)}
                                  disabled={documentStatus === 'finalized'}
                                >
                                  Add
                                </button>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className={`w-full flex justify-end gap-[12px] px-[28px] py-[20px] border-t-2 cursor-pointer ${isDarkMode ? "bg-[#1a1a1a] border-[#444444]" : "bg-[#f9fafb] border-[#e2e2e2]"}`}>
          {documentStatus === 'draft' && (
            <button 
              className="bg-[linear-gradient(135deg,#c62828_0%,#d32f2f_100%)] text-white px-[28px] py-[12px] rounded-[8px] text-[14px] font-medium border-none cursor-pointer transition-all duration-200 hover:bg-[linear-gradient(135deg,#d32f2f_0%,#ef5350_100%)]" 
              onClick={handleMarkAsFinal}
              disabled={finalizingStatus}
              title="Mark this document as final before starting tracking or journey"
            >
              {finalizingStatus ? 'Finalizing...' : '✓ Mark as Final'}
            </button>
          )}
          {documentStatus === 'finalized' && (
            <span className="inline-flex items-center px-[16px] py-[8px] bg-[linear-gradient(135deg,#4CAF50_0%,#388E3C_100%)] text-white rounded-[8px] text-[14px] font-semibold mr-auto shadow-[0_2px_8px_rgba(76,175,80,0.2)]" title="This document is finalized">
              ✓ Finalized
            </span>
          )}
          <button 
            className="bg-[linear-gradient(135deg,#c62828_0%,#d32f2f_100%)] text-white px-[28px] py-[12px] rounded-[8px] text-[14px] font-medium border-none cursor-not-allowed opacity-60 shadow-none transform-none transition-all duration-200" 
            onClick={handleSave}
            disabled={saving || documentStatus === 'finalized' || (!isOwner && JSON.stringify(formData) === JSON.stringify(originalData))}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button className="bg-[linear-gradient(135deg,#c62828_0%,#d32f2f_100%)] text-white px-[28px] py-[12px] rounded-[8px] text-[14px] font-medium border-none cursor-pointer transition-all duration-200 hover:bg-[linear-gradient(135deg,#d32f2f_0%,#ef5350_100%)]" onClick={handleClose}>
            {documentStatus === 'finalized' ? 'Close' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DocumentEditModal;
