import { useState, useEffect, useCallback, useMemo } from 'react';
import '../App.css';
import '../css/SuperAdminTopBar.css';
import '../css/AdminPanelLightMode.css';
import '../css/AdminPanelDarkMode.css';
import { formatDate } from '../utils/dateUtils';
import SuperAdminTopNavBar from '../components/SuperAdminTopNavBar';
import SideBar from '../components/SideBar';
import UserDetailsModal from '../components/UserDetailsModal';
import AnnouncementEditor from '../components/AnnouncementEditor';
import AttachmentManager from '../components/AttachmentManager';
import apiService from '../services/apiService';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../hooks/useAuth'
import { getApiBaseUrl } from '../utils/apiConfig';;

function SAAdminPage() {
  const { user, setUserData } = useAuth();
  const [activeSection, setActiveSection] = useState('documentSettings');
  const [activeSubSection, setActiveSubSection] = useState('signatories');
  const { isDarkMode } = useTheme(); // Use global theme
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Tracking state
  const [trackedDocuments, setTrackedDocuments] = useState([]);
  const [completedDocuments, setCompletedDocuments] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [selectedTrackingDocument, setSelectedTrackingDocument] = useState(null);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingViewMode, setTrackingViewMode] = useState('active'); // 'active' or 'completed'
  
  // Tracking form state
  const [trackingForm, setTrackingForm] = useState({
    receivingStatus: '',
    receivingComment: '',
    stepTitle: '',
    stepDescription: '',
    resultStatus: '',
    resultComment: ''
  });
  const [activeTrackingAction, setActiveTrackingAction] = useState(null); // 'receiving', 'step', 'result'


  // Helper function to get tracking status color
  const getTrackingStatusColor = (status) => {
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

  // Fetch tracked documents
  const fetchTrackedDocuments = async () => {
    try {
      setTrackingLoading(true);
      setTrackingError('');
      
      const response = await apiService.getTrackedDocuments();
      console.log('🔍 SAAdminPage - Tracking response:', response);
      if (response.documents) {
        console.log('🔍 SAAdminPage - Raw documents from API:', response.documents);
        
        // Log each document's tracking data
        response.documents.forEach((doc, index) => {
          console.log(`🔍 Document ${index}:`, doc);
          console.log(`🔍 Document ${index} tracking:`, doc.tracking);
          if (doc.tracking) {
            console.log(`🔍 Document ${index} dateStarted:`, doc.tracking.dateStarted, 'Type:', typeof doc.tracking.dateStarted);
            console.log(`🔍 Document ${index} lastUpdated:`, doc.tracking.lastUpdated, 'Type:', typeof doc.tracking.lastUpdated);
            if (doc.tracking.steps) {
              doc.tracking.steps.forEach((step, stepIndex) => {
                console.log(`🔍 Document ${index} step ${stepIndex} timestamp:`, step.timestamp, 'Type:', typeof step.timestamp);
              });
            }
          }
        });
        
        // Separate active and completed documents
        const active = response.documents.filter(doc => doc.tracking.isActive);
        const completed = response.documents.filter(doc => !doc.tracking.isActive);
        setTrackedDocuments(active);
        setCompletedDocuments(completed);
      } else {
        setTrackingError('Failed to fetch tracked documents');
      }
    } catch (error) {
      console.error('Error fetching tracked documents:', error);
      setTrackingError('Failed to fetch tracked documents');
    } finally {
      setTrackingLoading(false);
    }
  };

  // Handle manage tracking
  const handleManageTracking = (document) => {
    setSelectedTrackingDocument(document);
    setShowTrackingModal(true);
  };

  // Close tracking modal
  const closeTrackingModal = () => {
    setShowTrackingModal(false);
    setSelectedTrackingDocument(null);
    setActiveTrackingAction(null);
    setTrackingForm({
      receivingStatus: '',
      receivingComment: '',
      stepTitle: '',
      stepDescription: '',
      resultStatus: '',
      resultComment: ''
    });
  };

  // Handle tracking update
  const handleTrackingUpdate = async () => {
    await fetchTrackedDocuments();
    if (selectedTrackingDocument) {
      // Update the selected document with fresh data
      const response = await apiService.getTrackedDocuments();
      if (response.documents) {
        const updatedDoc = response.documents.find(doc => doc.id === selectedTrackingDocument.id);
        if (updatedDoc) {
          setSelectedTrackingDocument(updatedDoc);
        }
      }
    }
  };

  // Handle tracking form submission
  const handleTrackingSubmit = async (actionType) => {
    try {
      if (actionType === 'receiving') {
        if (!trackingForm.receivingStatus) {
          alert('Please select a receiving status');
          return;
        }
        await apiService.updateReceivingStatus(
          selectedTrackingDocument.id, 
          trackingForm.receivingStatus, 
          trackingForm.receivingComment
        );
      } else if (actionType === 'step') {
        if (!trackingForm.stepTitle || !trackingForm.stepDescription) {
          alert('Please fill in both step title and description');
          return;
        }
        await apiService.addTrackingStep(
          selectedTrackingDocument.id, 
          trackingForm.stepTitle, 
          trackingForm.stepDescription
        );
      } else if (actionType === 'result') {
        if (!trackingForm.resultStatus) {
          alert('Please select a result status');
          return;
        }
        if (trackingForm.resultStatus === 'Returned with Comments' && !trackingForm.resultComment.trim()) {
          alert('Please add comments for "Returned with Comments" status');
          return;
        }
        await apiService.updateResultStatus(
          selectedTrackingDocument.id, 
          trackingForm.resultStatus, 
          trackingForm.resultComment
        );
      }
      
      await handleTrackingUpdate();
      setActiveTrackingAction(null);
      setTrackingForm({
        receivingStatus: '',
        receivingComment: '',
        stepTitle: '',
        stepDescription: '',
        resultStatus: '',
        resultComment: ''
      });
    } catch (error) {
      alert('Failed to update tracking: ' + error.message);
    }
  };

  // Helper function to format markdown-like text (same as HomePage)
  const formatMarkdownText = (text) => {
    if (!text) return '';
    
    return text
      // Headers: # H1, ## H2, ### H3, #### H4, ##### H5, ###### H6
      .replace(/^#{6}\s+(.*)$/gm, '<h6>$1</h6>')
      .replace(/^#{5}\s+(.*)$/gm, '<h5>$1</h5>')
      .replace(/^#{4}\s+(.*)$/gm, '<h4>$1</h4>')
      .replace(/^#{3}\s+(.*)$/gm, '<h3>$1</h3>')
      .replace(/^#{2}\s+(.*)$/gm, '<h2>$1</h2>')
      .replace(/^#{1}\s+(.*)$/gm, '<h1>$1</h1>')
      // Links: [text](url) or [text](url "title")
      .replace(/\[([^\]]+)\]\(([^)]+)(?:\s+"([^"]*)")?\)/g, '<a href="$2" title="$3">$1</a>')
      // Strikethrough: ~~text~~
      .replace(/~~(.*?)~~/g, '<del>$1</del>')
      // Bold + Italic: ***text*** (must come before bold and italic)
      .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
      // Bold: **text**
      .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
      // Underline: __text__ (must come before single underscore italic)
      .replace(/__([^_]+?)__/g, '<u>$1</u>')
      // Italic: *text* or _text_
      .replace(/\*([^*]+?)\*/g, '<em>$1</em>')
      .replace(/(?<!_)_([^_]+?)_(?!_)/g, '<em>$1</em>')
      // Line breaks
      .replace(/\n/g, '<br>');
  };
  
  // Document Settings state (combined)
  const [signatories, setSignatories] = useState({});
  const [generationDates, setGenerationDates] = useState({});
  const [restrictions, setRestrictions] = useState({});
  
  // Templates state
  const [templates, setTemplates] = useState([]);
  
  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', attachments: [] });
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  
  // Users state
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  
  // Tracking state
  const [trackingData, setTrackingData] = useState([]);

  const documentTypes = useMemo(() => ['PDS', 'IPCR', 'SALN', 'TRF', 'TO', 'MCF', 'LF', 'WAR', 'COF'], []);
  const departments = useMemo(() => ['CITCS', 'CTE', 'CAS', 'CBM', 'CCJE', 'COE', 'CAFENR'], []);
  // File upload handlers
  const handleFileSelect = (files) => {
    // Handle both event objects and direct file arrays
    const fileArray = Array.isArray(files) ? files : Array.from(files.target?.files || []);
    const currentFiles = selectedFiles.length;
    const existingAttachments = editingAnnouncement ? (editingAnnouncement.attachments?.length || 0) : 0;
    const totalFiles = currentFiles + fileArray.length + existingAttachments;
    
    if (totalFiles > 4) {
      alert(`Maximum 4 files allowed. You currently have ${existingAttachments} existing attachments and are trying to add ${fileArray.length} new files.`);
      return;
    }
    
    if (fileArray.length + currentFiles > 4) {
      alert('Maximum 4 files allowed');
      return;
    }
    
    setSelectedFiles(prev => [...prev, ...fileArray]);
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingAttachment = (index) => {
    if (editingAnnouncement) {
      const attachmentToDelete = editingAnnouncement.attachments[index];
      const updatedAttachments = editingAnnouncement.attachments.filter((_, i) => i !== index);
      
      setEditingAnnouncement({
        ...editingAnnouncement,
        attachments: updatedAttachments,
        deletedFiles: [...(editingAnnouncement.deletedFiles || []), attachmentToDelete]
      });
    }
  };

  // Modal handlers
  const openCreateModal = () => {
    setNewAnnouncement({ title: '', content: '', attachments: [] });
    setSelectedFiles([]);
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setNewAnnouncement({ title: '', content: '', attachments: [] });
    setSelectedFiles([]);
  };

  const openEditModal = (announcement) => {
    setEditingAnnouncement({
      ...announcement,
      deletedFiles: [] // Initialize deletedFiles array
    });
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingAnnouncement(null);
    setSelectedFiles([]); // Reset selected files when closing
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      switch (activeSection) {
        case 'documentSettings': {
          // Load all document settings data with fallback
          try {
            if (apiService.getDocumentSettings) {
              const sigResponse = await apiService.getDocumentSettings();
              setSignatories(sigResponse.data || {});
            } else {
              // Initialize empty signatories structure
              const emptySignatories = {};
              documentTypes.forEach(docType => {
                emptySignatories[docType] = {
                  preparedBy: '',
                  reviewedBy: '',
                  approvedBy: ''
                };
              });
              setSignatories(emptySignatories);
            }
          } catch {
            // Fallback for signatory data
            const emptySignatories = {};
            documentTypes.forEach(docType => {
              emptySignatories[docType] = {
                preparedBy: '',
                reviewedBy: '',
                approvedBy: ''
              };
            });
            setSignatories(emptySignatories);
          }
          
          // Load generation dates for each document type
          const dates = {};
          for (const docType of documentTypes) {
            dates[docType] = {
              startDate: '',
              endDate: '',
              enabled: true
            };
          }
          setGenerationDates(dates);
          
          // Load document access restrictions by department
          const restrictionsData = {};
          for (const dept of departments) {
            restrictionsData[dept] = documentTypes.reduce((acc, docType) => {
              acc[docType] = true;
              return acc;
            }, {});
          }
          setRestrictions(restrictionsData);
          break;
        }
        case 'templates': {
          // Load document templates with fallback
          try {
            if (apiService.getTemplates) {
              const templatesResponse = await apiService.getTemplates();
              setTemplates(templatesResponse.data || []);
            } else {
              setTemplates([]);
            }
          } catch {
            setTemplates([]);
          }
          break;
        }
        case 'announcements': {
          // Load announcements with fallback
          try {
            if (apiService.getAnnouncements) {
              // Super Admin should see ALL announcements regardless of schedule
              const annResponse = await apiService.getAnnouncements(true);
              console.log('Announcements response:', annResponse);
              setAnnouncements(annResponse.announcements || []);
            } else {
              setAnnouncements([]);
            }
          } catch (error) {
            console.error('Error loading announcements:', error);
            setAnnouncements([]);
          }
          break;
        }
        case 'users': {
          // Load all registered users with fallback
          try {
            console.log('🔄 Loading users data...');
            const usersResponse = await apiService.getAllUsers();
            console.log('👥 Users Response:', usersResponse);
            
            if (usersResponse.success && usersResponse.data && usersResponse.data.users) {
              setUsers(usersResponse.data.users);
              console.log(`✅ Loaded ${usersResponse.data.users.length} users`);
            } else {
              console.warn('⚠️ Unexpected users response format:', usersResponse);
              setUsers([]);
            }
          } catch (error) {
            console.error('❌ Error loading users:', error);
            setUsers([]);
          }
          break;
        }
        case 'tracking': {
          // Load tracking data with fallback
          try {
            if (apiService.getTrackingData) {
              const trackingResponse = await apiService.getTrackingData();
              setTrackingData(trackingResponse.data || []);
            } else {
              setTrackingData([]);
            }
          } catch {
            setTrackingData([]);
          }
          break;
        }
      }
    } catch (err) {
      console.warn('Admin panel data loading error:', err);
      // Don't show error for missing API methods during development
    } finally {
      setLoading(false);
    }
  }, [activeSection, documentTypes, departments]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Fetch tracked documents when tracking section is active
  useEffect(() => {
    if (activeSection === 'tracking') {
      fetchTrackedDocuments();
    }
  }, [activeSection]);

  // Theme is now managed globally by ThemeProvider

  // Handler functions
  const saveSignatory = async (docType, signatoryData) => {
    try {
      await apiService.updateDocumentSettings(docType, signatoryData);
      await loadData(); // Reload current section data
    } catch (err) {
      setError('Failed to save signatory: ' + err.message);
    }
  };

  const saveGenerationDate = async (docType, dateData) => {
    try {
      // Save generation dates to backend
      await apiService.updateGenerationDates(docType, dateData);
      await loadData(); // Reload current section data
    } catch (err) {
      setError('Failed to save generation date: ' + err.message);
    }
  };

  const saveRestrictions = async (department, docType, allowed) => {
    try {
      await apiService.updateDocumentRestrictions(department, docType, allowed);
      await loadData(); // Reload current section data
    } catch (err) {
      setError('Failed to save restrictions: ' + err.message);
    }
  };

  const saveAnnouncement = async (announcementData) => {
    try {
      if (editingAnnouncement) {
        // For editing, create FormData to include new files
        const formData = new FormData();
        formData.append('announcementTitle', announcementData.title);
        formData.append('announcementContent', announcementData.content);
        
        // Add deleted files information if any
        if (editingAnnouncement.deletedFiles && editingAnnouncement.deletedFiles.length > 0) {
          formData.append('deletedFiles', JSON.stringify(editingAnnouncement.deletedFiles));
        }
        
        // Add new files to FormData if any
        if (selectedFiles.length > 0) {
          selectedFiles.forEach((file, index) => {
            formData.append('attachments', file);
          });
        }
        
        await apiService.updateAnnouncement(editingAnnouncement.id, formData);
        setIsEditModalOpen(false);
      } else {
        // Create FormData for file upload
        const formData = new FormData();
        formData.append('announcementTitle', announcementData.title);
        formData.append('announcementContent', announcementData.content);
        
        // Add files to FormData
        selectedFiles.forEach((file, index) => {
          formData.append('attachments', file);
        });
        
        await apiService.createAnnouncement(formData);
        setIsCreateModalOpen(false);
      }
      await loadData(); // Reload current section data
      setNewAnnouncement({ title: '', content: '', attachments: [] });
      setSelectedFiles([]);
      setEditingAnnouncement(null);
    } catch (err) {
      setError('Failed to save announcement: ' + err.message);
    }
  };

  const deleteAnnouncement = async (id) => {
    try {
      await apiService.deleteAnnouncement(id);
      await loadData(); // Reload current section data
    } catch (err) {
      setError('Failed to delete announcement: ' + err.message);
    }
  };

  const handleViewUser = async (user) => {
    console.log('👁️ Viewing user details:', user);
    setSelectedUser(user); // Show basic user first
    setIsUserModalOpen(true);
    
    // Fetch detailed user data
    try {
      console.log('🔄 Fetching detailed user data for:', user.uid);
      const response = await apiService.getUserDetails(user.uid);
      console.log('📄 Detailed user response:', response);
      
      if (response.success && response.data && response.data.user) {
        console.log('✅ Setting detailed user data:', response.data.user);
        setSelectedUser(response.data.user);
      } else {
        console.warn('⚠️ Unexpected detailed user response format:', response);
      }
    } catch (error) {
      console.error('❌ Error fetching detailed user data:', error);
      // Keep showing basic user data if detailed fetch fails
    }
  };

  const handleCloseUserModal = () => {
    setSelectedUser(null);
    setIsUserModalOpen(false);
  };

  // Role management function for testing
  const updateCurrentUserRole = async (newRole) => {
    try {
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const token = await user.getIdToken();
      
      const response = await fetch(`${API_BASE_URL}/auth/user-role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          uid: user.uid,
          role: newRole
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Role updated successfully:', result);
        
        // Update the auth context with the new role
        setUserData(user, newRole);
        
        alert(`Role updated to ${newRole}! Please refresh the page to see changes.`);
      } else {
        const errorData = await response.json();
        console.error('❌ Role update failed:', errorData);
        alert(`Failed to update role: ${errorData.message}`);
      }
    } catch (error) {
      console.error('❌ Error updating role:', error);
      alert(`Error updating role: ${error.message}`);
    }
  };

  const getProfileCompleteness = (user) => {
    const requiredFields = [
      'firstName', 'lastName', 'email', 'sex', 'birthDate', 'department', 'campus',
      'employeeId', 'nationality', 'emergencyContactName', 'emergencyContactNumber'
    ];
    
    const completedFields = requiredFields.filter(field => 
      user[field] && user[field].toString().trim() !== ''
    );
    
    return Math.round((completedFields.length / requiredFields.length) * 100);
  };

  return (
    <div className="main-page-vertical-container">
      <SuperAdminTopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className="main-content">
          <div className="admin-panel">
            {/* Admin Controls Sidebar */}
            <div className="admin-controls-sidebar">
              <h3>Admin Controls</h3>
              <div className="admin-control-buttons">
                <button 
                  className={`admin-control-btn ${activeSection === 'templates' ? 'active' : ''}`}
                  onClick={() => setActiveSection('templates')}
                >
                  Templates
                </button>
                <button 
                  className={`admin-control-btn ${activeSection === 'documentSettings' ? 'active' : ''}`}
                  onClick={() => setActiveSection('documentSettings')}
                >
                  Document Settings
                </button>
                <button 
                  className={`admin-control-btn ${activeSection === 'announcements' ? 'active' : ''}`}
                  onClick={() => setActiveSection('announcements')}
                >
                  Announcements
                </button>
                <button 
                  className={`admin-control-btn ${activeSection === 'users' ? 'active' : ''}`}
                  onClick={() => setActiveSection('users')}
                >
                  Users
                </button>
                <button 
                  className={`admin-control-btn ${activeSection === 'tracking' ? 'active' : ''}`}
                  onClick={() => setActiveSection('tracking')}
                >
                  Tracking
                </button>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="admin-main-content">
              {error && (
                <div className="admin-error">
                  {error}
                  <button onClick={() => setError('')}>×</button>
                </div>
              )}

              {loading && <div className="admin-loading">Loading...</div>}

              {/* Default State */}
              {!activeSection && (
                <div className="admin-welcome">
                  <h2>Choose an option to start with</h2>
                  <p>Select an admin control from the sidebar to begin managing your application.</p>
                </div>
              )}

              {/* Templates Section */}
        {activeSection === 'templates' && (
          <div className="templates-section">
            <div className="templates-header">
              <h2>Document Templates</h2>
              <p>Create and manage dynamic document templates from PDF files</p>
              <button 
                className="btn btn-primary"
                onClick={() => window.open('/template-management', '_blank')}
              >
                <span className="btn-icon">📝</span>
                Open Template Manager
              </button>
            </div>
            
            <div className="role-management-section" style={{ marginTop: '20px', padding: '20px', border: '1px solid #ddd', borderRadius: '8px', backgroundColor: '#f9f9f9' }}>
              <h3>🔧 Role Management (Testing)</h3>
              <p>For testing purposes, you can update your role to access template management:</p>
              <button 
                className="btn btn-secondary"
                onClick={() => updateCurrentUserRole('sadmin')}
                style={{ marginRight: '10px' }}
              >
                Set My Role to Admin
              </button>
              <button 
                className="btn btn-secondary"
                onClick={() => updateCurrentUserRole('user')}
              >
                Set My Role to User
              </button>
            </div>
                  
                  <div className="templates-info">
                    <div className="info-card">
                      <h3>🎯 Template Features</h3>
                      <ul>
                        <li>Upload PDF documents and convert them to interactive forms</li>
                        <li>Automatic placeholder detection for user input, signatories, and auto-fill fields</li>
                        <li>Configure field types, validation rules, and restrictions</li>
                        <li>Organize fields into logical categories for better user experience</li>
                        <li>Preview forms and final document output</li>
                        <li>Store templates securely in Firebase Storage</li>
                      </ul>
                    </div>
                    
                    <div className="info-card">
                      <h3>📋 Placeholder Format</h3>
                      <div className="placeholder-examples">
                        <div className="example">
                          <code>{'{{input.fieldName}}'}</code>
                          <span>User input fields</span>
                        </div>
                        <div className="example">
                          <code>{'{{sign.signatoryName}}'}</code>
                          <span>Admin-only signatories</span>
                        </div>
                        <div className="example">
                          <code>{'{{af.user.firstName}}'}</code>
                          <span>Auto-filled user data</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Document Settings Section - Combined */}
              {activeSection === 'documentSettings' && (
                <div className="document-settings-section">
                  <h2>Document Settings</h2>
                  <p>Configure signatories, generation dates, and access restrictions</p>
                  
                  {/* Sub-navigation for Document Settings */}
                  <div className="doc-settings-tabs">
                    <button 
                      className={`doc-tab ${activeSubSection === 'signatories' ? 'active' : ''}`}
                      onClick={() => setActiveSubSection('signatories')}
                    >
                      Signatories
                    </button>
                    <button 
                      className={`doc-tab ${activeSubSection === 'generationDates' ? 'active' : ''}`}
                      onClick={() => setActiveSubSection('generationDates')}
                    >
                      Generation Dates
                    </button>
                    <button 
                      className={`doc-tab ${activeSubSection === 'restrictions' ? 'active' : ''}`}
                      onClick={() => setActiveSubSection('restrictions')}
                    >
                      Access Restrictions
                    </button>
                  </div>

                  {/* Signatories Sub-section */}
                  {activeSubSection === 'signatories' && (
                    <div className="signatories-subsection">
                      <h3>Document Signatories</h3>
                      <p>Configure signatories for each document type</p>
                      
                      {documentTypes.map(docType => (
                        <div key={docType} className="signatory-item">
                          <h4>{docType} - Signatories</h4>
                          <div className="signatory-fields">
                            {signatories[docType] && Object.entries(signatories[docType]).map(([key, value]) => (
                              <div key={key} className="signatory-field">
                                <label>{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:</label>
                                <input
                                  type="text"
                                  value={value || ''}
                                  onChange={(e) => {
                                    const updated = { ...signatories };
                                    if (!updated[docType]) updated[docType] = {};
                                    updated[docType][key] = e.target.value;
                                    setSignatories(updated);
                                  }}
                                  placeholder={`Enter ${key}`}
                                />
                              </div>
                            ))}
                            <button 
                              className="save-signatory-btn"
                              onClick={() => saveSignatory(docType, signatories[docType])}
                            >
                              Save {docType} Signatories
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Generation Dates Sub-section */}
                  {activeSubSection === 'generationDates' && (
                    <div className="generation-dates-subsection">
                      <h3>Document Generation Dates</h3>
                      <p>Set availability periods for each document type</p>
                      
                      {documentTypes.map(docType => (
                        <div key={docType} className="generation-date-item">
                          <h4>{docType}</h4>
                          <div className="date-fields">
                            <div className="date-field">
                              <label>Start Date:</label>
                              <input
                                type="date"
                                value={generationDates[docType]?.startDate || ''}
                                onChange={(e) => {
                                  const updated = { ...generationDates };
                                  if (!updated[docType]) updated[docType] = {};
                                  updated[docType].startDate = e.target.value;
                                  setGenerationDates(updated);
                                }}
                              />
                            </div>
                            <div className="date-field">
                              <label>End Date:</label>
                              <input
                                type="date"
                                value={generationDates[docType]?.endDate || ''}
                                onChange={(e) => {
                                  const updated = { ...generationDates };
                                  if (!updated[docType]) updated[docType] = {};
                                  updated[docType].endDate = e.target.value;
                                  setGenerationDates(updated);
                                }}
                              />
                            </div>
                            <div className="date-field">
                              <label>
                                <input
                                  type="checkbox"
                                  checked={generationDates[docType]?.enabled || false}
                                  onChange={(e) => {
                                    const updated = { ...generationDates };
                                    if (!updated[docType]) updated[docType] = {};
                                    updated[docType].enabled = e.target.checked;
                                    setGenerationDates(updated);
                                  }}
                                />
                                Enabled
                              </label>
                            </div>
                            <button 
                              className="save-date-btn"
                              onClick={() => saveGenerationDate(docType, generationDates[docType])}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Access Restrictions Sub-section */}
                  {activeSubSection === 'restrictions' && (
                    <div className="restrictions-subsection">
                      <h3>Document Access Restrictions</h3>
                      <p>Control which departments can access each document type</p>
                      
                      <div className="restrictions-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Department</th>
                              {documentTypes.map(docType => (
                                <th key={docType}>{docType}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {departments.map(dept => (
                              <tr key={dept}>
                                <td><strong>{dept}</strong></td>
                                {documentTypes.map(docType => (
                                  <td key={docType}>
                                    <input
                                      type="checkbox"
                                      checked={restrictions[dept]?.[docType] || false}
                                      onChange={(e) => {
                                        const updated = { ...restrictions };
                                        if (!updated[dept]) updated[dept] = {};
                                        updated[dept][docType] = e.target.checked;
                                        setRestrictions(updated);
                                        saveRestrictions(dept, docType, e.target.checked);
                                      }}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}



              {/* Announcements Section */}
              {activeSection === 'announcements' && (
                <div className="announcements-section">
                  <div className="announcements-header">
                    <h2>Announcements Management</h2>
                    <button 
                      onClick={openCreateModal}
                      className="create-announcement-btn"
                    >
                      <ion-icon name="add-outline"></ion-icon>
                      Create New Announcement
                    </button>
                  </div>

                  {/* Announcements List */}
                  <div className="announcements-list">
                    <h3>All Announcements</h3>
                    {announcements.length === 0 ? (
                      <p>No announcements found.</p>
                    ) : (
                      announcements.map(announcement => (
                        <div key={announcement.id} className="announcement-item">
                          <div className="announcement-header">
                            <h4>{announcement.title}</h4>
                            {announcement.attachments && announcement.attachments.length > 0 && (
                              <span className="attachments-badge">
                                {announcement.attachments.length} attachment{announcement.attachments.length > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                          <div 
                            className="announcement-content-preview"
                            dangerouslySetInnerHTML={{ 
                              __html: formatMarkdownText(announcement.content.length > 150 ? announcement.content.substring(0, 150) + '...' : announcement.content)
                            }}
                          />
                          
                          {/* Display Attachments */}
                          {announcement.attachments && announcement.attachments.length > 0 && (
                            <div className="announcement-attachments">
                              <h5>Attachments:</h5>
                              <div className="attachments-list">
                                {announcement.attachments.map((attachment, index) => (
                                  <div key={index} className="attachment-item">
                                    <a 
                                      href={attachment.url} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="attachment-link"
                                    >
                                      <ion-icon name="document-outline"></ion-icon>
                                      {attachment.name}
                                    </a>
                                    <span className="attachment-size">
                                      ({(attachment.size / 1024 / 1024).toFixed(2)} MB)
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          <div className="announcement-meta">
                            <small>Created: {formatDate(announcement.dateCreated)}</small>
                            <div className="announcement-actions">
                              <button 
                                onClick={() => openEditModal(announcement)}
                                className="edit-announcement-btn"
                              >
                                Edit
                              </button>
                              <button 
                                onClick={() => deleteAnnouncement(announcement.id)}
                                className="delete-announcement-btn"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Users Section */}
              {activeSection === 'users' && (
                <div className="sa-users-section">
                  <div className="section-header">
                    <h2>Registered Users</h2>
                    <p>View and manage all users registered in the application</p>
                    <div className="users-stats">
                      <div className="stat-item">
                        <span className="stat-number">{users.length}</span>
                        <span className="stat-label">Total Users</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-number">
                          {users.filter(user => getProfileCompleteness(user) >= 80).length}
                        </span>
                        <span className="stat-label">Complete Profiles</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-number">
                          {users.filter(user => user.role === 'admin' || user.role === 'sadmin').length}
                        </span>
                        <span className="stat-label">Admin Users</span>
                      </div>
                    </div>
                  </div>
                  
                  {users.length === 0 ? (
                    <div className="no-users">
                      <p>No users found. Users will appear here once they register.</p>
                    </div>
                  ) : (
                    <div className="sa-users-table-container">
                      <table className="users-table">
                        <thead>
                          <tr>
                            <th>Profile</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Department</th>
                            <th>Profile Status</th>
                            <th>Registration Date</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map(user => (
                            <tr key={user.uid}>
                              <td>
                                <div className="user-avatar">
                                  {user.GoogleProfilePictureURL ? (
                                    <img 
                                      src={user.GoogleProfilePictureURL} 
                                      alt={user.GoogleDisplayName || 'User'} 
                                      className="avatar-img"
                                    />
                                  ) : (
                                    <div className="avatar-placeholder">
                                      {((user.firstName || user.GoogleDisplayName || 'U')[0] + 
                                        (user.lastName || '')[0]).toUpperCase()}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="user-name">
                                  <span className="full-name">
                                    {user.firstName && user.lastName 
                                      ? `${user.firstName} ${user.lastName}`
                                      : user.GoogleDisplayName || 'Name not set'
                                    }
                                  </span>
                                  {user.employeeId && (
                                    <span className="employee-id">ID: {user.employeeId}</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <span className="user-email">{user.email || 'N/A'}</span>
                              </td>
                              <td>
                                <span className={`role-badge ${user.role || 'user'}`}>
                                  {user.role || 'user'}
                                </span>
                              </td>
                              <td>
                                <div className="department-info">
                                  <span className="department">{user.department || 'N/A'}</span>
                                  {user.campus && (
                                    <span className="campus">{user.campus}</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="profile-status">
                                  <div className={`completeness-bar ${getProfileCompleteness(user) >= 80 ? 'complete' : 'incomplete'}`}>
                                    <div 
                                      className="completeness-fill" 
                                      style={{ width: `${getProfileCompleteness(user)}%` }}
                                    ></div>
                                  </div>
                                  <span className="completeness-text">
                                    {getProfileCompleteness(user)}%
                                  </span>
                                </div>
                              </td>
                              <td>
                                <span className="registration-date">
                                  {user.createdAt 
                                    ? new Date(user.createdAt).toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric'
                                      })
                                    : 'N/A'
                                  }
                                </span>
                              </td>
                              <td>
                                <button 
                                  className="view-user-btn"
                                  onClick={() => handleViewUser(user)}
                                  title="View user details"
                                >
                                  View Details
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tracking Section */}
              {activeSection === 'tracking' && (
                <div className="tracking-section">
                  <div className="tracking-header">
                    <div className="tracking-title">
                      <h2>Document Tracking Management</h2>
                      <p>Manage and track document processing status</p>
                    </div>
                    <div className="tracking-view-toggle">
                      <button 
                        className={`toggle-btn ${trackingViewMode === 'active' ? 'active' : ''}`}
                        onClick={() => setTrackingViewMode('active')}
                      >
                        Active ({trackedDocuments.length})
                      </button>
                      <button 
                        className={`toggle-btn ${trackingViewMode === 'completed' ? 'active' : ''}`}
                        onClick={() => setTrackingViewMode('completed')}
                      >
                        Completed ({completedDocuments.length})
                      </button>
                    </div>
                  </div>
                  
                  <div className="tracking-content">
                    {trackingLoading ? (
                      <div className="loading-state">
                        <p>Loading tracked documents...</p>
                      </div>
                    ) : trackingError ? (
                      <div className="error-state">
                        <p>{trackingError}</p>
                        <button onClick={fetchTrackedDocuments}>Retry</button>
                      </div>
                    ) : (trackingViewMode === 'active' ? trackedDocuments : completedDocuments).length === 0 ? (
                      <div className="empty-state">
                        <p>No {trackingViewMode} documents found.</p>
                      </div>
                    ) : (
                      <div className="tracked-documents-grid">
                        {(trackingViewMode === 'active' ? trackedDocuments : completedDocuments).map((doc) => (
                          <div key={doc.id} className="tracked-document-card">
                            <div className="document-header">
                              <div className="document-title">
                                <h3>{doc.documentType}</h3>
                                <p className="document-id">ID: {doc.id}</p>
                              </div>
                              <div className="status-badges">
                                {doc.tracking.receivingStatus && (
                                  <span 
                                    className="status-badge receiving"
                                    style={{ 
                                      backgroundColor: getTrackingStatusColor(doc.tracking.receivingStatus) 
                                    }}
                                  >
                                    {doc.tracking.receivingStatus}
                                  </span>
                                )}
                                {doc.tracking.resultStatus && (
                                  <span 
                                    className="status-badge result"
                                    style={{ 
                                      backgroundColor: getTrackingStatusColor(doc.tracking.resultStatus) 
                                    }}
                                  >
                                    {doc.tracking.resultStatus}
                                  </span>
                                )}
                                {!doc.tracking.receivingStatus && !doc.tracking.resultStatus && (
                                  <span className="status-badge pending">Pending</span>
                                )}
                                {!doc.tracking.isActive && (
                                  <span className="status-badge completed">Completed</span>
                                )}
                              </div>
                            </div>
                            
                       
                              <div className="document-info">
                                <div className="info-row">
                                  <span className="label">Owner:</span>
                                  <span className="value">{doc.owner.name || doc.owner.id}</span>
                                </div>
                                <div className="info-row">
                                  <span className="label">Started:</span>
                                  <span className="value">{formatDate(doc.tracking.dateStarted)}</span>
                                </div>
                                <div className="info-row">
                                  <span className="label">Last Updated:</span>
                                  <span className="value">{formatDate(doc.tracking.lastUpdated)}</span>
                                </div>
                                <div className="info-row">
                                  <span className="label">Steps:</span>
                                  <span className="value">{doc.tracking.steps.length}</span>
                                </div>
                              </div>
                  
                            <div className="document-actions">
                              <button 
                                className="manage-btn"
                                onClick={() => handleManageTracking(doc)}
                              >
                                {doc.tracking.isActive ? 'Manage Tracking' : 'View Details'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* User Details Modal */}
      <UserDetailsModal 
        user={selectedUser}
        isOpen={isUserModalOpen}
        onClose={handleCloseUserModal}
      />

      {/* Tracking Management Modal */}
      {showTrackingModal && selectedTrackingDocument && (
        <div className="modal-overlay" onClick={closeTrackingModal}>
          <div className="modal-content modal-content-expanded" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Manage Document Tracking - {selectedTrackingDocument.documentType}</h3>
              <button className="modal-close-btn" onClick={closeTrackingModal}>
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="tracking-management-two-panel">
                {/* Left Panel - Details */}
                <div className="tracking-details-panel">
                  <div className="document-info-card">
                    <h4>Document Information</h4>
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="info-label">Document Type:</span>
                        <span className="info-value">{selectedTrackingDocument.documentType}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Document ID:</span>
                        <span className="info-value">{selectedTrackingDocument.id}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Owner:</span>
                        <span className="info-value">{selectedTrackingDocument.owner.name || selectedTrackingDocument.owner.id}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Started:</span>
                        <span className="info-value">{formatDate(selectedTrackingDocument.tracking.dateStarted)}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Last Updated:</span>
                        <span className="info-value">{formatDate(selectedTrackingDocument.tracking.lastUpdated)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="status-overview-card">
                    <h4>Current Status</h4>
                    <div className="status-badges-container">
                      {selectedTrackingDocument.tracking.receivingStatus && (
                        <div className="status-badge-item">
                          <span className="status-badge-label">Receiving:</span>
                          <span 
                            className="status-badge-large"
                            style={{ backgroundColor: getTrackingStatusColor(selectedTrackingDocument.tracking.receivingStatus) }}
                          >
                            {selectedTrackingDocument.tracking.receivingStatus}
                          </span>
                        </div>
                      )}
                      {selectedTrackingDocument.tracking.resultStatus && (
                        <div className="status-badge-item">
                          <span className="status-badge-label">Result:</span>
                          <span 
                            className="status-badge-large"
                            style={{ backgroundColor: getTrackingStatusColor(selectedTrackingDocument.tracking.resultStatus) }}
                          >
                            {selectedTrackingDocument.tracking.resultStatus}
                          </span>
                        </div>
                      )}
                      {!selectedTrackingDocument.tracking.receivingStatus && !selectedTrackingDocument.tracking.resultStatus && (
                        <div className="status-badge-item">
                          <span className="status-badge-large pending">Pending Review</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="timeline-card">
                    <h4>Tracking Timeline</h4>
                    {selectedTrackingDocument.tracking.steps.length === 0 ? (
                      <div className="empty-timeline">
                        <p>No steps recorded yet.</p>
                      </div>
                    ) : (
                      <div className="timeline-compact">
                        {selectedTrackingDocument.tracking.steps.map((step, index) => (
                          <div key={index} className="timeline-item-compact">
                            <div className="timeline-marker-compact">
                              <span className="step-icon-compact">
                                {step.type === 'status_update' ? '📋' : 
                                 step.type === 'process_step' ? '⚙️' : 
                                 step.type === 'result' ? '✅' : '📝'}
                              </span>
                            </div>
                            <div className="timeline-content-compact">
                              <div className="timeline-header-compact">
                                <h6>{step.title}</h6>
                                <span className="timeline-date-compact">{formatDate(step.timestamp)}</span>
                              </div>
                              <p className="timeline-description-compact">{step.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Panel - Operations */}
                <div className="tracking-operations-panel">
                  <div className="operations-header">
                    <h4>Admin Operations</h4>
                    <p>Manage document tracking status and add processing steps</p>
                  </div>

                  {/* Action Buttons */}
                  <div className="operations-actions">
                    {selectedTrackingDocument.tracking.isActive && !selectedTrackingDocument.tracking.receivingStatus && (
                      <button 
                        className="operation-btn primary"
                        onClick={() => setActiveTrackingAction('receiving')}
                      >
                        <span className="btn-icon">📋</span>
                        Set Receiving Status
                      </button>
                    )}
                    {selectedTrackingDocument.tracking.isActive && selectedTrackingDocument.tracking.receivingStatus && (
                      <button 
                        className="operation-btn secondary"
                        onClick={() => setActiveTrackingAction('step')}
                      >
                        <span className="btn-icon">⚙️</span>
                        Add Processing Step
                      </button>
                    )}
                    {selectedTrackingDocument.tracking.isActive && selectedTrackingDocument.tracking.receivingStatus && (
                      <button 
                        className="operation-btn success"
                        onClick={() => setActiveTrackingAction('result')}
                      >
                        <span className="btn-icon">✅</span>
                        Set Result Status
                      </button>
                    )}
                    {!selectedTrackingDocument.tracking.isActive && (
                      <div className="completed-notice">
                        <span className="btn-icon">✅</span>
                        <span>Document tracking completed</span>
                      </div>
                    )}
                  </div>

                  {/* Forms */}
                  <div className="operations-forms">
                    {/* Receiving Status Form */}
                    {activeTrackingAction === 'receiving' && (
                      <div className="operation-form">
                        <div className="form-header">
                          <h5>Set Receiving Status</h5>
                          <p>Update the document's receiving status</p>
                        </div>
                        <div className="form-group">
                          <label>Receiving Status:</label>
                          <select
                            value={trackingForm.receivingStatus}
                            onChange={(e) => setTrackingForm({...trackingForm, receivingStatus: e.target.value})}
                            className="form-select"
                          >
                            <option value="">Select status...</option>
                            <option value="Received">Received</option>
                            <option value="Partially Received">Partially Received</option>
                            <option value="Permanently Received">Permanently Received</option>
                            <option value="Rejected">Rejected</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Comment (Optional):</label>
                          <textarea
                            value={trackingForm.receivingComment}
                            onChange={(e) => setTrackingForm({...trackingForm, receivingComment: e.target.value})}
                            placeholder="Add any comments about the receiving status..."
                            className="form-textarea"
                            rows="4"
                          />
                        </div>
                        <div className="form-actions">
                          <button 
                            className="submit-btn"
                            onClick={() => handleTrackingSubmit('receiving')}
                          >
                            Update Status
                          </button>
                          <button 
                            className="cancel-btn"
                            onClick={() => setActiveTrackingAction(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Add Step Form */}
                    {activeTrackingAction === 'step' && (
                      <div className="operation-form">
                        <div className="form-header">
                          <h5>Add Processing Step</h5>
                          <p>Record a new step in the document processing</p>
                        </div>
                        <div className="form-group">
                          <label>Step Title:</label>
                          <input
                            type="text"
                            value={trackingForm.stepTitle}
                            onChange={(e) => setTrackingForm({...trackingForm, stepTitle: e.target.value})}
                            placeholder="Enter step title..."
                            className="form-input"
                          />
                        </div>
                        <div className="form-group">
                          <label>Step Description:</label>
                          <textarea
                            value={trackingForm.stepDescription}
                            onChange={(e) => setTrackingForm({...trackingForm, stepDescription: e.target.value})}
                            placeholder="Describe what was done in this step..."
                            className="form-textarea"
                            rows="5"
                          />
                        </div>
                        <div className="form-actions">
                          <button 
                            className="submit-btn"
                            onClick={() => handleTrackingSubmit('step')}
                          >
                            Add Step
                          </button>
                          <button 
                            className="cancel-btn"
                            onClick={() => setActiveTrackingAction(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Result Status Form */}
                    {activeTrackingAction === 'result' && (
                      <div className="operation-form">
                        <div className="form-header">
                          <h5>Set Result Status</h5>
                          <p>Set the final result for this document</p>
                        </div>
                        <div className="form-group">
                          <label>Result Status:</label>
                          <select
                            value={trackingForm.resultStatus}
                            onChange={(e) => setTrackingForm({...trackingForm, resultStatus: e.target.value})}
                            className="form-select"
                          >
                            <option value="">Select result...</option>
                            <option value="Done">Done</option>
                            <option value="Returned">Returned</option>
                            <option value="Returned with Comments">Returned with Comments</option>
                          </select>
                        </div>
                        {trackingForm.resultStatus === 'Returned with Comments' && (
                          <div className="form-group">
                            <label>Comment (Required):</label>
                            <textarea
                              value={trackingForm.resultComment}
                              onChange={(e) => setTrackingForm({...trackingForm, resultComment: e.target.value})}
                              placeholder="Add comments for the returned document..."
                              className="form-textarea"
                              rows="4"
                              required
                            />
                          </div>
                        )}
                        <div className="form-actions">
                          <button 
                            className="submit-btn"
                            onClick={() => handleTrackingSubmit('result')}
                          >
                            Set Result
                          </button>
                          <button 
                            className="cancel-btn"
                            onClick={() => setActiveTrackingAction(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Announcement Modal */}
      {isCreateModalOpen && (
        <div className="modal-overlay" onClick={closeCreateModal}>
          <div className="modal-content modal-content-expanded" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New Announcement</h3>
              <button className="modal-close-btn" onClick={closeCreateModal}>
                ×
              </button>
            </div>
            <div className="modal-body-expanded">
              <div className="modal-two-column">
                {/* Left Column - Text Editor */}
                <div className="modal-column editor-column">
                  <AnnouncementEditor
                    title={newAnnouncement.title}
                    content={newAnnouncement.content}
                    onTitleChange={(title) => setNewAnnouncement({...newAnnouncement, title})}
                    onContentChange={(content) => setNewAnnouncement({...newAnnouncement, content})}
                    placeholder="Enter your announcement content here... Use the formatting tools above to style your text."
                    showPreview={true}
                  />
                </div>
                
                {/* Right Column - Attachments */}
                <div className="modal-column attachment-column">
                  <AttachmentManager
                    selectedFiles={selectedFiles}
                    onFileSelect={handleFileSelect}
                    onRemoveFile={removeFile}
                    isEditMode={false}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button 
                onClick={() => saveAnnouncement(newAnnouncement)}
                className="save-announcement-btn"
              >
                Create Announcement
              </button>
              <button 
                onClick={closeCreateModal}
                className="cancel-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Announcement Modal */}
      {isEditModalOpen && editingAnnouncement && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div className="modal-content modal-content-expanded" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Announcement</h3>
              <button className="modal-close-btn" onClick={closeEditModal}>
                ×
              </button>
            </div>
            <div className="modal-body-expanded">
              <div className="modal-two-column">
                {/* Left Column - Text Editor */}
                <div className="modal-column editor-column">
                  <AnnouncementEditor
                    title={editingAnnouncement.title}
                    content={editingAnnouncement.content}
                    onTitleChange={(title) => setEditingAnnouncement({...editingAnnouncement, title})}
                    onContentChange={(content) => setEditingAnnouncement({...editingAnnouncement, content})}
                    placeholder="Edit your announcement content here... Use the formatting tools above to style your text."
                    showPreview={true}
                  />
                </div>
                
                {/* Right Column - Attachments */}
                <div className="modal-column attachment-column">
                  <AttachmentManager
                    selectedFiles={selectedFiles}
                    existingAttachments={editingAnnouncement.attachments}
                    onFileSelect={handleFileSelect}
                    onRemoveFile={removeFile}
                    onRemoveExistingAttachment={removeExistingAttachment}
                    isEditMode={true}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button 
                onClick={() => saveAnnouncement(editingAnnouncement)}
                className="save-announcement-btn"
              >
                Update Announcement
              </button>
              <button 
                onClick={closeEditModal}
                className="cancel-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SAAdminPage;