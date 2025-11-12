import { useState, useEffect, useCallback } from 'react';
import '../App.css';
import '../css/SuperAdminTopBar.css';
import '../css/AdminPanelLightMode.css';
import '../css/AdminPanelDarkMode.css';
import '../css/SuperAdminPageDarkMode.css';
import '../css/SuperAdminPageLightMode.css';
import '../css/TemplateManagement.css';
import { formatDate } from '../utils/dateUtils';
import SuperAdminTopNavBar from '../components/SuperAdminTopNavBar';
import SideBar from '../components/SideBar';
import UserDetailsModal from '../components/UserDetailsModal';
import AnnouncementEditor from '../components/AnnouncementEditor';
import AttachmentManager from '../components/AttachmentManager';
import TemplateUploadWizard from '../components/TemplateUploadWizard';
import TemplateList from '../components/TemplateList';
import TemplateEditor from '../components/TemplateEditor';
import LogDetailsModal from '../components/LogDetailsModal';
import templateAPI from '../services/templateAPI';
import apiService from '../services/apiService';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../hooks/useAuth';

function AdminPanel() {
  useAuth(); // Ensure auth context is initialized
  const [activeSection, setActiveSection] = useState('summary');
  const [activeSubSection, setActiveSubSection] = useState('categories');
  const { isDarkMode } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Summary state
  const [systemStats, setSystemStats] = useState({
    facultyUsers: 0,
    totalUsers: 0,
    adminUsers: 0,
    totalDocuments: 0,
    totalTrackedDocuments: 0,
    recentActions: 0,
    systemErrors: 0
  });
  
  // Tracking state
  const [trackedDocuments, setTrackedDocuments] = useState([]);
  const [completedDocuments, setCompletedDocuments] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [selectedTrackingDocument, setSelectedTrackingDocument] = useState(null);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingViewMode, setTrackingViewMode] = useState('active');
  const [trackingDisplayMode, setTrackingDisplayMode] = useState('card'); // 'card' or 'list'
  
  // Tracking form state
  const [trackingForm, setTrackingForm] = useState({
    receivingStatus: '',
    receivingComment: '',
    receivingCopyFile: null,
    stepTitle: '',
    stepDescription: '',
    stepFile: null,
    resultStatus: '',
    resultComment: '',
    resultFile: null
  });
  const [activeTrackingAction, setActiveTrackingAction] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Document Settings state
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });
  const [departmentForm, setDepartmentForm] = useState({ code: '', name: '', description: '' });
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingDepartmentId, setEditingDepartmentId] = useState(null);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  
  // Templates state
  const [templates, setTemplates] = useState([]);
  const [templateView, setTemplateView] = useState('list'); // 'list', 'upload', 'edit'
  const [templateDisplayMode, setTemplateDisplayMode] = useState('list'); // 'list' or 'grid'
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [autofillKeys, setAutofillKeys] = useState([]);
  
  // Access restrictions state
  const [selectedTemplateForAccess, setSelectedTemplateForAccess] = useState(null);
  const [templateAccessData, setTemplateAccessData] = useState({});
  const [showAccessModal, setShowAccessModal] = useState(false);
  
  // Search states
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [trackingSearchTerm, setTrackingSearchTerm] = useState('');
  const [templateSearchTerm, setTemplateSearchTerm] = useState('');
  
  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [announcementSearchTerm, setAnnouncementSearchTerm] = useState('');
  const [newAnnouncement, setNewAnnouncement] = useState({ 
    title: '', 
    content: '', 
    attachments: [],
    scheduleType: 'immediate', // 'immediate', 'scheduled', 'permanent', 'hidden'
    scheduledStartDate: '',
    scheduledStartTime: '',
    scheduledEndDate: '',
    scheduledEndTime: '',
    isPinned: false
  });
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);
  
  // Users state
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [menuOpenIdx, setMenuOpenIdx] = useState(null);
  const [rolePopupIdx, setRolePopupIdx] = useState(null);
  const [deletePopupIdx, setDeletePopupIdx] = useState(null);
  const [showDeleteToast, setShowDeleteToast] = useState(false);
  const [showRoleChangedToast, setShowRoleChangedToast] = useState(false);
  const [showCategorySuccessToast, setShowCategorySuccessToast] = useState(false);
  const [showCategoryErrorToast, setShowCategoryErrorToast] = useState(false);
  const [showCategoryDeleteToast, setShowCategoryDeleteToast] = useState(false);
  const [categoryToastMessage, setCategoryToastMessage] = useState('');
  const [showDepartmentSuccessToast, setShowDepartmentSuccessToast] = useState(false);
  const [showDepartmentErrorToast, setShowDepartmentErrorToast] = useState(false);
  const [showDepartmentDeleteToast, setShowDepartmentDeleteToast] = useState(false);
  const [departmentToastMessage, setDepartmentToastMessage] = useState('');
  
  // Logs state
  const [systemLogs, setSystemLogs] = useState([]);
  const [showErrorsOnly, setShowErrorsOnly] = useState(false);
  const [logSearchTerm, setLogSearchTerm] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState('');
  const [logUserFilter, setLogUserFilter] = useState('');
  const [logStartDate, setLogStartDate] = useState('');
  const [logEndDate, setLogEndDate] = useState('');
  const [logSortOrder, setLogSortOrder] = useState('desc'); // 'asc' or 'desc'
  const [logLimit, setLogLimit] = useState(100);
  const [selectedLog, setSelectedLog] = useState(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);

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

  // Helper function to get step icon based on type
  const getStepIcon = (type) => {
    switch (type) {
      case 'status_update': return '📋';
      case 'process_step': return '⚙️';
      case 'result': return '✅';
      default: return '📝';
    }
  };

  // Helper function to safely format tracking dates
  const formatTrackingDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    
    try {
      let date;
      
      // Handle Firestore timestamp objects
      if (dateValue.seconds) {
        date = new Date(dateValue.seconds * 1000);
      } 
      // Handle Date objects
      else if (dateValue instanceof Date) {
        date = dateValue;
      } 
      // Handle string dates
      else if (typeof dateValue === 'string') {
        date = new Date(dateValue);
      }
      // Handle toDate method (Firestore Timestamp)
      else if (dateValue.toDate && typeof dateValue.toDate === 'function') {
        date = dateValue.toDate();
      }
      else {
        date = new Date(dateValue);
      }
      
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return 'N/A';
      }
      
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'N/A';
    }
  };

  // Helper function to get document display name
  const getDocumentName = (doc) => {
    console.log('🔍 AdminPanel - getDocumentName called for doc:', doc.id);
    console.log('🔍 AdminPanel - doc.data:', doc.data);
    console.log('🔍 AdminPanel - doc.data?.title:', doc.data?.title);
    console.log('🔍 AdminPanel - doc.data?.templateName:', doc.data?.templateName);
    console.log('🔍 AdminPanel - doc.documentType:', doc.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (doc.data?.title) {
      console.log('🔍 AdminPanel - Using data.title:', doc.data.title);
      return doc.data.title;
    }
    if (doc.data?.templateName) {
      console.log('🔍 AdminPanel - Using data.templateName:', doc.data.templateName);
      return doc.data.templateName;
    }
    console.log('🔍 AdminPanel - Using documentType:', doc.documentType);
    return doc.documentType || 'Document';
  };

  // Fetch tracked documents
  const fetchTrackedDocuments = async () => {
    try {
      setTrackingLoading(true);
      setTrackingError('');
      
      const response = await apiService.getTrackedDocuments();
      console.log('🔍 AdminPanel - Tracking response:', response);
      if (response.documents) {
        console.log('🔍 AdminPanel - Raw documents from API:', response.documents);
        
        // Log each document's data structure
        response.documents.forEach((doc, index) => {
          console.log(`🔍 AdminPanel - Document ${index}:`, {
            id: doc.id,
            documentType: doc.documentType,
            hasData: !!doc.data,
            dataKeys: doc.data ? Object.keys(doc.data) : [],
            dataTitle: doc.data?.title,
            dataTemplateName: doc.data?.templateName,
            tracking: doc.tracking ? 'exists' : 'missing'
          });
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
    console.log('🔍 Opening tracking modal for document:', document);
    console.log('📋 Document owner:', document.owner);
    console.log('📋 Document tracking:', document.tracking);
    console.log('📋 Document dateCreated:', document.dateCreated);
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
    if (isSubmitting) return; // Prevent duplicate submissions
    
    try {
      setIsSubmitting(true);
      
      if (actionType === 'receiving') {
        if (!trackingForm.receivingStatus) {
          setIsSubmitting(false);
          alert('Please select a receiving status');
          return;
        }
        if (!trackingForm.receivingCopyFile) {
          setIsSubmitting(false);
          alert('Please upload a receiving copy file (image or PDF)');
          return;
        }
        
        const formData = new FormData();
        formData.append('status', trackingForm.receivingStatus);
        formData.append('comment', trackingForm.receivingComment);
        formData.append('receivingCopy', trackingForm.receivingCopyFile);
        
        await apiService.updateReceivingStatus(
          selectedTrackingDocument.id, 
          formData
        );
      } else if (actionType === 'step') {
        if (!trackingForm.stepTitle || !trackingForm.stepDescription) {
          setIsSubmitting(false);
          alert('Please fill in both step title and description');
          return;
        }
        
        // Use FormData if file is attached
        if (trackingForm.stepFile) {
          const formData = new FormData();
          formData.append('title', trackingForm.stepTitle);
          formData.append('description', trackingForm.stepDescription);
          formData.append('attachment', trackingForm.stepFile);
          
          await apiService.addTrackingStepWithFile(
            selectedTrackingDocument.id, 
            formData
          );
        } else {
          await apiService.addTrackingStep(
            selectedTrackingDocument.id, 
            trackingForm.stepTitle, 
            trackingForm.stepDescription
          );
        }
      } else if (actionType === 'result') {
        if (!trackingForm.resultStatus) {
          setIsSubmitting(false);
          alert('Please select a result status');
          return;
        }
        if (!trackingForm.resultFile) {
          setIsSubmitting(false);
          alert('Please upload a receiving copy file (image or PDF)');
          return;
        }
        if (trackingForm.resultStatus === 'Returned with Comments' && !trackingForm.resultComment.trim()) {
          setIsSubmitting(false);
          alert('Please add comments for "Returned with Comments" status');
          return;
        }
        
        // Always use FormData (file is required)
        const formData = new FormData();
        formData.append('status', trackingForm.resultStatus);
        formData.append('comment', trackingForm.resultComment);
        formData.append('attachment', trackingForm.resultFile);
        
        await apiService.updateResultStatusWithFile(
          selectedTrackingDocument.id, 
          formData
        );
      }
      
      await handleTrackingUpdate();
      setActiveTrackingAction(null);
      setTrackingForm({
        receivingStatus: '',
        receivingComment: '',
        receivingCopyFile: null,
        stepTitle: '',
        stepDescription: '',
        stepFile: null,
        resultStatus: '',
        resultComment: '',
        resultFile: null
      });
    } catch (error) {
      const errorMessage = error.message || 'Failed to update tracking';
      
      // Check if it's a rate limit error
      if (errorMessage.includes('Request already in progress') || errorMessage.includes('429')) {
        alert('⏳ Please wait - your previous request is still being processed.');
      } else {
        alert('Failed to update tracking: ' + errorMessage);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper function to format markdown-like text
  const formatMarkdownText = (text) => {
    if (!text) return '';
    
    return text
      .replace(/^#{6}\s+(.*)$/gm, '<h6>$1</h6>')
      .replace(/^#{5}\s+(.*)$/gm, '<h5>$1</h5>')
      .replace(/^#{4}\s+(.*)$/gm, '<h4>$1</h4>')
      .replace(/^#{3}\s+(.*)$/gm, '<h3>$1</h3>')
      .replace(/^#{2}\s+(.*)$/gm, '<h2>$1</h2>')
      .replace(/^#{1}\s+(.*)$/gm, '<h1>$1</h1>')
      .replace(/\[([^\]]+)\]\(([^)]+)(?:\s+"([^"]*)")?\)/g, '<a href="$2" title="$3">$1</a>')
      .replace(/~~(.*?)~~/g, '<del>$1</del>')
      .replace(/(?<!\*)\b__([^_\n]+?)__(?!\*)/g, '<u>$1</u>')
      .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/(?<!\*)_([^_\n]+?)_(?!\*)/g, '<em>$1</em>')
      .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\n/g, '<br>');
  };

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
    
    setSelectedFiles(prev => [...prev, ...fileArray]);
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Modal handlers
  const openCreateModal = () => {
    setIsCreateModalOpen(true);
    setNewAnnouncement({ 
      title: '', 
      content: '', 
      attachments: [],
      scheduleType: 'immediate',
      scheduledDate: '',
      scheduledTime: '',
      isPinned: false
    });
    setSelectedFiles([]);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setNewAnnouncement({ 
      title: '', 
      content: '', 
      attachments: [],
      scheduleType: 'immediate',
      scheduledDate: '',
      scheduledTime: '',
      isPinned: false
    });
    setSelectedFiles([]);
  };

  const openEditModal = (announcement) => {
    setEditingAnnouncement({
      ...announcement,
      scheduleType: announcement.scheduleType || 'immediate',
      scheduledStartDate: announcement.scheduledStartDate || '',
      scheduledStartTime: announcement.scheduledStartTime || '',
      scheduledEndDate: announcement.scheduledEndDate || '',
      scheduledEndTime: announcement.scheduledEndTime || '',
      isPinned: announcement.isPinned || false
    });
    setIsEditModalOpen(true);
    setSelectedFiles([]);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingAnnouncement(null);
    setSelectedFiles([]);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      switch (activeSection) {
        case 'summary': {
          try {
            const statsResponse = await apiService.getSystemStats();
            if (statsResponse.success) {
              setSystemStats(statsResponse.data);
            }
          } catch (err) {
            console.error('Failed to load system stats:', err);
            setError('Failed to load system statistics');
          }
          break;
        }
        case 'documentSettings': {
          // Load categories
          setLoadingCategories(true);
          try {
            const categoriesResponse = await apiService.getCategories();
            if (categoriesResponse.success) {
              setCategories(categoriesResponse.data || []);
            }
          } catch (error) {
            console.error('Error loading categories:', error);
            setCategories([]);
          } finally {
            setLoadingCategories(false);
          }
          
          // Load departments
          setLoadingDepartments(true);
          try {
            const departmentsResponse = await apiService.getDepartments();
            if (departmentsResponse.success) {
              setDepartments(departmentsResponse.data || []);
            }
          } catch (error) {
            console.error('Error loading departments:', error);
            setDepartments([]);
          } finally {
            setLoadingDepartments(false);
          }
          
          // Load templates for access restrictions
          setLoadingTemplates(true);
          try {
            const templatesResponse = await templateAPI.getTemplates();
            setTemplates(templatesResponse.data || []);
          } catch (error) {
            console.error('Error loading templates:', error);
            setTemplates([]);
          } finally {
            setLoadingTemplates(false);
          }
          break;
        }
        case 'templates': {
          setLoadingTemplates(true);
          try {
            const templatesResponse = await templateAPI.getTemplates();
            setTemplates(templatesResponse.data || []);
            
            const autofillResponse = await templateAPI.getAutofillKeys();
            setAutofillKeys(autofillResponse.data || []);
          } catch (error) {
            console.error('Error loading templates:', error);
            setTemplates([]);
          } finally {
            setLoadingTemplates(false);
          }
          break;
        }
        case 'announcements': {
          try {
            if (apiService.getAnnouncements) {
              // Admin should see ALL announcements regardless of schedule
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
          try {
            if (apiService.getTrackingData) {
              await apiService.getTrackingData();
            }
          } catch {
            // ignore tracking data error
          }
          break;
        }
        case 'logs': {
          try {
            const filters = {
              level: logLevelFilter || (showErrorsOnly ? 'error' : undefined),
              limit: logLimit,
              userId: logUserFilter || undefined,
              startDate: logStartDate || undefined,
              endDate: logEndDate || undefined
            };
            const logsResponse = await apiService.getSystemLogs(filters);
            if (logsResponse.success && logsResponse.logs) {
              setSystemLogs(logsResponse.logs);
            } else {
              setSystemLogs([]);
            }
          } catch (err) {
            console.error('Failed to load system logs:', err);
            setError('Failed to load system logs');
            setSystemLogs([]);
          }
          break;
        }
      }
    } catch (err) {
      console.warn('Admin panel data loading error:', err);
    } finally {
      setLoading(false);
    }
  }, [activeSection, showErrorsOnly, logLevelFilter, logLimit, logUserFilter, logStartDate, logEndDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Fetch tracked documents when tracking section is active
  useEffect(() => {
    if (activeSection === 'tracking') {
      fetchTrackedDocuments();
    }
  }, [activeSection]);

  // Reload logs when filters change
  useEffect(() => {
    if (activeSection === 'logs') {
      const loadLogs = async () => {
        setLoading(true);
        setError('');
        try {
          const filters = {
            level: logLevelFilter || (showErrorsOnly ? 'error' : undefined),
            limit: logLimit,
            userId: logUserFilter || undefined,
            startDate: logStartDate || undefined,
            endDate: logEndDate || undefined
          };
          
          const logsResponse = await apiService.getSystemLogs(filters);
          if (logsResponse.success && logsResponse.logs) {
            setSystemLogs(logsResponse.logs);
          } else {
            setSystemLogs([]);
          }
        } catch (err) {
          console.error('Failed to load system logs:', err);
          // Check if it's a blocked request (ad blocker)
          if (err.message.includes('Failed to fetch') || err.message.includes('ERR_BLOCKED_BY_CLIENT')) {
            setError('⚠️ Unable to load logs. This may be blocked by an ad blocker or browser extension. Please disable it for this site or whitelist /api/logs endpoint.');
          } else {
            setError('Failed to load system logs: ' + err.message);
          }
          setSystemLogs([]);
        } finally {
          setLoading(false);
        }
      };
      loadLogs();
    }
  }, [showErrorsOnly, activeSection, logLevelFilter, logLimit, logUserFilter, logStartDate, logEndDate]);

  // Handler functions
  // Template access management functions
  const handleTemplateAccessClick = async (template) => {
    try {
      setSelectedTemplateForAccess(template);
      // Load current access data for this template
      const response = await apiService.getTemplateAccess(template.id);
      setTemplateAccessData({
        allowedDepartments: response.data?.allowedDepartments || []
      });
      setShowAccessModal(true);
    } catch (err) {
      console.error('Error loading template access:', err);
      setTemplateAccessData({ allowedDepartments: [] });
      setShowAccessModal(true);
    }
  };

  const handleToggleDepartmentAccess = (deptCode) => {
    setTemplateAccessData(prev => {
      const allowedDepartments = [...(prev.allowedDepartments || [])];
      const index = allowedDepartments.indexOf(deptCode);
      if (index > -1) {
        allowedDepartments.splice(index, 1);
      } else {
        allowedDepartments.push(deptCode);
      }
      return { ...prev, allowedDepartments };
    });
  };

  const handleSaveTemplateAccess = async () => {
    if (!selectedTemplateForAccess) return;
    try {
      await apiService.updateTemplateAccess(
        selectedTemplateForAccess.id,
        templateAccessData.allowedDepartments
      );
      
      // Update the templates state with the new allowedDepartments
      setTemplates(prevTemplates => 
        prevTemplates.map(template => 
          template.id === selectedTemplateForAccess.id 
            ? { ...template, allowedDepartments: templateAccessData.allowedDepartments }
            : template
        )
      );
      
      setShowAccessModal(false);
      setSelectedTemplateForAccess(null);
    } catch (err) {
      setError('Failed to save template access: ' + err.message);
    }
  };

  const handleCloseAccessModal = () => {
    setShowAccessModal(false);
    setSelectedTemplateForAccess(null);
    setTemplateAccessData({});
  };

  const saveAnnouncement = async (announcementData) => {
    // Prevent double-clicking with cooldown
    if (isSavingAnnouncement) {
      console.log('⏳ Save already in progress, ignoring duplicate request');
      return;
    }

    try {
      setIsSavingAnnouncement(true);
      
      if (editingAnnouncement) {
        const formData = new FormData();
        formData.append('announcementTitle', announcementData.title);
        formData.append('announcementContent', announcementData.content);
        formData.append('scheduleType', announcementData.scheduleType || 'immediate');
        formData.append('scheduledStartDate', announcementData.scheduledStartDate || '');
        formData.append('scheduledStartTime', announcementData.scheduledStartTime || '');
        formData.append('scheduledEndDate', announcementData.scheduledEndDate || '');
        formData.append('scheduledEndTime', announcementData.scheduledEndTime || '');
        formData.append('isPinned', announcementData.isPinned || false);
        
        if (editingAnnouncement.deletedFiles && editingAnnouncement.deletedFiles.length > 0) {
          formData.append('deletedFiles', JSON.stringify(editingAnnouncement.deletedFiles));
        }
        
        if (selectedFiles.length > 0) {
          selectedFiles.forEach((file) => {
            formData.append('attachments', file);
          });
        }
        
        await apiService.updateAnnouncement(editingAnnouncement.id, formData);
        setIsEditModalOpen(false);
      } else {
        const formData = new FormData();
        formData.append('announcementTitle', announcementData.title);
        formData.append('announcementContent', announcementData.content);
        formData.append('scheduleType', announcementData.scheduleType || 'immediate');
        formData.append('scheduledStartDate', announcementData.scheduledStartDate || '');
        formData.append('scheduledStartTime', announcementData.scheduledStartTime || '');
        formData.append('scheduledEndDate', announcementData.scheduledEndDate || '');
        formData.append('scheduledEndTime', announcementData.scheduledEndTime || '');
        formData.append('isPinned', announcementData.isPinned || false);
        
        selectedFiles.forEach((file) => {
          formData.append('attachments', file);
        });
        
        await apiService.createAnnouncement(formData);
        setIsCreateModalOpen(false);
      }
      await loadData();
      setNewAnnouncement({ 
        title: '', 
        content: '', 
        attachments: [],
        scheduleType: 'immediate',
        scheduledStartDate: '',
        scheduledStartTime: '',
        scheduledEndDate: '',
        scheduledEndTime: '',
        isPinned: false
      });
      setSelectedFiles([]);
      setEditingAnnouncement(null);
    } catch (err) {
      setError('Failed to save announcement: ' + err.message);
    } finally {
      // Reset the cooldown after 2 seconds to prevent accidental rapid clicks
      setTimeout(() => {
        setIsSavingAnnouncement(false);
      }, 2000);
    }
  };

  // Announcements cannot be deleted - only edited
  // const deleteAnnouncement = async (id) => {
  //   try {
  //     await apiService.deleteAnnouncement(id);
  //     await loadData();
  //   } catch (err) {
  //     setError('Failed to delete announcement: ' + err.message);
  //   }
  // };

  const handleViewUser = async (user) => {
    console.log('👁️ Viewing user details:', user);
    setSelectedUser(user);
    setIsUserModalOpen(true);
    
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
    }
  };

  const handleCloseUserModal = () => {
    setSelectedUser(null);
    setIsUserModalOpen(false);
  };

  const handleDeleteUser = async () => {
    try {
      const userToDelete = users[deletePopupIdx];
      await apiService.deleteUser(userToDelete.uid);
      
      setDeletePopupIdx(null);
      setShowDeleteToast(true);
      setTimeout(() => setShowDeleteToast(false), 2000);
      
      await loadData();
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Failed to delete user: ' + error.message);
    }
  };

  const handleRoleChange = async (e) => {
    try {
      const newRole = e.target.value;
      if (!newRole) return;
      
      const userToUpdate = users[rolePopupIdx];
      await apiService.updateUserRole(userToUpdate.uid, newRole);
      
      setRolePopupIdx(null);
      setShowRoleChangedToast(true);
      setTimeout(() => setShowRoleChangedToast(false), 2000);
      
      await loadData();
    } catch (error) {
      console.error('Error updating user role:', error);
      alert('Failed to update user role: ' + error.message);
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
            <div className={`w-[250px] py-[20px] px-[0] flex flex-col border-r border-r-solid rounded-t-l-[10px] ${
              isDarkMode 
                ? 'bg-[#1a1a1a] border-r-[#333]' 
                : 'bg-[#f7f7f7] border-r-[#e9ecef]'
            }`}>
              <h3 className={`text-center m-0 mb-[20px] py-[0] px-[20px] text-[18px] font-[600] ${
                isDarkMode ? 'text-gray-200' : 'text-[#495057]'
              }`}>
                Admin Controls
              </h3>
              <div className="flex flex-col gap-[5px]">
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'summary' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('summary')}
                >
                  <ion-icon name="analytics-outline"></ion-icon>
                  Summary
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'templates' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('templates')}
                >
                  <ion-icon name="document-outline"></ion-icon>
                  Templates
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'documentSettings' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('documentSettings')}
                >
                  <ion-icon name="settings-outline"></ion-icon>
                  Document Settings
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'announcements' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('announcements')}
                >
                  <ion-icon name="megaphone-outline"></ion-icon>
                  Announcements
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'users' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('users')}
                >
                  <ion-icon name="people-outline"></ion-icon>
                  Users
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'tracking' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('tracking')}
                >
                  <ion-icon name="location-outline"></ion-icon>
                  Tracking
                </button>
                <button 
                  className={`flex items-center justify-start px-[20px] py-[12px] gap-[0.5em] bg-transparent border-0 border-solid border-l-[3px] border-l-transparent cursor-pointer text-[14px] font-medium transition-all duration-300 ease rounded-none ${
                    activeSection === 'logs' 
                      ? isDarkMode
                        ? '!bg-[#ef535033] !text-[#ef5350] !border-l-[#ef5350] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
                        : '!bg-[#b71d1d38] !text-[#710117] !border-l-[#710117] font-[600] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : isDarkMode
                        ? 'text-gray-300 hover:bg-[#282828]'
                        : 'text-[#444444] hover:bg-[#e9ecef]'
                  }`}
                  onClick={() => setActiveSection('logs')}
                >
                  <ion-icon name="document-text-outline"></ion-icon>
                  System Logs
                </button>
              </div>
            </div>

            {/* Main Content Area */}
            <div className={`flex-1 p-[30px] overflow-y-auto ${isDarkMode ? 'bg-[#0d0d0d]' : 'bg-[#f7f7f7]'}`}>
              {error && (
                <div className={`${isDarkMode ? 'bg-[#ff000022] border-[#ff0000] text-[#ff6b6b]' : 'bg-[#ffebee] border-[#ef5350] text-[#c62828]'} border border-solid rounded-[8px] p-[16px] mb-[20px] flex items-center justify-between`}>
                  {error}
                  <button 
                    onClick={() => setError('')}
                    className={`${isDarkMode ? 'text-[#ff6b6b] hover:text-white' : 'text-[#c62828] hover:text-[#b71c1c]'} bg-transparent border-none text-[24px] cursor-pointer font-bold leading-none transition-colors duration-200`}
                  >
                    ×
                  </button>
                </div>
              )}

              {loading && (
                <div className={`${isDarkMode ? 'bg-[#1a1a1a] text-gray-200' : 'bg-white text-[#333]'} p-[40px] text-center rounded-[12px] shadow-[0_2px_8px_rgba(0,0,0,0.1)]`}>
                  Loading...
                </div>
              )}

              {/* Default State */}
              {!activeSection && (
                <div className={`${isDarkMode ? 'bg-[#1a1a1a] text-gray-200' : 'bg-white text-[#333]'} p-[60px] text-center rounded-[12px] shadow-[0_2px_8px_rgba(0,0,0,0.1)]`}>
                  <h2 className={`text-[32px] font-[700] mb-[16px] ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>Admin Dashboard</h2>
                  <p className={`text-[16px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Select an admin control from the sidebar to begin managing your application.</p>
                </div>
              )}

              {/* Summary Section */}
              {activeSection === 'summary' && (
                <div className={`flex flex-col h-full ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>
                  <div className={`p-[24px] ${isDarkMode ? 'bg-[linear-gradient(-35deg,#1a1a1a,#282828)] border-[#333]' : 'bg-[linear-gradient(-35deg,#710117,#a20021)] border-[#cfd4da]'} border-b-[1px] border-b-solid rounded-[20px] mb-[2em]`}>
                    <h2 className={`text-[2rem] font-[700] m-[0] mb-[8px] ${isDarkMode ? 'text-gray-200' : 'text-[#eee]'}`}>System Overview</h2>
                    <p className={`text-[1rem] m-[0] ${isDarkMode ? 'text-gray-300' : 'text-[#eee]'}`}>Monitor system statistics and recent activities</p>
                  </div>
                  
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(330px,1fr))] gap-[1em]">
                    {/* Users Stats Card */}
                    <div className={`${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-[linear-gradient(135deg,#f8f9fa0%,#ffffff_100%)] border-[rgba(113,1,23,0.2)]'} border border-solid rounded-[16px] p-[24px] transition-all duration-0.3s ease ${isDarkMode ? 'shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.5)]' : 'shadow-[0_4px_20px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_32px_rgba(113,1,23,0.2)]'} hover:-translate-y-[4px] ${isDarkMode ? 'hover:border-[#444]' : 'hover:border-[rgba(113,1,23,0.4)]'}`}>

                      <div className={`flex items-center gap-[1em] ${isDarkMode ? 'bg-[#282828] border-[#444]' : 'bg-[rgba(255,229,229)] border-[rgba(0,0,0,0.1)]'} mb-[20px] py-[1em] rounded-[10px] pl-[0.8em] border border-solid`}>

                        <div className="w-[50px] h-[50px] bg-[linear-gradient(-35deg,#710117,#a20021)] rounded-[12px] flex items-center justify-center text-white text-[24px]">
                          <ion-icon name="people-circle-outline"></ion-icon>
                        </div>
                        <h3 className={`text-[20px] font-[600] m-0 ${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'}`}>Users</h3>
                      </div>
                      <div className="flex flex-col gap-[12px]">
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Faculty Users:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.facultyUsers}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Admins:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.adminUsers}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Total Users:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalUsers}</span>
                        </div>
                      </div>
                    </div>

                    {/* System Stats Card */}
                    <div className={`${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-[linear-gradient(135deg,#f8f9fa0%,#ffffff_100%)] border-[rgba(113,1,23,0.2)]'} border border-solid rounded-[16px] p-[24px] transition-all duration-0.3s ease ${isDarkMode ? 'shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.5)]' : 'shadow-[0_4px_20px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_32px_rgba(113,1,23,0.2)]'} hover:-translate-y-[4px] ${isDarkMode ? 'hover:border-[#444]' : 'hover:border-[rgba(113,1,23,0.4)]'}`}>
                      <div className={`flex items-center gap-[1em] ${isDarkMode ? 'bg-[#282828] border-[#444]' : 'bg-[rgba(255,229,229)] border-[rgba(0,0,0,0.1)]'} mb-[20px] py-[1em] rounded-[10px] pl-[0.8em] border border-solid`}>
                        <div className="w-[50px] h-[50px] bg-[linear-gradient(-35deg,#710117,#a20021)] rounded-[12px] flex items-center justify-center text-white text-[24px]">
                          <ion-icon name="server-outline"></ion-icon>
                        </div>
                        <h3 className={`text-[20px] font-[600] m-0 ${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'}`}>System</h3>
                      </div>
                      <div className="flex flex-col gap-[12px]">
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Total Documents:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalDocuments}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Tracked Documents:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalTrackedDocuments}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Actions Today:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.recentActions || 0}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Errors Today:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#d32f2f]'}`}>{systemStats.errorsToday || 0}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Total Errors:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#d32f2f]'}`}>{systemStats.totalErrors || 0}</span>
                        </div>
                      </div>
                    </div>

                    {/* Content Stats Card */}
                    <div className={`${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-[linear-gradient(135deg,#f8f9fa0%,#ffffff_100%)] border-[rgba(113,1,23,0.2)]'} border border-solid rounded-[16px] p-[24px] transition-all duration-0.3s ease ${isDarkMode ? 'shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.5)]' : 'shadow-[0_4px_20px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_32px_rgba(113,1,23,0.2)]'} hover:-translate-y-[4px] ${isDarkMode ? 'hover:border-[#444]' : 'hover:border-[rgba(113,1,23,0.4)]'}`}>
                      <div className={`flex items-center gap-[1em] ${isDarkMode ? 'bg-[#282828] border-[#444]' : 'bg-[rgba(255,229,229)] border-[rgba(0,0,0,0.1)]'} mb-[20px] py-[1em] rounded-[10px] pl-[0.8em] border border-solid`}>
                        <div className="w-[50px] h-[50px] bg-[linear-gradient(-35deg,#710117,#a20021)] rounded-[12px] flex items-center justify-center text-white text-[24px]">
                          <ion-icon name="folder-outline"></ion-icon>
                        </div>
                        <h3 className={`text-[20px] font-[600] m-0 ${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'}`}>Content</h3>
                      </div>
                      <div className="flex flex-col gap-[12px]">
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Templates:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalTemplates || 0}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Categories:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalCategories || 0}</span>
                        </div>
                        <div className={`flex flex-col items-center text-center p-[1em] max-h-[130px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'} rounded-[8px] ${isDarkMode ? 'shadow-[0_2px_4px_rgba(0,0,0,0.4)]' : 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} min-w-[100px]`}>
                          <span className={`text-[0.7rem] font-[500] uppercase ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Departments:</span>
                          <span className={`text-[18px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>{systemStats.totalDepartments || 0}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions Card */}
                    <div className={`${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-[linear-gradient(135deg,#f8f9fa0%,#ffffff_100%)] border-[rgba(113,1,23,0.2)]'} border border-solid rounded-[16px] p-[24px] transition-all duration-0.3s ease ${isDarkMode ? 'shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.5)]' : 'shadow-[0_4px_20px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_32px_rgba(113,1,23,0.2)]'} hover:-translate-y-[4px] ${isDarkMode ? 'hover:border-[#444]' : 'hover:border-[rgba(113,1,23,0.4)]'}`}>
                      <div className={`flex items-center gap-[1em] ${isDarkMode ? 'bg-[#282828] border-[#444]' : 'bg-[rgba(255,229,229)] border-[rgba(0,0,0,0.1)]'} mb-[20px] py-[1em] rounded-[10px] pl-[0.8em] border border-solid`}>
                        <div className="w-[50px] h-[50px] bg-[linear-gradient(-35deg,#710117,#a20021)] rounded-[12px] flex items-center justify-center text-white text-[24px]">
                          <ion-icon name="settings-outline"></ion-icon>
                        </div>
                        <h3 className={`text-[20px] font-[600] m-0 ${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'}`}>Quick Actions</h3>
                      </div>
                      <div className="flex flex-col gap-[12px]">
                        <button className={`${isDarkMode ? 'bg-[#2a2a2a] text-[#ef5350] border-[#ef5350] hover:bg-[#ef535022]' : 'bg-[#7101012f] text-[#710117] border-[#710117] hover:bg-[#710117] hover:text-white'} px-[2em] py-[0.7em] border-[1.2px] border-solid gap-[0.5em] w-full rounded-[8px] text-[0.95rem] font-medium cursor-pointer flex items-center justify-center transition-all duration-200 ease`} onClick={() => setActiveSection('users')}>
                          <ion-icon name="people-outline"></ion-icon>
                          Manage Users
                        </button>
                        <button className={`${isDarkMode ? 'bg-[#2a2a2a] text-[#ef5350] border-[#ef5350] hover:bg-[#ef535022]' : 'bg-[#7101012f] text-[#710117] border-[#710117] hover:bg-[#710117] hover:text-white'} px-[2em] py-[0.7em] border-[1.2px] border-solid gap-[0.5em] w-full rounded-[8px] text-[0.95rem] font-medium cursor-pointer flex items-center justify-center transition-all duration-200 ease`} onClick={() => setActiveSection('logs')}>
                          <ion-icon name="document-text-outline"></ion-icon>
                          View Logs
                        </button>
                        <button className={`${isDarkMode ? 'bg-[#2a2a2a] text-[#ef5350] border-[#ef5350] hover:bg-[#ef535022]' : 'bg-[#7101012f] text-[#710117] border-[#710117] hover:bg-[#710117] hover:text-white'} px-[2em] py-[0.7em] border-[1.2px] border-solid gap-[0.5em] w-full rounded-[8px] text-[0.95rem] font-medium cursor-pointer flex items-center justify-center transition-all duration-200 ease`} onClick={() => setActiveSection('tracking')}>
                          <ion-icon name="location-outline"></ion-icon>
                          Track Documents
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Templates Section */}
              {activeSection === 'templates' && (
                <div className="templates-section">
                  {templateView === 'list' && (
                    <>
                      <div className="flex flex-col gap-[1em]">
                        <div className="templates-header-content">
                          <div>
                            <h2 className={`text-[1.9em] font-[700] ${isDarkMode ? "!text-white" : "!text-[#27282c]"}`}>Document Templates</h2>
                            <p>Create and manage dynamic document templates from PDF files</p>
                          </div>
                          <div className="templates-header-actions">
                            <div className="view-toggle">
                              <button 
                                className={`view-btn ${templateDisplayMode === 'list' ? 'active' : ''}`}
                                onClick={() => setTemplateDisplayMode('list')}
                                title="List View"
                              >
                                <ion-icon name="list-outline"></ion-icon>
                              </button>
                              <button 
                                className={`view-btn ${templateDisplayMode === 'grid' ? 'active' : ''}`}
                                onClick={() => setTemplateDisplayMode('grid')}
                                title="Grid View"
                              >
                                <ion-icon name="grid-outline"></ion-icon>
                              </button>
                            </div>
                            <button 
                              className="btn btn-primary"
                              onClick={() => setTemplateView('upload')}
                            >
                              <span className="btn-icon">📄</span>
                              Upload New Template
                            </button>
                          </div>
                        </div>
                      </div>
                      
                      {/* Template Search Bar */}
                      <div className="search-bar-container">
                        <input
                          type="text"
                          placeholder="Search templates by name or description..."
                          value={templateSearchTerm}
                          onChange={(e) => setTemplateSearchTerm(e.target.value)}
                          className="search-input"
                        />
                        {templateSearchTerm && (
                          <button 
                            onClick={() => setTemplateSearchTerm('')}
                            className="clear-search-btn"
                          >
                            <ion-icon name="close-outline"></ion-icon>
                          </button>
                        )}
                      </div>
                      
                      <TemplateList
                        displayMode={templateDisplayMode}
                        searchTerm={templateSearchTerm}
                        templates={templates}
                        onEditTemplate={(template) => {
                          setSelectedTemplate(template);
                          setTemplateView('edit');
                        }}
                        onDeactivateTemplate={async (templateId) => {
                          if (!window.confirm('Deactivate this template?')) return;
                          try {
                            await templateAPI.deactivateTemplate(templateId);
                            setTemplates(prev => prev.map(t => 
                              t.id === templateId ? { ...t, isActive: false } : t
                            ));
                          } catch (error) {
                            setError('Failed to deactivate template: ' + error.message);
                          }
                        }}
                        onNavigateToUpload={() => setTemplateView('upload')}
                        onUploadNewVersion={async (templateId) => {
                          const template = templates.find(t => t.id === templateId);
                          if (!template) return;

                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.docx';
                          
                          input.onchange = async (e) => {
                            const file = e.target.files[0];
                            if (!file || !file.name.endsWith('.docx')) {
                              setError('Please select a DOCX file');
                              return;
                            }

                            try {
                              setLoading(true);
                              const response = await templateAPI.uploadNewVersion(templateId, file);
                              
                              if (response.success) {
                                setTemplates(prev => prev.map(t => 
                                  t.id === templateId ? response.data : t
                                ));
                                alert(`✅ New version uploaded successfully! Now on version ${response.data.version}`);
                              }
                            } catch (error) {
                              setError('Failed to upload new version: ' + error.message);
                            } finally {
                              setLoading(false);
                            }
                          };
                          input.click();
                        }}
                        loading={loading}
                      />
                    </>
                  )}

                  {templateView === 'upload' && (
                    <>
                      <div className="flex flex-col gap-[1em]">
                        <h2 className={`text-[1.9em] font-[700] ${isDarkMode ? "!text-white" : "!text-[#27282c]"}`}>Upload New Template</h2>
                        <button 
                          className={`py-[12px] px-[24px] border-none rounded-[8px] font-semibold cursor-pointer transition-all duration-300 ease-in-out inline-flex items-center gap-[8px] no-underline bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] max-w-[230px] hover:bg-[linear-gradient(135deg,#f5c6cb,#f1b0b7)]`}
                          onClick={() => setTemplateView('list')}
                        >
                          <span className="btn-icon">←</span>
                          Back to Templates
                        </button>
                      </div>
                      <TemplateUploadWizard
                        onTemplateUploaded={(template) => {
                          setTemplates(prev => [template, ...prev]);
                          setSelectedTemplate(template);
                          setTemplateView('edit');
                        }}
                        onCancel={() => setTemplateView('list')}
                        autofillKeys={autofillKeys}
                      />
                    </>
                  )}

                  {templateView === 'edit' && selectedTemplate && (
                    <>
                      <div className="flex flex-col gap-[1em]">
                        <h2 className='text-[2em] font-[400] text-[#a81818]'>Edit Template: {selectedTemplate.name}</h2>
                        <button 
                          className={`py-[12px] px-[24px] border-none rounded-[8px] font-semibold cursor-pointer transition-all duration-300 ease-in-out inline-flex items-center gap-[8px] no-underline bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] max-w-[230px] hover:bg-[linear-gradient(135deg,#f5c6cb,#f1b0b7)]`}
                          onClick={() => setTemplateView('list')}
                        >
                          <span className="btn-icon">←</span>
                          Back to Templates
                        </button>
                      </div>
                      <TemplateEditor
                        template={selectedTemplate}
                        autofillKeys={autofillKeys}
                        onTemplateUpdated={(updatedTemplate) => {
                          setTemplates(prev => prev.map(t => 
                            t.id === updatedTemplate.id ? updatedTemplate : t
                          ));
                          setSelectedTemplate(updatedTemplate);
                        }}
                        onTemplateSaved={(savedTemplate) => {
                          setTemplates(prev => prev.map(t => 
                            t.id === savedTemplate.id ? savedTemplate : t
                          ));
                          setSelectedTemplate(savedTemplate);
                        }}
                        onCancel={() => setTemplateView('list')}
                      />
                    </>
                  )}
                </div>
              )}

              {/* Document Settings Section */}
              {activeSection === 'documentSettings' && (
                <div className="document-settings-section">
                  <h2 className={`text-[1.9em] font-[700]  ${isDarkMode ? "!text-white" : "!text-[#27282c]"}`}>Document Settings</h2>
                  <p>Manage categories, departments, and access restrictions</p>
                  
                  <div className={`flex bg-[#f7f7f7] my-[1.5em] mx-auto shadow-[0_1px_6px_rgba(0,0,0,0.04)]`}>
                    <button 
                      className={`flex-1 py-[12px] px-[20px] cursor-pointer text-[14px] font-[500] text-[#5d6368] transition-all duration-300 ease-in-out border-b-[5px] border-b-transparent ${activeSubSection === 'categories' ? '!text-[#ce2c2c] !border-b-[#710117] bg-[rgba(255,77,77,0.15)]' : ''} ${isDarkMode ? "!bg-[rgba(0,0,0,0.8)] !text-[#ffffff]" : "bg-[rgba(0,0,0,0.01)]"}`}
                      onClick={() => setActiveSubSection('categories')}
                    >
                      Categories
                    </button>
                    <button 
                      className={`flex-1 py-[12px] px-[20px] cursor-pointer text-[14px] font-[500] text-[#5d6368] transition-all duration-300 ease-in-out border-b-[5px] border-b-transparent ${activeSubSection === 'departments' ? '!text-[#ce2c2c] !border-b-[#710117] bg-[rgba(255,77,77,0.15)]' : ''} ${isDarkMode ? "!bg-[rgba(0,0,0,0.8)] !text-[#ffffff]" : "bg-[rgba(0,0,0,0.01)]"}`}
                      onClick={() => setActiveSubSection('departments')}
                    >
                      Departments
                    </button>
                    <button 
                      className={`flex-1 py-[12px] px-[20px] cursor-pointer text-[14px] font-[500] text-[#5d6368] transition-all duration-300 ease-in-out border-b-[5px] border-b-transparent ${activeSubSection === 'restrictions' ? '!text-[#ce2c2c] !border-b-[#710117] bg-[rgba(255,77,77,0.15)]' : ''} ${isDarkMode ? "!bg-[rgba(0,0,0,0.8)] !text-[#ffffff]" : "bg-[rgba(0,0,0,0.01)]"}`}
                      onClick={() => setActiveSubSection('restrictions')}
                    >
                      Access Restrictions
                    </button>
                  </div>

                  {/* Categories Sub-section */}
                  {activeSubSection === 'categories' && (
                    <div className={`grid grid-cols-2 gap-x-[2em]`}>
                      <div className={`col-span-2 bg-[#88001b] py-[1.2em] px-[1.5em] rounded-[8px]`}>
                        <h3 className={`text-[#ffffff] text-[1.3rem] font-[600]`}>Document Categories</h3>
                        <p className={`text-[#dddddd] text-[0.9rem] font-[400]`}>Create and manage categories for templates</p>
                      </div>
                      
                      {loadingCategories ? (
                        <div className="loading-container">
                          <div className="spinner"></div>
                          <p>Loading categories...</p>
                        </div>
                      ) : (
                        <>
                          <div className={`mt-[2em]`}>
                            <h4 className={`text-[#1a1a1a] text-[1.1rem] font-[600] ${isDarkMode ? "text-white !font-[500]" : ""}`}>{editingCategoryId ? 'Edit Category' : 'Add New Category'}</h4>
                            <div className={`mb-[20px]`}>
                              <label className={`block text-[#2c3e50] font-[500] mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-[#eeeeee] !font-[400]" : ""}`}>Category Name *</label>
                              <input
                                className={`!w-full !outline-none text-[#222222] ![border:2px_solid_rgba(0,0,0,0.2)] !p-[1em] !rounded-[8px] !text-[0.9rem] !font-[500] !transition-all !duration-200 !ease hover:!border-[#be1616] focus:!border-[#be1616] !shadow-none ${isDarkMode ? "![border:2px_solid_rgba(255,255,255,0.2)] !text-[#ffffff]" : ""}`}
                                type="text"
                                placeholder="e.g., Academic Documents"
                                value={categoryForm.name}
                                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                              />
                            </div>
                            <div className={`mb-[20px]`}>
                              <label className={`block text-[#2c3e50] font-[500] mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-[#eeeeee] !font-[400]" : ""}`}>Description</label>
                              <textarea
                                 className={`!w-full !outline-none  text-[#222222] ![border:2px_solid_rgba(0,0,0,0.2)] !p-[1em] !rounded-[8px] !text-[0.9rem] !font-[500] !transition-all !duration-200 !ease hover:!border-[#be1616] focus:!border-[#be1616] !shadow-none ${isDarkMode ? "![border:2px_solid_rgba(255,255,255,0.2)] !text-[#ffffff]" : ""}`}
                                placeholder="Brief description of this category"
                                value={categoryForm.description}
                                onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                                rows="3"
                              />
                            </div>
                            <div className="form-actions">
                              <button
                                className={`!bg-[linear-gradient(-35deg,#710117,#a20021)] !text-white !border-none !py-[15px] !px-[20px] !rounded-[8px] !text-[0.9rem] !font-[500] !cursor-pointer !transition-all !duration-200 !ease-in-out !flex-1 !shadow-[0_8px_16px_rgba(162,0,33,0.3)] hover:brightness-110 hover:shadow-[0_10px_20px_rgba(162,0,33,0.4)]`}
                                onClick={async () => {
                                  if (!categoryForm.name.trim()) {
                                    setCategoryToastMessage('Category name is required');
                                    setShowCategoryErrorToast(true);
                                    setTimeout(() => setShowCategoryErrorToast(false), 3000);
                                    return;
                                  }
                                  try {
                                    if (editingCategoryId) {
                                      await apiService.updateCategory(
                                        editingCategoryId,
                                        categoryForm.name,
                                        categoryForm.description
                                      );
                                      setCategoryToastMessage('Category updated successfully!');
                                      setEditingCategoryId(null);
                                    } else {
                                      await apiService.createCategory(categoryForm.name, categoryForm.description);
                                      setCategoryToastMessage('Category added successfully!');
                                    }
                                    setCategoryForm({ name: '', description: '' });
                                    // Reload categories
                                    const response = await apiService.getCategories();
                                    if (response.success) setCategories(response.data || []);

                                    // Show success toast
                                    setShowCategorySuccessToast(true);
                                    setTimeout(() => setShowCategorySuccessToast(false), 3000);
                                  } catch (error) {
                                    setCategoryToastMessage('Failed to save category: ' + error.message);
                                    setShowCategoryErrorToast(true);
                                    setTimeout(() => setShowCategoryErrorToast(false), 3000);
                                  }
                                }}
                              >
                                {editingCategoryId ? 'Update Category' : 'Add Category'}
                              </button>
                              {editingCategoryId && (
                                <button
                                  className={`bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] border border-[#f1aeb5] rounded-[10px] cursor-pointer text-[14px] font-[600] transition-all duration-300 ease-in-out py-[12px] px-[24px] hover:brightness-90`}
                                  onClick={() => {
                                    setEditingCategoryId(null);
                                    setCategoryForm({ name: '', description: '' });
                                  }}
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>

                          <div className={`flex flex-col gap-[20px] mt-[1em]`}>
                            <h4 className={`text-[1.4rem] mt-[1em] !font-[500]`}>Existing Categories</h4>
                            {categories.length === 0 ? (
                              <p className="empty-state">No categories yet. Add your first category above.</p>
                            ) : (
                              <div className={`flex flex-col gap-[0.8em]`}>
                                {categories.map((category) => (
                                  <div key={category.id} className={`bg-[rgba(0,0,0,0.03)] border border-[rgba(255,255,255,0.2)] rounded-[8px] w-full p-[20px] shadow-[0_1px_4px_rgba(0,0,0,0.4)] ${isDarkMode ? "!bg-[#303030] !shadow-[0_1px_4px_rgba(255,255,255,0.4)] !border-[rgba(0,0,0,0.2)]" : ""}`}>
                                    <div className={`flex justify-between items-center mb-[16px] bg-[#fab508] rounded-[7px] py-[16px] px-[20px]`}>
                                      <h5 className={`m-[0] text-[222] text-[1.2rem] ${isDarkMode ? "!text-[#222222]" : ""}`}>{category.name}</h5>
                                      <div className={`flex gap-[0.3em]`}>
                                        <button
                                          className={`cursor-pointer border-none outline-none text-[0.9rem] p-[0.3em] rounded-[6px] hover:bg-[rgba(0,0,0,0.1)]`}
                                          onClick={() => {
                                            setEditingCategoryId(category.id);
                                            setCategoryForm({
                                              name: category.name,
                                              description: category.description || '',
                                            });
                                          }}
                                          title="Edit"
                                        >
                                          ✏️
                                        </button>
                                        <button
                                          className={`cursor-pointer border-none outline-none text-[0.9rem] p-[0.3em] rounded-[6px] hover:bg-[rgba(0,0,0,0.1)]`}
                                          onClick={async () => {
                                            if (window.confirm(`Delete category "${category.name}"?`)) {
                                              try {
                                                await apiService.deleteCategory(category.id);
                                                const response = await apiService.getCategories();
                                                if (response.success) setCategories(response.data || []);

                                                // Show success toast
                                                setCategoryToastMessage('Category deleted successfully!');
                                                setShowCategoryDeleteToast(true);
                                                setTimeout(() => setShowCategoryDeleteToast(false), 3000);
                                              } catch (error) {
                                                setCategoryToastMessage('Failed to delete category: ' + error.message);
                                                setShowCategoryErrorToast(true);
                                                setTimeout(() => setShowCategoryErrorToast(false), 3000);
                                              }
                                            }
                                          }}
                                          title="Delete"
                                        >
                                          🗑️
                                        </button>
                                      </div>
                                    </div>
                                    {category.description && (
                                      <p className={`text-black px-[1rem] pb-[1.5rem] break-words border-b border-[rgba(0,0,0,0.2)] ${isDarkMode ? "!text-[#dddddd] border-[rgba(255,255,255,0.2)]" : ""}`}>{category.description}</p>
                                    )}
                                    <small className={`block mt-[1rem] !text-[#353535] pl-[0.5em] ${isDarkMode ? "!text-[#dddddd]" : ""}`}>
                                      Created: {new Date(category.createdAt).toLocaleDateString()}
                                    </small>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Departments Sub-section */}
                  {activeSubSection === 'departments' && (
                    <div className={`grid grid-cols-2 gap-x-[2em]`}>
                      <div className={`col-span-2 bg-[#88001b] py-[1.2em] px-[1.5em] rounded-[8px]`}>
                        <h3 className={`text-[#ffffff] text-[1.3rem] font-[600]`}>Departments</h3>
                        <p className={`text-[#dddddd] text-[0.9rem] font-[400]`}>Create and manage departments for user profiles</p>
                      </div>
                      
                      {loadingDepartments ? (
                        <div className="loading-container">
                          <div className="spinner"></div>
                          <p>Loading departments...</p>
                        </div>
                      ) : (
                        <>
                          <div className={`mt-[2em]`}>
                            <h4 className={`text-[#1a1a1a] text-[1.1rem] font-[600] ${isDarkMode ? "text-white !font-[500]" : ""}`}>{editingDepartmentId ? 'Edit Department' : 'Add New Department'}</h4>
                            <div className={`mb-[20px]`}>
                              <label className={`block text-[#2c3e50] font-[500] mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-[#eeeeee] !font-[400]" : ""}`}>Department Code *</label>
                              <input
                                className={`!w-full !outline-none text-[#222222] ![border:2px_solid_rgba(0,0,0,0.2)] !p-[1em] !rounded-[8px] !text-[0.9rem] !font-[500] !transition-all !duration-200 !ease hover:!border-[#be1616] focus:!border-[#be1616] !shadow-none ${isDarkMode ? "![border:2px_solid_rgba(255,255,255,0.2)] !text-[#ffffff]" : ""}`}
                                type="text"
                                placeholder="e.g., CICT"
                                value={departmentForm.code}
                                onChange={(e) => setDepartmentForm({...departmentForm, code: e.target.value.toUpperCase()})}
                                maxLength="10"
                              />
                            </div>
                            <div className={`mb-[20px]`}>
                              <label className={`block text-[#2c3e50] font-[500] mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-[#eeeeee] !font-[400]" : ""}`}>Department Name *</label>
                              <input
                                className={`!w-full !outline-none text-[#222222] ![border:2px_solid_rgba(0,0,0,0.2)] !p-[1em] !rounded-[8px] !text-[0.9rem] !font-[500] !transition-all !duration-200 !ease hover:!border-[#be1616] focus:!border-[#be1616] !shadow-none ${isDarkMode ? "![border:2px_solid_rgba(255,255,255,0.2)] !text-[#ffffff]" : ""}`}
                                type="text"
                                placeholder="e.g., College of Information and Communications Technology"
                                value={departmentForm.name}
                                onChange={(e) => setDepartmentForm({...departmentForm, name: e.target.value})}
                              />
                            </div>
                            <div className={`mb-[20px]`}>
                              <label className={`block text-[#2c3e50] font-[500] mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-[#eeeeee] !font-[400]" : ""}`}>Description</label>
                              <textarea
                                className={`!w-full !outline-none text-[#222222] ![border:2px_solid_rgba(0,0,0,0.2)] !p-[1em] !rounded-[8px] !text-[0.9rem] !font-[500] !transition-all !duration-200 !ease hover:!border-[#be1616] focus:!border-[#be1616] !shadow-none ${isDarkMode ? "![border:2px_solid_rgba(255,255,255,0.2)] !text-[#ffffff]" : ""}`}
                                placeholder="Brief description of this department"
                                value={departmentForm.description}
                                onChange={(e) => setDepartmentForm({...departmentForm, description: e.target.value})}
                                rows="3"
                          />
                        </div>
                        <div className="form-actions">
                          <button 
                            className={`!bg-[linear-gradient(-35deg,#710117,#a20021)] !text-white !border-none !py-[15px] !px-[20px] !rounded-[8px] !text-[0.9rem] !font-[500] !cursor-pointer !transition-all !duration-200 !ease-in-out !flex-1 !shadow-[0_8px_16px_rgba(162,0,33,0.3)] hover:brightness-110 hover:shadow-[0_10px_20px_rgba(162,0,33,0.4)]`}
                            onClick={async () => {
                              if (!departmentForm.code.trim() || !departmentForm.name.trim()) {
                                setDepartmentToastMessage('Department code and name are required');
                                setShowDepartmentErrorToast(true);
                                setTimeout(() => setShowDepartmentErrorToast(false), 3000);
                                return;
                              }
                              try {
                                if (editingDepartmentId) {
                                  await apiService.updateDepartment(editingDepartmentId, departmentForm.code, departmentForm.name, departmentForm.description);
                                  setDepartmentToastMessage('Department updated successfully!');
                                  setEditingDepartmentId(null);
                                } else {
                                  await apiService.createDepartment(departmentForm.code, departmentForm.name, departmentForm.description);
                                  setDepartmentToastMessage('Department added successfully!');
                                }
                                setDepartmentForm({ code: '', name: '', description: '' });
                                // Reload departments
                                const response = await apiService.getDepartments();
                                if (response.success) setDepartments(response.data || []);
                                
                                // Show success toast
                                setShowDepartmentSuccessToast(true);
                                setTimeout(() => setShowDepartmentSuccessToast(false), 3000);
                              } catch (error) {
                                setDepartmentToastMessage('Failed to save department: ' + error.message);
                                setShowDepartmentErrorToast(true);
                                setTimeout(() => setShowDepartmentErrorToast(false), 3000);
                              }
                            }}
                          >
                            {editingDepartmentId ? 'Update Department' : 'Add Department'}
                          </button>
                          {editingDepartmentId && (
                            <button 
                            className={`bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] border border-[#f1aeb5] rounded-[10px] cursor-pointer text-[14px] font-[600] transition-all duration-300 ease-in-out py-[12px] px-[24px] hover:brightness-90`}
                              onClick={() => {
                                setEditingDepartmentId(null);
                                setDepartmentForm({ code: '', name: '', description: '' });
                              }}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      <div className={`flex flex-col gap-[20px] mt-[1em]`}>
                        <h4 className={`text-[1.4rem] mt-[1em] !font-[500]`}>Existing Departments</h4>
                        {departments.length === 0 ? (
                          <p className="empty-state">No departments yet. Add your first department above.</p>
                        ) : (
                          <div className={`flex flex-col gap-[0.8em]`}>
                            {departments.map(dept => (
                              <div key={dept.id} className={`bg-[rgba(0,0,0,0.03)] border border-[rgba(255,255,255,0.2)] rounded-[8px] w-full p-[20px] shadow-[0_1px_4px_rgba(0,0,0,0.4)] ${isDarkMode ? "!bg-[#303030] !shadow-[0_1px_4px_rgba(255,255,255,0.4)] !border-[rgba(0,0,0,0.2)]" : ""}`}>
                                <div className={`flex justify-between items-center mb-[16px] bg-[#fab508] rounded-[7px] py-[16px] px-[20px]`}>
                                  <h5 className={`m-[0] text-[222] text-[1.2rem] ${isDarkMode ? "!text-[#222222]" : ""}`}><span className="dept-code">{dept.code}</span> {dept.name}</h5>
                                  <div className={`flex gap-[0.3em]`}>
                                    <button 
                                      className={`cursor-pointer border-none outline-none text-[0.9rem] p-[0.3em] rounded-[6px] hover:bg-[rgba(0,0,0,0.1)]`}
                                      onClick={() => {
                                        setEditingDepartmentId(dept.id);
                                        setDepartmentForm({ 
                                          code: dept.code, 
                                          name: dept.name, 
                                          description: dept.description || '' 
                                        });
                                      }}
                                      title="Edit"
                                    >
                                      ✏️
                                    </button>
                                    <button 
                                      className={`cursor-pointer border-none outline-none text-[0.9rem] p-[0.3em] rounded-[6px] hover:bg-[rgba(0,0,0,0.1)]`}
                                      onClick={async () => {
                                        if (window.confirm(`Delete department "${dept.name}"? This may affect user profiles.`)) {
                                          try {
                                            await apiService.deleteDepartment(dept.id);
                                            const response = await apiService.getDepartments();
                                            if (response.success) setDepartments(response.data || []);
                                            
                                            // Show success toast
                                            setDepartmentToastMessage('Department deleted successfully!');
                                            setShowDepartmentDeleteToast(true);
                                            setTimeout(() => setShowDepartmentDeleteToast(false), 3000);
                                          } catch (error) {
                                            setDepartmentToastMessage('Failed to delete department: ' + error.message);
                                            setShowDepartmentErrorToast(true);
                                            setTimeout(() => setShowDepartmentErrorToast(false), 3000);
                                          }
                                        }
                                      }}
                                      title="Delete"
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </div>
                                {dept.description && (
                                  <p className={`text-black px-[1rem] pb-[1.5rem] break-words border-b border-[rgba(0,0,0,0.2)] ${isDarkMode ? "!text-[#dddddd] border-[rgba(255,255,255,0.2)]" : ""}`}>{dept.description}</p>
                                )}
                                <small className={`block mt-[1rem] !text-[#353535] pl-[0.5em] ${isDarkMode ? "!text-[#dddddd]" : ""}`}>
                                  Created: {new Date(dept.createdAt).toLocaleDateString()}
                                </small>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Access Restrictions Sub-section */}
                  {activeSubSection === 'restrictions' && (
                    <div className={`p-[1.5em] border border-[rgba(0,0,0,0.02)] bg-[rgba(0,0,0,0.05)] rounded-[8px] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
                      <div className={`bg-[#88001b] py-[1.2em] px-[1.5em] rounded-[8px]`}>
                        <h3 className={`text-[#ffffff] text-[1.3rem] font-[500]`}>Template Access Restrictions</h3>
                        <p className={`text-[#dddddd] text-[1rem] font-[400] !mb-[0]`}>Control which departments can access each template</p>
                      </div>
                      {loadingTemplates ? (
                        <div className="loading-container">
                          <div className="spinner"></div>
                          <p>Loading templates...</p>
                        </div>
                      ) : templates.length === 0 ? (
                        <p className="empty-state">No templates found. Please upload templates first.</p>
                      ) : (
                        <div className={`grid grid-cols-[repeat(auto-fill,minmax(400px,1fr))] gap-[20px] mt-[20px]`}>
                          {templates.map(template => {
                            // Get the department codes for this template
                            const allowedDeptCodes = template.allowedDepartments || [];
                            
                            // Filter to only include departments that still exist
                            const validDeptCodes = allowedDeptCodes.filter(code => 
                              departments.some(d => d.code === code)
                            );
                            
                            // Get full names for tooltip (only for valid departments)
                            const allowedDeptNames = validDeptCodes
                              .map(code => {
                                const dept = departments.find(d => d.code === code);
                                return dept ? `${dept.code} - ${dept.name}` : null;
                              })
                              .filter(Boolean);
                            
                            const accessText = validDeptCodes.length === 0 
                              ? 'No departments' 
                              : validDeptCodes.length === departments.length
                              ? 'All departments'
                              : validDeptCodes.length > 3
                              ? `${validDeptCodes.slice(0, 3).join(', ')} +${validDeptCodes.length - 3} more`
                              : validDeptCodes.join(', ');

                            return (
                            <div key={template.id} className={`bg-[#ffffff] border border-[rgba(0,0,0,0.2)] rounded-[8px] p-[20px] flex flex-col justify-between gap-[15px] transition-transform duration-300 ease-in-out ${isDarkMode ? "!bg-[#222222] border-[rgba(255,255,255,0.3)]" : ""}`}>
                              <div className="template-info">
                                <div className={`flex items-start justify-between gap-[10px] mb-[8px]`}>
                                  <h4 className={`m-[0] text-[#1a1a1a] text-[18px] font-[600] `}>{template.name}</h4>
                                  <span className={`inline-flex items-center gap-[6px] py-[4px] px-[10px] bg-[rgba(220,38,38,0.1)] border border-[rgba(220,38,38,0.3)] rounded-[12px] text-[12px] text-[#dc2626] whitespace-nowrap overflow-hidden overflow-ellipsis max-w-[250px] shrink-0`} title={allowedDeptNames.join('\n') || 'No departments'}>
                                    <ion-icon name="people-outline" style={{ fontSize: '14px' }}></ion-icon>
                                    {accessText}
                                  </span>
                                </div>
                                {/* {template.category && (
                                  <span className="category-badge">
                                    {categories.find(c => c.id === template.category)?.name || 'Unknown'}
                                  </span>
                                )} */}
                                <p className={`text-[#1a1a1a] m-[0_0_1.5em_0]`}>{'Version: ' + (template.version || 'No version')}</p>
                                <p className={`mb-[2em] text-[14px] text-[#222222] leading-[1.5] text-center font-[300]`}>
                                  {template.description || 'No description'}
                                </p>
                              </div>
                              <div className="template-content">
                                <button 
                                  className={`flex items-center gap-[8px] py-[10px] px-[16px] bg-[#dc2626] text-white border-none rounded-[6px] text-[14px] font-[500] cursor-pointer transition-colors duration-300 ease-in-out justify-center hover:bg-[#b91c1c]`}
                                  onClick={() => handleTemplateAccessClick(template)}
                                >
                                  <ion-icon name="shield-checkmark-outline"></ion-icon>
                                  Configure Access
                                </button>
                              </div>
                            </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Access Restrictions Modal */}
              {showAccessModal && selectedTemplateForAccess && (
                <div className={`fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000]`} onClick={handleCloseAccessModal}>
                  <div className={`flex flex-col gap-[1em] text-center bg-[#fff8f8] rounded-[20px] border-[2px] border-[#2020208a] w-full max-w-[1200px] max-h-[90vh] overflow-y-auto shadow-[0_10px_30px_rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#353535]" : ""}`} onClick={(e) => e.stopPropagation()}>
                    <div className={`flex justify-between items-center py-[1.5em] px-[2.7em] border-b border-[#e9ecef] bg-[#9e1d1d] m-0 rounded-t-[12px] ${isDarkMode ? "!bg-[#202020] !border-[rgba(255,255,255,0.2)]" : ""}`}>
                      <h3 className={`m-[0] text-white text-[1.5rem]`}>Configure Access for "{selectedTemplateForAccess.name}"</h3>
                      <button className={`bg-[#e9ecef] border border-[#ced4da] text-[#333333] w-[32px] h-[32px] rounded-[6px] cursor-pointer flex items-center justify-center text-[18px] transition-all duration-200 ease-in-out p-0 hover:bg-[#b8b8b8] hover:text-[#ffffff]`} onClick={handleCloseAccessModal}>
                        <ion-icon name="close-outline"></ion-icon>
                      </button>
                    </div>
                    
                    <div className={`flex flex-col gap-[0.8em] justify-center items-center p-[3em]`}>
                      {departments.length === 0 ? (
                        <p className="empty-state">No departments found. Please create departments first.</p>
                      ) : (
                        <>
                          {/* Selected Departments */}
                          {templateAccessData.allowedDepartments && templateAccessData.allowedDepartments.length > 0 && (
                            <div className={`mb-[20px]`}>
                              <h4 className={`text-[#333] text-[14px] font-[600] mb-[12px] flex items-center gap-[8px] ${isDarkMode ? "!text-[#ffffff]" : ""}`}>Selected Departments ({templateAccessData.allowedDepartments.length})</h4>
                              <p className={`text-[rgb(108,117,125)] text-[14px] italic mb-[12px] ${isDarkMode ? "!text-[#bbbbbb]" : ""}`}>
                                These departments can access this template
                              </p>
                              <div className={`flex flex-wrap gap-[10px] p-[15px] bg-[#f9f9f9] rounded-[8px] border border-[rgba(0,0,0,0.1)] min-h-[60px] max-h-[300px] overflow-y-auto ${isDarkMode ? "!bg-[#282828] !border-[rgba(255,255,255,0.2)]" : ""}`}>
                                {templateAccessData.allowedDepartments.map(deptCode => {
                                  const dept = departments.find(d => d.code === deptCode);
                                  return dept ? (
                                    <span 
                                      key={deptCode} 
                                      className={`cursor-pointer transition duration-200 bg-white border-[2px] border-[rgb(167,27,27)] text-[#666] inline-flex items-center gap-[8px] py-[8px] px-[12px] rounded-[6px] text-[13px] hover:bg-[#fff8f0] hover:border-[#ffa600] hover:text-[#333] hover:-translate-y-[2px] hover:shadow-[0_4px_8px_rgba(255,166,0,0.2)] ${isDarkMode ? "!bg-[#383838] !text-[#ffffff]" : ""}`}
                                      onClick={() => handleToggleDepartmentAccess(deptCode)}
                                      title="Click to remove"
                                    >
                                      <strong className={`text-[#a20021] font-[500] ${isDarkMode ? "!text-[#ffd1d1]" : ""}`}>{dept.code}</strong> - {dept.name}
                                      <button 
                                        className={`ml-[8px] bg-transparent border-none text-inherit cursor-pointer text-[1.2rem] px-[4px] leading-[1] transition-all duration-200 ease-in-out hover:text-[#555] hover:bg-[rgba(0,0,0,0.05)]`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleDepartmentAccess(deptCode);
                                        }}
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ) : null;
                                })}
                              </div>
                            </div>
                          )}

                          {/* Available Departments */}
                          <div className={`mb-[20px]`}>
                            <h4 className={`text-[#333] text-[14px] font-[600] mb-[12px] flex items-center gap-[8px] ${isDarkMode ? "!text-[#ffffff]" : ""}`}>Available Departments</h4>
                            <p className={`text-[rgb(108,117,125)] text-[14px] italic mb-[12px] ${isDarkMode ? "!text-[#bbbbbb]" : ""}`}>
                              💡 Click on a department below to grant access
                            </p>
                            <div className={`flex flex-wrap gap-[10px] p-[15px] bg-[#f9f9f9] rounded-[8px] border border-[rgba(0,0,0,0.1)] min-h-[60px] max-h-[300px] overflow-y-auto ${isDarkMode ? "!bg-[#282828] !border-[rgba(255,255,255,0.2)]" : ""}`}>
                              {departments
                                .filter(dept => !templateAccessData.allowedDepartments?.includes(dept.code))
                                .map(dept => (
                                  <span 
                                    key={dept.id} 
                                    className={`cursor-pointer transition duration-200 bg-white border-[2px] border-[rgb(167,27,27)] text-[#666] inline-flex items-center gap-[8px] py-[8px] px-[12px] rounded-[6px] text-[13px] hover:bg-[#fff8f0] hover:border-[#ffa600] hover:text-[#333] hover:-translate-y-[2px] hover:shadow-[0_4px_8px_rgba(255,166,0,0.2)] ${isDarkMode ? "!bg-[#383838] !text-[#ffffff]" : ""}`}
                                    onClick={() => handleToggleDepartmentAccess(dept.code)}
                                    title="Click to add"
                                  >
                                    <strong className={`text-[#a20021] font-[500] ${isDarkMode ? "!text-[#ffd1d1]" : ""}`}>{dept.code}</strong> - {dept.name}
                                  </span>
                                ))}
                              {departments.filter(dept => !templateAccessData.allowedDepartments?.includes(dept.code)).length === 0 && (
                                <p style={{ color: '#6c757d', fontStyle: 'italic', textAlign: 'center' }}>
                                  ✓ All departments have been granted access
                                </p>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    
                    <div className={`bg-white py-[1rem] border-t border-[rgba(0,0,0,0.2)] flex justify-center items-center gap-[0.5em] m-0 rounded-b-[12px] ${isDarkMode ? "!bg-[#202020]" : ""}`}>
                      <button className={`bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] border border-[#f1aeb5] min-w-[180px] py-[1em] rounded-[8px] text-[0.9rem] font-[500] cursor-pointer transition-all duration-100 ease-in-out hover:bg-[linear-gradient(135deg,#f5c6cb,#f1aeb5)]`} onClick={handleCloseAccessModal}>
                        Cancel
                      </button>
                      <button className={`flex items-center justify-center gap-[0.5em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none min-w-[180px] py-[1em] rounded-[8px] text-[0.9rem] font-[500] cursor-pointer transition-all duration-100 ease-in-out hover:bg-[linear-gradient(-35deg,#5a0113,#87001b)]`} onClick={handleSaveTemplateAccess}>
                        <ion-icon name="checkmark-outline"></ion-icon>
                        Save Changes
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Announcements Section */}
              {activeSection === 'announcements' && (
                <div className={`${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>
                  <div className={`flex items-center justify-between mb-[24px] p-[24px] ${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-white border-[#e9ecef]'} border-b-[2px] border-b-solid rounded-t-[12px]`}>
                    <div>
                      <h2 className={`text-[28px] font-[700] m-0 mb-[4px] ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>Announcements Management</h2>
                      <p className={`text-[14px] m-0 ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Create and manage system-wide announcements</p>
                    </div>
                    <button 
                      onClick={openCreateModal}
                      className={`flex items-center gap-[8px] ${isDarkMode ? 'bg-[#ef5350] hover:bg-[#f44336]' : 'bg-[#710117] hover:bg-[#a20021]'} text-white px-[20px] py-[12px] border-none rounded-[8px] text-[14px] font-[600] cursor-pointer transition-all duration-300 ease shadow-[0_2px_8px_rgba(0,0,0,0.2)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:-translate-y-[2px]`}
                    >
                      <ion-icon name="add-outline"></ion-icon>
                      Create New Announcement
                    </button>
                  </div>

                  {/* Search Bar */}
                  <div className="relative mb-[24px]">
                    <input
                      type="text"
                      placeholder="Search announcements by title or content..."
                      value={announcementSearchTerm}
                      onChange={(e) => setAnnouncementSearchTerm(e.target.value)}
                      className={`w-full px-[16px] py-[12px] pr-[40px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#333] text-gray-200 placeholder:text-gray-500' : 'bg-white border-[#e9ecef] text-[#333] placeholder:text-[#999]'} border-[2px] border-solid rounded-[8px] text-[14px] transition-all duration-200 ease focus:outline-none ${isDarkMode ? 'focus:border-[#ef5350] focus:shadow-[0_0_0_3px_rgba(239,83,80,0.1)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'}`}
                    />
                    {announcementSearchTerm && (
                      <button 
                        onClick={() => setAnnouncementSearchTerm('')}
                        className={`absolute right-[8px] top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer p-[4px] flex items-center justify-center ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#6c757d] hover:text-[#710117]'} transition-colors duration-200`}
                      >
                        <ion-icon name="close-outline" style={{ fontSize: '20px' }}></ion-icon>
                      </button>
                    )}
                  </div>

                  {/* Announcements List */}
                  <div>
                    <h3 className={`text-[20px] font-[600] mb-[16px] ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>
                      All Announcements ({announcements.filter(a => 
                        a.title.toLowerCase().includes(announcementSearchTerm.toLowerCase()) || 
                        a.content.toLowerCase().includes(announcementSearchTerm.toLowerCase())
                      ).length})
                    </h3>
                    {announcements.length === 0 ? (
                      <p className={`text-center py-[40px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>No announcements found.</p>
                    ) : (
                      announcements
                        .filter(announcement => 
                          announcement.title.toLowerCase().includes(announcementSearchTerm.toLowerCase()) || 
                          announcement.content.toLowerCase().includes(announcementSearchTerm.toLowerCase())
                        )
                        .map(announcement => (
                        <div 
                          key={announcement.id} 
                          className={`${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-white border-[#e9ecef]'} border border-solid rounded-[12px] p-[20px] mb-[16px] transition-all duration-300 ease ${isDarkMode ? 'hover:border-[#444] hover:shadow-[0_4px_16px_rgba(0,0,0,0.4)]' : 'hover:border-[rgba(113,1,23,0.3)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.1)]'}`}
                        >
                          <div className="flex items-start justify-between mb-[12px]">
                            <h4 className={`text-[18px] font-[600] m-0 ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>{announcement.title}</h4>
                            {announcement.attachments && announcement.attachments.length > 0 && (
                              <span className={`${isDarkMode ? 'bg-[#ef535022] text-[#ef5350] border-[#ef5350]' : 'bg-[#71011722] text-[#710117] border-[#710117]'} px-[12px] py-[4px] border border-solid rounded-[20px] text-[12px] font-[600]`}>
                                {announcement.attachments.length} attachment{announcement.attachments.length > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                          <div 
                            className={`mb-[16px] text-[14px] leading-[1.6] ${isDarkMode ? 'text-gray-300' : 'text-[#555]'}`}
                            dangerouslySetInnerHTML={{ 
                              __html: formatMarkdownText(announcement.content.length > 150 ? announcement.content.substring(0, 150) + '...' : announcement.content)
                            }}
                          />
                          
                          {/* Display Attachments */}
                          {announcement.attachments && announcement.attachments.length > 0 && (
                            <div className={`${isDarkMode ? 'bg-[#282828] border-[#444]' : 'bg-[#f8f9fa] border-[#e9ecef]'} border border-solid rounded-[8px] p-[16px] mb-[16px]`}>
                              <h5 className={`text-[14px] font-[600] mb-[12px] m-0 ${isDarkMode ? 'text-gray-300' : 'text-[#666]'}`}>Attachments:</h5>
                              <div className="flex flex-col gap-[8px]">
                                {announcement.attachments.map((attachment, index) => (
                                  <div key={index} className="flex items-center justify-between">
                                    <a 
                                      href={attachment.url} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className={`flex items-center gap-[8px] ${isDarkMode ? 'text-[#ef5350] hover:text-[#f44336]' : 'text-[#710117] hover:text-[#a20021]'} text-[14px] no-underline hover:underline transition-colors duration-200`}
                                    >
                                      <ion-icon name="document-outline"></ion-icon>
                                      {attachment.name}
                                    </a>
                                    <span className={`text-[12px] ${isDarkMode ? 'text-gray-500' : 'text-[#999]'}`}>
                                      ({(attachment.size / 1024 / 1024).toFixed(2)} MB)
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between">
                            <div className="flex flex-wrap gap-[12px] items-center">
                              <small className={`text-[12px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Created: {formatDate(announcement.dateCreated)}</small>
                              {announcement.scheduleType === 'scheduled' && announcement.scheduledStartDate && (
                                <small className={`text-[12px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Start: {announcement.scheduledStartDate} {announcement.scheduledStartTime || ''}</small>
                              )}
                              {announcement.scheduleType === 'scheduled' && announcement.scheduledEndDate && (
                                <small className={`text-[12px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>End: {announcement.scheduledEndDate} {announcement.scheduledEndTime || ''}</small>
                              )}
                              {announcement.scheduleType === 'immediate' && announcement.scheduledStartDate && (
                                <small className={`text-[12px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Visible: {announcement.scheduledStartDate} {announcement.scheduledStartTime || ''} (1 week)</small>
                              )}
                              {announcement.scheduleType === 'hidden' && (
                                <small className={`${isDarkMode ? 'bg-[#282828] text-gray-400' : 'bg-[#f8f9fa] text-[#666]'} px-[8px] py-[4px] rounded-[4px] text-[12px] font-[600]`}>🔒 Hidden</small>
                              )}
                              {announcement.scheduleType === 'permanent' && (
                                <small className={`${isDarkMode ? 'bg-[#282828] text-gray-400' : 'bg-[#f8f9fa] text-[#666]'} px-[8px] py-[4px] rounded-[4px] text-[12px] font-[600]`}>♾️ Permanent</small>
                              )}
                            </div>
                            <button 
                              onClick={() => openEditModal(announcement)}
                              className={`${isDarkMode ? 'bg-[#2a2a2a] text-[#ef5350] border-[#ef5350] hover:bg-[#ef535022]' : 'bg-[#7101012f] text-[#710117] border-[#710117] hover:bg-[#710117] hover:text-white'} px-[16px] py-[8px] border border-solid rounded-[6px] text-[14px] font-[600] cursor-pointer transition-all duration-200 ease`}
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Users Section */}
              {activeSection === 'users' && (
                <div className="p-0">
                  <div className={`p-[24px] ${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#252525] border-b-[rgba(255,183,77,0.2)]' : 'bg-gradient-to-br from-[#710117] to-[#a20021] border-b-[#cfd4da]'} border-b border-b-solid rounded-[20px] mb-[2em]`}>
                    <h2 className={`m-0 mb-[8px] text-[2.5rem] font-[700] ${isDarkMode ? 'text-white' : 'text-[#eee]'}`}>Registered Users</h2>
                    <p className={`m-0 mb-[16px] text-[1rem] ${isDarkMode ? 'text-white' : 'text-[#d0d0d0]'}`}>View and manage all users registered in the application</p>
                    <div className="flex gap-[24px] mt-[16px] flex-wrap">
                      <div className={`flex flex-col items-center text-center p-[16px] max-h-[130px] ${isDarkMode ? 'bg-[#1a1a1a] shadow-[0_2px_4px_rgba(0,0,0,0.3)]' : 'bg-white shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} rounded-[8px] min-w-[100px]`}>
                        <span className={`text-[1.8rem] font-[700] mb-[4px] ${isDarkMode ? 'text-white' : 'text-[#a20021]'}`}>{users.length}</span>
                        <span className={`text-[0.8rem] ${isDarkMode ? 'text-[#d8d8d8]' : 'text-[#718096]'} break-words uppercase tracking-[0.05em] font-[600]`}>Total Users</span>
                      </div>
                      <div className={`flex flex-col items-center text-center p-[16px] max-h-[130px] ${isDarkMode ? 'bg-[#1a1a1a] shadow-[0_2px_4px_rgba(0,0,0,0.3)]' : 'bg-white shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} rounded-[8px] min-w-[100px]`}>
                        <span className={`text-[1.8rem] font-[700] mb-[4px] ${isDarkMode ? 'text-white' : 'text-[#a20021]'}`}>
                          {users.filter(user => getProfileCompleteness(user) >= 80).length}
                        </span>
                        <span className={`text-[0.8rem] ${isDarkMode ? 'text-[#d8d8d8]' : 'text-[#718096]'} break-words uppercase tracking-[0.05em] font-[600]`}>Complete Profiles</span>
                      </div>
                      <div className={`flex flex-col items-center text-center p-[16px] max-h-[130px] ${isDarkMode ? 'bg-[#1a1a1a] shadow-[0_2px_4px_rgba(0,0,0,0.3)]' : 'bg-white shadow-[0_2px_4px_rgba(0,0,0,0.1)]'} rounded-[8px] min-w-[100px]`}>
                        <span className={`text-[1.8rem] font-[700] mb-[4px] ${isDarkMode ? 'text-white' : 'text-[#a20021]'}`}>
                          {users.filter(user => user.role === 'admin' || user.role === 'sadmin').length}
                        </span>
                        <span className={`text-[0.8rem] ${isDarkMode ? 'text-[#d8d8d8]' : 'text-[#718096]'} break-words uppercase tracking-[0.05em] font-[600]`}>Admin Users</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* User Search Bar */}
                  <div className="relative mb-[20px] px-[24px]">
                    <input
                      type="text"
                      placeholder="Search users by name, email, or department..."
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                      className={`w-full px-[16px] py-[12px] pr-[40px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#333] text-gray-200 placeholder:text-gray-500' : 'bg-white border-[#e9ecef] text-[#333] placeholder:text-[#999]'} border-[2px] border-solid rounded-[8px] text-[14px] transition-all duration-200 ease focus:outline-none ${isDarkMode ? 'focus:border-[#ef5350] focus:shadow-[0_0_0_3px_rgba(239,83,80,0.1)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'}`}
                    />
                    {userSearchTerm && (
                      <button 
                        onClick={() => setUserSearchTerm('')}
                        className={`absolute right-[32px] top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer p-[4px] flex items-center justify-center ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#6c757d] hover:text-[#710117]'} transition-colors duration-200`}
                      >
                        <ion-icon name="close-outline" style={{ fontSize: '20px' }}></ion-icon>
                      </button>
                    )}
                  </div>
                  
                  {users.length === 0 ? (
                    <div className={`py-[60px] px-[24px] text-center ${isDarkMode ? 'text-white' : 'text-[#718096]'}`}>
                      <p>No users found. Users will appear here once they register.</p>
                    </div>
                  ) : (
                    <div className="px-[24px] overflow-x-auto mt-[-15px]">
                      <table className={`w-full border-collapse ${isDarkMode ? 'bg-[#1a1a1a] shadow-[0_1px_3px_rgba(0,0,0,0.3)]' : 'bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)]'} rounded-[8px] overflow-hidden`}>
                        <thead className={`${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#252525] text-[#ef5350]' : 'bg-gradient-to-br from-[#4a90e2] to-[#5ba3f5] text-white'}`}>
                          <tr>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Profile</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Name</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Email</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Role</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Department</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Profile Status</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Registration Date</th>
                            <th className="px-[12px] py-[16px] text-left font-[600] text-[0.85rem] uppercase tracking-[0.05em]">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users
                            .filter(user => {
                              if (!userSearchTerm) return true;
                              const searchLower = userSearchTerm.toLowerCase();
                              return (
                                user.name?.toLowerCase().includes(searchLower) ||
                                user.email?.toLowerCase().includes(searchLower) ||
                                user.department?.toLowerCase().includes(searchLower) ||
                                user.role?.toLowerCase().includes(searchLower)
                              );
                            })
                            .map(user => (
                            <tr key={user.uid} className={`${isDarkMode ? 'border-b-[rgba(255,183,77,0.2)] hover:bg-[rgba(255,183,77,0.15)]' : 'border-b-[#e2e8f0] hover:bg-[#f7fafc]'} border-b border-b-solid transition-all duration-150`}>
                              <td className="px-[12px] py-[16px] align-middle">
                                <div className="flex items-center justify-center">
                                  {user.GoogleProfilePictureURL ? (
                                    <img 
                                      src={user.GoogleProfilePictureURL} 
                                      alt={user.GoogleDisplayName || 'User'} 
                                      className={`w-[40px] h-[40px] rounded-full object-cover ${isDarkMode ? 'border-[2px_solid_rgba(255,183,77,0.2)]' : 'border-[2px_solid_#e2e8f0]'}`}
                                    />
                                  ) : (
                                    <div className={`w-[40px] h-[40px] rounded-full ${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#252525] text-[#ef5350] border border-solid border-[rgba(255,183,77,0.2)]' : 'bg-gradient-to-br from-[#4a90e2] to-[#5ba3f5] text-white'} flex items-center justify-center font-[600] text-[0.8rem]`}>
                                      {((user.firstName || user.GoogleDisplayName || 'U')[0] + 
                                        (user.lastName || '')[0]).toUpperCase()}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <div className="flex flex-col gap-[2px]">
                                  <span className={`font-[600] text-[0.9rem] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2d3748]'}`}>
                                    {user.firstName && user.lastName 
                                      ? `${user.firstName} ${user.lastName}`
                                      : user.GoogleDisplayName || 'Name not set'
                                    }
                                  </span>
                                  {user.employeeId && (
                                    <span className={`text-[0.75rem] font-['Courier_New',monospace] ${isDarkMode ? 'text-white' : 'text-[#718096]'}`}>ID: {user.employeeId}</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <span className={`text-[0.85rem] ${isDarkMode ? 'text-white' : 'text-[#4a5568]'}`}>{user.email || 'N/A'}</span>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <span className={`inline-block px-[8px] py-[4px] rounded-[12px] text-[0.7rem] font-[600] uppercase tracking-[0.05em] ${
                                  (user.role || 'user') === 'user'
                                    ? isDarkMode ? 'bg-[rgba(72,187,120,0.2)] text-[#c6f6d5] border border-solid border-[#48bb78]' : 'bg-[#e6fffa] text-[#234e52] border border-solid border-[#81e6d9]'
                                    : (user.role || 'user') === 'admin'
                                    ? isDarkMode ? 'bg-[rgba(237,137,54,0.2)] text-[#fed7aa] border border-solid border-[#ed8936]' : 'bg-[#fef5e7] text-[#744210] border border-solid border-[#f6e05e]'
                                    : isDarkMode ? 'bg-[rgba(245,101,101,0.2)] text-[#fed7d7] border border-solid border-[#f56565]' : 'bg-[#fed7d7] text-[#742a2a] border border-solid border-[#feb2b2]'
                                }`}>
                                  {user.role || 'user'}
                                </span>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <div className="flex flex-col gap-[2px]">
                                  <span className={`font-[500] text-[0.85rem] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2d3748]'}`}>{user.department || 'N/A'}</span>
                                  {user.campus && (
                                    <span className={`text-[0.75rem] ${isDarkMode ? 'text-white' : 'text-[#718096]'}`}>{user.campus}</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <div className="flex flex-col gap-[4px] items-center">
                                  <div className={`w-[60px] h-[6px] ${isDarkMode ? 'bg-[rgba(255,183,77,0.2)]' : 'bg-[#e2e8f0]'} rounded-[3px] overflow-hidden`}>
                                    <div 
                                      className={`h-full transition-[width] duration-300 ${
                                        getProfileCompleteness(user) >= 80
                                          ? 'bg-gradient-to-r from-[#48bb78] to-[#38a169]'
                                          : 'bg-gradient-to-r from-[#ed8936] to-[#dd6b20]'
                                      }`}
                                      style={{ width: `${getProfileCompleteness(user)}%` }}
                                    ></div>
                                  </div>
                                  <span className={`text-[0.7rem] font-[600] ${isDarkMode ? 'text-[#aaa]' : 'text-[#4a5568]'}`}>
                                    {getProfileCompleteness(user)}%
                                  </span>
                                </div>
                              </td>
                              <td className="px-[12px] py-[16px] align-middle">
                                <span className={`text-[0.8rem] ${isDarkMode ? 'text-[#aaa]' : 'text-[#4a5568]'}`}>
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
                              <td className="px-[12px] py-[16px] align-middle relative">
                                <button
                                  className={`bg-transparent border-none cursor-pointer p-[8px] rounded-[6px] flex items-center justify-center transition-all duration-200 ${isDarkMode ? 'text-[#a0aec0] hover:bg-[#2d3748] hover:text-[#ffaf37]' : 'text-[#4a5568] hover:bg-[#f7fafc] hover:text-[#710117]'}`}
                                  onClick={() => setMenuOpenIdx(menuOpenIdx === users.indexOf(user) ? null : users.indexOf(user))}
                                  aria-label="User menu"
                                >
                                  <ion-icon name="ellipsis-vertical-outline"></ion-icon>
                                </button>
                                {menuOpenIdx === users.indexOf(user) && (
                                  <div className={`absolute right-0 top-full mt-[0.5em] ${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#2d2d2d] border-[rgba(255,183,77,0.3)] shadow-[0_8px_32px_rgba(0,0,0,0.5)]' : 'bg-gradient-to-br from-white to-[#f8f9fa] border-[#5c18187a] shadow-[0_8px_32px_rgba(0,0,0,0.15)]'} border border-solid rounded-[12px] z-[1000] min-w-[180px] max-w-[220px] overflow-hidden backdrop-blur-[15px] max-h-[min(200px,calc(100vh-var(--menu-bottom,200px)))] overflow-y-auto transform translate-y-0 transition-all duration-200 ease-out`}>
                                    <button onClick={() => {
                                      handleViewUser(user);
                                      setMenuOpenIdx(null);
                                    }} className={`flex items-center gap-[12px] w-full px-[18px] py-[14px] bg-transparent border-none text-left cursor-pointer text-[14px] font-[500] transition-all duration-300 ease ${isDarkMode ? 'text-[#e2e8f0] border-b-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,183,77,0.1)] hover:text-[#ffaf37]' : 'text-[#333] border-b-[rgba(0,0,0,0.05)] hover:bg-[#d235191a] hover:text-[#f44336]'} border-b border-b-solid`}>
                                      <ion-icon name="eye-outline" style={{ fontSize: '16px' }}></ion-icon>
                                      View Details
                                    </button>
                                    <button onClick={() => {
                                      setRolePopupIdx(users.indexOf(user));
                                      setMenuOpenIdx(null);
                                    }} className={`flex items-center gap-[12px] w-full px-[18px] py-[14px] bg-transparent border-none text-left cursor-pointer text-[14px] font-[500] transition-all duration-300 ease ${isDarkMode ? 'text-[#e2e8f0] border-b-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,183,77,0.1)] hover:text-[#ffaf37]' : 'text-[#333] border-b-[rgba(0,0,0,0.05)] hover:bg-[#d235191a] hover:text-[#f44336]'} border-b border-b-solid`}>
                                      <ion-icon name="person-outline" style={{ fontSize: '16px' }}></ion-icon>
                                      Change Role
                                    </button>
                                    <button 
                                      onClick={() => {
                                        setDeletePopupIdx(users.indexOf(user));
                                        setMenuOpenIdx(null);
                                      }}
                                      className={`flex items-center gap-[12px] w-full px-[18px] py-[14px] bg-transparent border-none text-left cursor-pointer text-[14px] font-[500] transition-all duration-300 ease ${isDarkMode ? 'text-[#fc8181] hover:bg-[rgba(252,129,129,0.1)]' : 'text-[#f44336] hover:bg-[rgba(244,67,54,0.1)]'}`}
                                    >
                                      <ion-icon name="trash-outline" style={{ fontSize: '16px' }}></ion-icon>
                                      Delete
                                    </button>
                                  </div>
                                )}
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
                <div className={`p-[20px] ${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#252525]' : ''} rounded-[8px]`}>
                  <div className="flex flex-col justify-center items-center mt-[2em] mb-[20px]">
                    <div className="text-center mb-[16px]">
                      <h2 className={`m-0 mb-[8px] text-[1.8rem] font-[700] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'}`}>Document Tracking Management</h2>
                      <p className={`text-[1rem] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'} text-center`}>Manage and track document processing status</p>
                    </div>
                    <div className="flex gap-[8px]">
                      <div className={`flex gap-[8px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-[#f8f9fa]'} p-[4px] rounded-[8px]`}>
                        <button 
                          className={`px-[20px] py-[10px] border-none ${trackingViewMode === 'active' ? (isDarkMode ? 'bg-[#ef5350] text-white' : 'bg-[#a20021] text-white') : 'bg-transparent ' + (isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]')} text-[0.9rem] font-[500] cursor-pointer rounded-[6px] transition-all duration-200 ease ${trackingViewMode === 'active' ? 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]' : ''} ${trackingViewMode !== 'active' ? (isDarkMode ? 'hover:text-white' : 'hover:text-[#495057]') : ''}`}
                          onClick={() => setTrackingViewMode('active')}
                        >
                          Active ({trackedDocuments.length})
                        </button>
                        <button 
                          className={`px-[20px] py-[10px] border-none ${trackingViewMode === 'completed' ? (isDarkMode ? 'bg-[#ef5350] text-white' : 'bg-[#a20021] text-white') : 'bg-transparent ' + (isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]')} text-[0.9rem] font-[500] cursor-pointer rounded-[6px] transition-all duration-200 ease ${trackingViewMode === 'completed' ? 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]' : ''} ${trackingViewMode !== 'completed' ? (isDarkMode ? 'hover:text-white' : 'hover:text-[#495057]') : ''}`}
                          onClick={() => setTrackingViewMode('completed')}
                        >
                          Completed ({completedDocuments.length})
                        </button>
                      </div>
                      <div className={`flex gap-[8px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-[#f8f9fa]'} p-[4px] rounded-[8px]`}>
                        <button 
                          className={`px-[20px] py-[10px] border-none ${trackingDisplayMode === 'card' ? (isDarkMode ? 'bg-[#ef5350] text-white' : 'bg-[#a20021] text-white') : 'bg-transparent ' + (isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]')} text-[0.9rem] font-[500] cursor-pointer rounded-[6px] transition-all duration-200 ease ${trackingDisplayMode === 'card' ? 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]' : ''} ${trackingDisplayMode !== 'card' ? (isDarkMode ? 'hover:text-white' : 'hover:text-[#495057]') : ''}`}
                          onClick={() => setTrackingDisplayMode('card')}
                          title="Card View"
                        >
                          <ion-icon name="grid-outline"></ion-icon>
                        </button>
                        <button 
                          className={`px-[20px] py-[10px] border-none ${trackingDisplayMode === 'list' ? (isDarkMode ? 'bg-[#ef5350] text-white' : 'bg-[#a20021] text-white') : 'bg-transparent ' + (isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]')} text-[0.9rem] font-[500] cursor-pointer rounded-[6px] transition-all duration-200 ease ${trackingDisplayMode === 'list' ? 'shadow-[0_2px_4px_rgba(0,0,0,0.1)]' : ''} ${trackingDisplayMode !== 'list' ? (isDarkMode ? 'hover:text-white' : 'hover:text-[#495057]') : ''}`}
                          onClick={() => setTrackingDisplayMode('list')}
                          title="List View"
                        >
                          <ion-icon name="list-outline"></ion-icon>
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Tracking Search Bar */}
                  <div className="relative mb-[20px]">
                    <input
                      type="text"
                      placeholder="Search tracked documents by name, ID, or status..."
                      value={trackingSearchTerm}
                      onChange={(e) => setTrackingSearchTerm(e.target.value)}
                      className={`w-full px-[16px] py-[12px] pr-[40px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#333] text-gray-200 placeholder:text-gray-500' : 'bg-white border-[#e9ecef] text-[#333] placeholder:text-[#999]'} border-[2px] border-solid rounded-[8px] text-[14px] transition-all duration-200 ease focus:outline-none ${isDarkMode ? 'focus:border-[#ef5350] focus:shadow-[0_0_0_3px_rgba(239,83,80,0.1)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'}`}
                    />
                    {trackingSearchTerm && (
                      <button 
                        onClick={() => setTrackingSearchTerm('')}
                        className={`absolute right-[8px] top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer p-[4px] flex items-center justify-center ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#6c757d] hover:text-[#710117]'} transition-colors duration-200`}
                      >
                        <ion-icon name="close-outline" style={{ fontSize: '20px' }}></ion-icon>
                      </button>
                    )}
                  </div>
                  
                  <div className="mt-[20px]">
                    {trackingLoading ? (
                      <div className={`text-center py-[40px] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>
                        <p>Loading tracked documents...</p>
                      </div>
                    ) : trackingError ? (
                      <div className={`text-center py-[40px] ${isDarkMode ? 'text-[#fc8181]' : 'text-[#dc3545]'}`}>
                        <p>{trackingError}</p>
                        <button onClick={fetchTrackedDocuments} className={`mt-[16px] px-[20px] py-[10px] ${isDarkMode ? 'bg-[#ef5350] hover:bg-[#e53935]' : 'bg-[#710117] hover:bg-[#8b0119]'} text-white border-none rounded-[6px] cursor-pointer transition-all duration-200`}>Retry</button>
                      </div>
                    ) : (trackingViewMode === 'active' ? trackedDocuments : completedDocuments).length === 0 ? (
                      <div className={`text-center py-[40px] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>
                        <p>No {trackingViewMode} documents found.</p>
                      </div>
                    ) : trackingDisplayMode === 'card' ? (
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(380px,1fr))] gap-[20px] mt-[20px]">
                        {(trackingViewMode === 'active' ? trackedDocuments : completedDocuments)
                          .filter(doc => {
                            if (!trackingSearchTerm) return true;
                            const searchLower = trackingSearchTerm.toLowerCase();
                            const displayName = getDocumentName(doc);
                            return (
                              displayName.toLowerCase().includes(searchLower) ||
                              doc.id.toLowerCase().includes(searchLower) ||
                              doc.tracking?.receivingStatus?.toLowerCase().includes(searchLower) ||
                              doc.tracking?.resultStatus?.toLowerCase().includes(searchLower)
                            );
                          })
                          .map((doc) => {
                          const displayName = getDocumentName(doc);
                          console.log(`🎨 AdminPanel RENDERING - doc.id: ${doc.id}, displayName: "${displayName}", doc.data:`, doc.data);
                          return (
                          <div key={doc.id} className={`flex flex-col justify-between min-h-[350px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] shadow-[0_2px_10px_rgba(0,0,0,0.5)]' : 'bg-white border-[#e9ecef] shadow-[0_2px_10px_rgba(0,0,0,0.3)]'} rounded-[12px] p-[20px] border border-solid`}>
                            <div className={`flex justify-between items-start mb-[15px] ${isDarkMode ? 'bg-gradient-to-br from-[#2a2a2a] to-[#3a3a3a]' : 'bg-[rgb(115,27,27)]'} py-[2em] px-[1em] rounded-[8px]`}>
                              <div className="flex flex-col gap-[4px] pl-[0.5em]">
                                <h3 className={`m-0 text-[1rem] font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-white'}`}>{displayName}</h3>
                                <p className={`m-0 text-[0.85rem] font-[400] ${isDarkMode ? 'text-[#9da3a7]' : 'text-[#9da3a7]'} hidden`}>{doc.id}</p>
                              </div>
                              <div className="flex flex-col gap-[4px]">
                                {doc.tracking.receivingStatus && (
                                  <span 
                                    className="px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-[500] uppercase tracking-[0.5px]"
                                    style={{ 
                                      backgroundColor: getTrackingStatusColor(doc.tracking.receivingStatus) 
                                    }}
                                  >
                                    {doc.tracking.receivingStatus}
                                  </span>
                                )}
                                {doc.tracking.resultStatus && (
                                  <span 
                                    className="px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-[500] uppercase tracking-[0.5px]"
                                    style={{ 
                                      backgroundColor: getTrackingStatusColor(doc.tracking.resultStatus) 
                                    }}
                                  >
                                    {doc.tracking.resultStatus}
                                  </span>
                                )}
                                {!doc.tracking.receivingStatus && !doc.tracking.resultStatus && (
                                  <span className={`px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-[500] uppercase tracking-[0.5px] ${isDarkMode ? 'bg-[#555]' : 'bg-[#6c757d]'}`}>Pending</span>
                                )}
                                {!doc.tracking.isActive && (
                                  <span className={`px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-[500] uppercase tracking-[0.5px] ${isDarkMode ? 'bg-[#38a169]' : 'bg-[#28a745]'}`}>Completed</span>
                                )}
                              </div>
                            </div>
                            
                            <div className="px-[1.5em] my-[2em]">
                              <div className="flex flex-col gap-[8px]">
                                <div className="flex justify-between text-[0.9rem]">
                                  <span className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>Owner:</span>
                                  <span className={`font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2c3e50]'}`}>{doc.owner.name || doc.owner.id}</span>
                                </div>
                                <div className="flex justify-between text-[0.9rem]">
                                  <span className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>Started:</span>
                                  <span className={`font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2c3e50]'}`}>{formatDate(doc.tracking.dateStarted)}</span>
                                </div>
                                <div className="flex justify-between text-[0.9rem]">
                                  <span className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>Last Updated:</span>
                                  <span className={`font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2c3e50]'}`}>{formatDate(doc.tracking.lastUpdated)}</span>
                                </div>
                                <div className="flex justify-between text-[0.9rem]">
                                  <span className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#6c757d]'}`}>Steps:</span>
                                  <span className={`font-[600] ${isDarkMode ? 'text-[#ef5350]' : 'text-[#2c3e50]'}`}>{doc.tracking.steps.length}</span>
                                </div>
                              </div>
                            </div>
                            <div className="flex gap-[10px] mt-auto">
                              <button 
                                className={`flex-1 ${isDarkMode ? 'bg-gradient-to-br from-[#2a2a2a] to-[#3a3a3a] hover:shadow-[0_4px_12px_rgba(239,83,80,0.3)]' : 'bg-gradient-to-br from-[#710117] to-[#a20021] hover:shadow-[0_4px_12px_rgba(199,54,54,0.468)]'} text-white border-none px-[20px] py-[14px] rounded-[8px] text-[0.9rem] font-[500] cursor-pointer transition-all duration-200 ease hover:-translate-y-[1px]`}
                                onClick={() => handleManageTracking(doc)}
                              >
                                {doc.tracking.isActive ? 'Manage Tracking' : 'View Details'}
                              </button>
                            </div>
                          </div>
                        );
                        })}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className={`w-full border-collapse ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a]' : 'bg-white border-[#e9ecef]'} rounded-[8px] overflow-hidden border border-solid`}>
                          <thead>
                            <tr className={`${isDarkMode ? 'bg-gradient-to-br from-[#1a1a1a] to-[#252525]' : 'bg-gradient-to-br from-[#710117] to-[#a20021]'}`}>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Document Name</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Document ID</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Owner</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Started</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Last Updated</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Receiving Status</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Result Status</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Steps</th>
                              <th className={`px-[16px] py-[16px] text-left ${isDarkMode ? 'text-[#ef5350]' : 'text-white'} font-[600] text-[14px] uppercase tracking-[0.025em]`}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(trackingViewMode === 'active' ? trackedDocuments : completedDocuments)
                              .filter(doc => {
                                if (!trackingSearchTerm) return true;
                                const searchLower = trackingSearchTerm.toLowerCase();
                                const displayName = getDocumentName(doc);
                                return (
                                  displayName.toLowerCase().includes(searchLower) ||
                                  doc.id.toLowerCase().includes(searchLower) ||
                                  doc.tracking?.receivingStatus?.toLowerCase().includes(searchLower) ||
                                  doc.tracking?.resultStatus?.toLowerCase().includes(searchLower)
                                );
                              })
                              .map((doc) => {
                                const displayName = getDocumentName(doc);
                                return (
                                  <tr key={doc.id} className={`${isDarkMode ? 'border-b-[#3a3a3a] hover:bg-[#2a2a2a]' : 'border-b-[#e9ecef] hover:bg-[#f8f9fa]'} border-b border-b-solid transition-all duration-150`}>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} text-[14px] font-[500]`}>{displayName}</td>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#aaa]' : 'text-[#6c757d]'} text-[14px]`}>{doc.id}</td>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} text-[14px]`}>{doc.owner.name || doc.owner.id}</td>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#aaa]' : 'text-[#6c757d]'} text-[14px]`}>{formatDate(doc.tracking.dateStarted)}</td>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#aaa]' : 'text-[#6c757d]'} text-[14px]`}>{formatDate(doc.tracking.lastUpdated)}</td>
                                    <td className="px-[16px] py-[16px]">
                                      {doc.tracking.receivingStatus ? (
                                        <span 
                                          className="text-white px-[8px] py-[4px] rounded-[4px] text-[12px] inline-block"
                                          style={{ 
                                            backgroundColor: getTrackingStatusColor(doc.tracking.receivingStatus)
                                          }}
                                        >
                                          {doc.tracking.receivingStatus}
                                        </span>
                                      ) : (
                                        <span className={`${isDarkMode ? 'text-[#666]' : 'text-[#999]'}`}>-</span>
                                      )}
                                    </td>
                                    <td className="px-[16px] py-[16px]">
                                      {doc.tracking.resultStatus ? (
                                        <span 
                                          className="text-white px-[8px] py-[4px] rounded-[4px] text-[12px] inline-block"
                                          style={{ 
                                            backgroundColor: getTrackingStatusColor(doc.tracking.resultStatus)
                                          }}
                                        >
                                          {doc.tracking.resultStatus}
                                        </span>
                                      ) : (
                                        <span className={`${isDarkMode ? 'text-[#666]' : 'text-[#999]'}`}>-</span>
                                      )}
                                    </td>
                                    <td className={`px-[16px] py-[16px] ${isDarkMode ? 'text-[#aaa]' : 'text-[#6c757d]'} text-[14px]`}>{doc.tracking.steps.length}</td>
                                    <td className="px-[16px] py-[16px]">
                                      <button 
                                        className={`${isDarkMode ? 'bg-[#ef5350] hover:bg-[#e53935]' : 'bg-[#710117] hover:bg-[#8b0119]'} text-white border-none px-[16px] py-[8px] rounded-[6px] text-[0.85rem] font-[500] cursor-pointer transition-all duration-200 ease hover:-translate-y-[1px]`}
                                        onClick={() => handleManageTracking(doc)}
                                      >
                                        {doc.tracking.isActive ? 'Manage' : 'View'}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* System Logs Section */}
              {activeSection === 'logs' && (
                <div className={`${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>
                  <div className={`mb-[24px] p-[24px] ${isDarkMode ? 'bg-[#1a1a1a] border-[#333]' : 'bg-white border-[#e9ecef]'} border-b-[2px] border-b-solid rounded-t-[12px]`}>
                    <h2 className={`text-[28px] font-[700] m-0 mb-[4px] ${isDarkMode ? 'text-gray-200' : 'text-[#333]'}`}>System Logs</h2>
                    <p className={`text-[14px] m-0 ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>Monitor all system activities and API requests</p>
                  </div>

                  {/* Log Search */}
                  <div className="relative mb-[20px]">
                    <input
                      type="text"
                      placeholder="Search logs by operation, user, endpoint..."
                      value={logSearchTerm}
                      onChange={(e) => setLogSearchTerm(e.target.value)}
                      className={`w-full px-[16px] py-[12px] pr-[40px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#333] text-gray-200 placeholder:text-gray-500' : 'bg-white border-[#e9ecef] text-[#333] placeholder:text-[#999]'} border-[2px] border-solid rounded-[8px] text-[14px] transition-all duration-200 ease focus:outline-none ${isDarkMode ? 'focus:border-[#ef5350] focus:shadow-[0_0_0_3px_rgba(239,83,80,0.1)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'}`}
                    />
                    {logSearchTerm && (
                      <button 
                        onClick={() => setLogSearchTerm('')}
                        className={`absolute right-[8px] top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer p-[4px] flex items-center justify-center ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#6c757d] hover:text-[#710117]'} transition-colors duration-200`}
                      >
                        <ion-icon name="close-outline" style={{ fontSize: '20px' }}></ion-icon>
                      </button>
                    )}
                  </div>

                  {/* Log Filters */}
                  <div className={`flex gap-[16px] items-center mb-[20px] p-[16px] ${isDarkMode ? 'bg-[#1a1a1a] border-[rgba(255,255,255,0.1)]' : 'bg-[#f8f9fa] border-transparent'} border border-solid rounded-[8px] flex-wrap`}>
                    <div className="flex items-center gap-[8px]">
                      <label className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} whitespace-nowrap text-[14px]`}>Log Level:</label>
                      <select 
                        value={logLevelFilter}
                        onChange={(e) => {
                          setLogLevelFilter(e.target.value);
                          setShowErrorsOnly(e.target.value === 'error');
                        }}
                        className={`px-[12px] py-[8px] ${isDarkMode ? 'bg-[#2a2a2a] border-[rgba(255,255,255,0.2)] text-white' : 'bg-white border-[#dee2e6] text-[#495057]'} border border-solid rounded-[6px] cursor-pointer text-[14px] transition-all duration-200 ${isDarkMode ? 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.3)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'} focus:outline-none`}
                      >
                        <option value="">All Levels</option>
                        <option value="info">Info</option>
                        <option value="warn">Warning</option>
                        <option value="error">Error</option>
                        <option value="debug">Debug</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-[8px]">
                      <label className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} whitespace-nowrap text-[14px]`}>Limit:</label>
                      <select 
                        value={logLimit}
                        onChange={(e) => setLogLimit(parseInt(e.target.value))}
                        className={`px-[12px] py-[8px] ${isDarkMode ? 'bg-[#2a2a2a] border-[rgba(255,255,255,0.2)] text-white' : 'bg-white border-[#dee2e6] text-[#495057]'} border border-solid rounded-[6px] cursor-pointer text-[14px] transition-all duration-200 ${isDarkMode ? 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.3)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'} focus:outline-none`}
                      >
                        <option value="50">50 logs</option>
                        <option value="100">100 logs</option>
                        <option value="200">200 logs</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-[8px]">
                      <label className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} whitespace-nowrap text-[14px]`}>Start Date:</label>
                      <input
                        type="date"
                        value={logStartDate}
                        onChange={(e) => setLogStartDate(e.target.value)}
                        className={`px-[12px] py-[8px] ${isDarkMode ? 'bg-[#2a2a2a] border-[rgba(255,255,255,0.2)] text-white' : 'bg-white border-[#dee2e6] text-[#495057]'} border border-solid rounded-[6px] cursor-pointer text-[14px] transition-all duration-200 ${isDarkMode ? 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.3)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'} focus:outline-none`}
                      />
                    </div>
                    <div className="flex items-center gap-[8px]">
                      <label className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} whitespace-nowrap text-[14px]`}>End Date:</label>
                      <input
                        type="date"
                        value={logEndDate}
                        onChange={(e) => setLogEndDate(e.target.value)}
                        className={`px-[12px] py-[8px] ${isDarkMode ? 'bg-[#2a2a2a] border-[rgba(255,255,255,0.2)] text-white' : 'bg-white border-[#dee2e6] text-[#495057]'} border border-solid rounded-[6px] cursor-pointer text-[14px] transition-all duration-200 ${isDarkMode ? 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.3)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'} focus:outline-none`}
                      />
                    </div>
                    <div className="flex items-center gap-[8px]">
                      <label className={`font-[500] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} whitespace-nowrap text-[14px]`}>Sort:</label>
                      <select 
                        value={logSortOrder}
                        onChange={(e) => setLogSortOrder(e.target.value)}
                        className={`px-[12px] py-[8px] ${isDarkMode ? 'bg-[#2a2a2a] border-[rgba(255,255,255,0.2)] text-white' : 'bg-white border-[#dee2e6] text-[#495057]'} border border-solid rounded-[6px] cursor-pointer text-[14px] transition-all duration-200 ${isDarkMode ? 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.3)]' : 'focus:border-[#710117] focus:shadow-[0_0_0_3px_rgba(113,1,23,0.1)]'} focus:outline-none`}
                      >
                        <option value="desc">Newest First</option>
                        <option value="asc">Oldest First</option>
                      </select>
                    </div>
                    <button 
                      className="flex items-center gap-[6px] px-[16px] py-[8px] bg-[#710117] text-white border-none rounded-[6px] cursor-pointer text-[14px] font-[500] transition-all duration-200 hover:bg-[#8b0119] hover:-translate-y-[1px]"
                      onClick={() => {
                        // Force reload logs
                        const loadLogs = async () => {
                          setLoading(true);
                          setError('');
                          try {
                            const filters = {
                              level: logLevelFilter || (showErrorsOnly ? 'error' : undefined),
                              limit: logLimit,
                              userId: logUserFilter || undefined,
                              startDate: logStartDate || undefined,
                              endDate: logEndDate || undefined
                            };
                            const logsResponse = await apiService.getSystemLogs(filters);
                            if (logsResponse.success && logsResponse.logs) {
                              setSystemLogs(logsResponse.logs);
                            } else {
                              setSystemLogs([]);
                            }
                          } catch (err) {
                            console.error('Failed to load system logs:', err);
                            if (err.message.includes('Failed to fetch') || err.message.includes('ERR_BLOCKED_BY_CLIENT')) {
                              setError('⚠️ Unable to load logs. This may be blocked by an ad blocker or browser extension. Please disable it for this site or whitelist /api/logs endpoint.');
                            } else {
                              setError('Failed to load system logs: ' + err.message);
                            }
                            setSystemLogs([]);
                          } finally {
                            setLoading(false);
                          }
                        };
                        loadLogs();
                      }}
                    >
                      <ion-icon name="refresh-outline"></ion-icon>
                      Refresh
                    </button>
                    <button 
                      className={`flex items-center gap-[6px] px-[16px] py-[8px] ${isDarkMode ? 'bg-[#4a4a4a] hover:bg-[#5a5a5a]' : 'bg-[#6c757d] hover:bg-[#5a6268]'} text-white border-none rounded-[6px] cursor-pointer text-[14px] font-[500] transition-all duration-200 hover:-translate-y-[1px] ml-auto`}
                      onClick={() => {
                        // Clear all filters
                        setLogSearchTerm('');
                        setLogLevelFilter('');
                        setLogUserFilter('');
                        setLogStartDate('');
                        setLogEndDate('');
                        setLogSortOrder('desc');
                        setLogLimit(100);
                        setShowErrorsOnly(false);
                      }}
                    >
                      <ion-icon name="close-circle-outline"></ion-icon>
                      Clear Filters
                    </button>
                  </div>

                  <div className={`${isDarkMode ? 'bg-[#1a1a1a] border-[rgba(255,255,255,0.1)] shadow-[0_1px_3px_rgba(0,0,0,0.3)]' : 'bg-white border-transparent shadow-[0_1px_3px_rgba(0,0,0,0.1)]'} border border-solid rounded-[8px] overflow-hidden`}>
                    {!systemLogs || systemLogs.length === 0 ? (
                      <div className={`text-center py-[40px] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>
                        <p>No logs available</p>
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-[13px]">
                        <thead className={`${isDarkMode ? 'bg-[#2a2a2a] border-b-[rgba(255,255,255,0.1)]' : 'bg-[#f8f9fa] border-b-[#dee2e6]'} border-b-[2px] border-b-solid`}>
                          <tr>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Timestamp</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Level</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Operation</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>User</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Method</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Endpoint</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Status</th>
                            <th className={`px-[12px] py-[12px] text-left font-[600] ${isDarkMode ? 'text-white' : 'text-[#495057]'} whitespace-nowrap`}>Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {systemLogs
                            .filter(log => {
                              if (!logSearchTerm) return true;
                              const searchLower = logSearchTerm.toLowerCase();
                              return (
                                log.operation?.toLowerCase().includes(searchLower) ||
                                log.endpoint?.toLowerCase().includes(searchLower) ||
                                log.user?.name?.toLowerCase().includes(searchLower) ||
                                log.user?.email?.toLowerCase().includes(searchLower) ||
                                log.user?.firstName?.toLowerCase().includes(searchLower) ||
                                log.user?.lastName?.toLowerCase().includes(searchLower) ||
                                log.method?.toLowerCase().includes(searchLower) ||
                                log.level?.toLowerCase().includes(searchLower)
                              );
                            })
                            .sort((a, b) => {
                              const timeA = new Date(a.timestamp).getTime();
                              const timeB = new Date(b.timestamp).getTime();
                              return logSortOrder === 'asc' ? timeA - timeB : timeB - timeA;
                            })
                            .map((log, idx) => (
                            <tr 
                              key={log.id || idx} 
                              className={`${isDarkMode ? 'border-b-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.03)]' : 'border-b-[#f1f3f5] hover:bg-[#f8f9fa]'} border-b border-b-solid transition-all duration-150 cursor-pointer`}
                              onClick={() => {
                                setSelectedLog(log);
                                setIsLogModalOpen(true);
                              }}
                            >
                              <td className={`px-[12px] py-[12px] align-middle ${isDarkMode ? 'text-[#999]' : 'text-[#6c757d]'} text-[12px] whitespace-nowrap`}>
                                {new Date(log.timestamp).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit'
                                })}
                              </td>
                              <td className="px-[12px] py-[12px] align-middle">
                                <span className={`inline-block px-[8px] py-[4px] rounded-[4px] text-[11px] font-[600] uppercase tracking-[0.5px] ${
                                  log.level === 'info' 
                                    ? isDarkMode ? 'bg-[rgba(52,152,219,0.2)] text-[#5dade2]' : 'bg-[#d1ecf1] text-[#0c5460]'
                                    : log.level === 'warn'
                                    ? isDarkMode ? 'bg-[rgba(241,196,15,0.2)] text-[#f4d03f]' : 'bg-[#fff3cd] text-[#856404]'
                                    : log.level === 'error'
                                    ? isDarkMode ? 'bg-[rgba(231,76,60,0.2)] text-[#ec7063]' : 'bg-[#f8d7da] text-[#721c24]'
                                    : isDarkMode ? 'bg-[rgba(155,89,182,0.2)] text-[#af7ac5]' : 'bg-[#e2e3e5] text-[#383d41]'
                                }`}>
                                  {log.level?.toUpperCase()}
                                </span>
                              </td>
                              <td className={`px-[12px] py-[12px] align-middle font-[500] ${isDarkMode ? 'text-white' : 'text-[#212529]'}`}>{log.operation || log.message}</td>
                              <td className={`px-[12px] py-[12px] align-middle`}>
                                {log.user && (log.user.uid || log.user.email || log.user.name || log.user.firstName || log.user.lastName) ? (
                                  <div className="flex flex-col gap-[2px]">
                                    <div className={`font-[500] ${isDarkMode ? 'text-white' : 'text-[#212529]'}`}>
                                      {log.user.firstName && log.user.lastName 
                                        ? `${log.user.firstName} ${log.user.middleName ? log.user.middleName + ' ' : ''}${log.user.lastName}`
                                        : log.user.name || log.user.email || 'Unknown User'
                                      }
                                    </div>
                                    {log.user.email && (log.user.firstName || log.user.name) && (
                                      <div className={`text-[11px] ${isDarkMode ? 'text-[#999]' : 'text-[#6c757d]'}`}>{log.user.email}</div>
                                    )}
                                  </div>
                                ) : (
                                  <span className={`${isDarkMode ? 'text-[#666]' : 'text-[#adb5bd]'} italic`}>Anonymous</span>
                                )}
                              </td>
                              <td className="px-[12px] py-[12px] align-middle">
                                <span className={`inline-block px-[8px] py-[3px] rounded-[3px] text-[11px] font-[600] font-mono ${
                                  log.method?.toLowerCase() === 'get'
                                    ? isDarkMode ? 'bg-[rgba(52,152,219,0.2)] text-[#5dade2]' : 'bg-[#d4edda] text-[#155724]'
                                    : log.method?.toLowerCase() === 'post'
                                    ? isDarkMode ? 'bg-[rgba(52,152,219,0.2)] text-[#5dade2]' : 'bg-[#d1ecf1] text-[#0c5460]'
                                    : log.method?.toLowerCase() === 'put' || log.method?.toLowerCase() === 'patch'
                                    ? isDarkMode ? 'bg-[rgba(241,196,15,0.2)] text-[#f4d03f]' : 'bg-[#fff3cd] text-[#856404]'
                                    : log.method?.toLowerCase() === 'delete'
                                    ? isDarkMode ? 'bg-[rgba(231,76,60,0.2)] text-[#ec7063]' : 'bg-[#f8d7da] text-[#721c24]'
                                    : isDarkMode ? 'bg-[rgba(155,89,182,0.2)] text-[#af7ac5]' : 'bg-[#e2e3e5] text-[#383d41]'
                                }`}>
                                  {log.method}
                                </span>
                              </td>
                              <td className={`px-[12px] py-[12px] align-middle font-mono text-[12px] ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'} max-w-[300px] overflow-hidden text-ellipsis whitespace-nowrap`}>{log.endpoint}</td>
                              <td className="px-[12px] py-[12px] align-middle">
                                <span className={`inline-block px-[8px] py-[3px] rounded-[3px] text-[11px] font-[600] font-mono ${
                                  Math.floor(log.statusCode / 100) === 2
                                    ? isDarkMode ? 'bg-[rgba(52,152,219,0.2)] text-[#5dade2]' : 'bg-[#d4edda] text-[#155724]'
                                    : Math.floor(log.statusCode / 100) === 3
                                    ? isDarkMode ? 'bg-[rgba(52,152,219,0.2)] text-[#5dade2]' : 'bg-[#d1ecf1] text-[#0c5460]'
                                    : Math.floor(log.statusCode / 100) === 4
                                    ? isDarkMode ? 'bg-[rgba(241,196,15,0.2)] text-[#f4d03f]' : 'bg-[#fff3cd] text-[#856404]'
                                    : isDarkMode ? 'bg-[rgba(231,76,60,0.2)] text-[#ec7063]' : 'bg-[#f8d7da] text-[#721c24]'
                                }`}>
                                  {log.statusCode}
                                </span>
                              </td>
                              <td className={`px-[12px] py-[12px] align-middle ${isDarkMode ? 'text-[#ccc]' : 'text-[#495057]'}`}>{log.responseTime}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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

      {/* Log Details Modal */}
      <LogDetailsModal
        log={selectedLog}
        isOpen={isLogModalOpen}
        onClose={() => {
          setIsLogModalOpen(false);
          setSelectedLog(null);
        }}
      />

      {/* Create Announcement Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 w-full h-full bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000] backdrop-blur-[4px]" onClick={closeCreateModal}>
          <div 
            className={`grid grid-cols-[1.2fr_1fr] grid-rows-[auto_1fr] gap-0 ${isDarkMode ? 'bg-[#1a1a1a] border-[rgba(255,255,255,0.1)]' : 'bg-[#fff8f8] border-[#2020208a]'} border-[2px] border-solid rounded-[20px] w-full max-w-[1400px] h-[90vh] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.3)]`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header - Spans both columns */}
            <div className={`col-span-2 row-start-1 flex items-center justify-between px-[2.7em] py-[1.5em] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-[#9e1d1d] border-[#e9ecef]'} border-b border-b-solid m-0 rounded-t-[12px] sticky top-0 z-10`}>
              <h2 className={`m-0 text-start text-[1.5rem] font-[600] ${isDarkMode ? 'text-white' : 'text-white'}`}>Create New Announcement</h2>
              <button 
                className={`${isDarkMode ? 'bg-[#3a3a3a] border-[#555] hover:bg-[#555] hover:border-[#666]' : 'bg-[rgba(255,255,255,0.2)] border-[rgba(255,255,255,0.3)] hover:bg-[rgba(255,255,255,0.3)]'} border border-solid text-white w-[32px] h-[32px] rounded-[6px] cursor-pointer flex items-center justify-center text-[18px] transition-all duration-200 ease p-0 hover:scale-105`}
                onClick={closeCreateModal}
              >
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>

            {/* Editor Container - Left Column */}
            <div className={`col-start-1 row-start-2 overflow-y-auto px-[24px] py-[20px] min-h-0 ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#fff8f8]'}`}>
              <div className="flex flex-col">
                <AnnouncementEditor
                  title={newAnnouncement.title}
                  content={newAnnouncement.content}
                  onTitleChange={(value) => setNewAnnouncement({ ...newAnnouncement, title: value })}
                  onContentChange={(value) => setNewAnnouncement({ ...newAnnouncement, content: value })}
                />
                
                {/* Scheduling Options */}
                <div className={`${isDarkMode ? 'bg-[linear-gradient(135deg,#2a2a2a_0%,#1a1a1a_100%)] border-[#3a3a3a]' : 'bg-[linear-gradient(135deg,#fff_0%,#f8f9fa_100%)] border-[#e9ecef]'} border-[2px] border-solid rounded-[12px] p-[1.5rem] my-[1.5rem] shadow-[0_2px_8px_rgba(0,0,0,0.05)]`}>
                <h4 className={`${isDarkMode ? 'text-[#ef5350]' : 'text-[#710117]'} text-[18px] font-[700] m-0 mb-[1.25rem] pb-[0.75rem] border-b-[3px] ${isDarkMode ? 'border-b-[#ef5350]' : 'border-b-[#710117]'} border-b-solid flex items-center gap-[0.5rem] before:content-['📅'] before:text-[22px]`}>
                  Announcement Scheduling
                </h4>
                <div className="flex flex-col gap-[1.25rem]">
                  <div className={`flex flex-col gap-[0.75rem] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-white border-[#dee2e6]'} p-[1rem] rounded-[8px] border border-solid`}>
                    <label className={`flex items-center px-[1rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a] hover:bg-[#282828] hover:border-[#444]' : 'bg-[#f8f9fa] border-[#dee2e6] hover:bg-[#e9ecef] hover:border-[#adb5bd]'} border-[2px] border-solid rounded-[8px] cursor-pointer transition-all duration-200 ease relative hover:translate-x-[4px] ${newAnnouncement.scheduleType === 'immediate' ? (isDarkMode ? 'bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] !border-[#ef5350] shadow-[0_2px_8px_rgba(239,83,80,0.15)]' : 'bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] !border-[#710117] shadow-[0_2px_8px_rgba(113,1,23,0.15)]') : ''}`}>
                      <input
                        type="radio"
                        name="scheduleType"
                        value="immediate"
                        checked={newAnnouncement.scheduleType === 'immediate'}
                        onChange={(e) => {
                          const now = new Date();
                          const gmt8Time = new Date(now.getTime() + (8 * 60 * 60 * 1000));
                          const dateStr = gmt8Time.toISOString().split('T')[0];
                          const timeStr = gmt8Time.toISOString().split('T')[1].substring(0, 5);
                          
                          setNewAnnouncement({ 
                            ...newAnnouncement, 
                            scheduleType: e.target.value,
                            scheduledStartDate: dateStr,
                            scheduledStartTime: timeStr
                          });
                        }}
                        className="w-[20px] h-[20px] mr-[12px] cursor-pointer"
                        style={{ accentColor: isDarkMode ? '#ef5350' : '#710117' }}
                      />
                      <span className={`${newAnnouncement.scheduleType === 'immediate' ? (isDarkMode ? 'text-[#ef5350] font-[600]' : 'text-[#710117] font-[600]') : (isDarkMode ? 'text-gray-300' : 'text-[#495057]')} text-[15px] font-[500] transition-all duration-200`}>Show now and hide after one week</span>
                    </label>
                    <label className={`flex items-center px-[1rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a] hover:bg-[#282828] hover:border-[#444]' : 'bg-[#f8f9fa] border-[#dee2e6] hover:bg-[#e9ecef] hover:border-[#adb5bd]'} border-[2px] border-solid rounded-[8px] cursor-pointer transition-all duration-200 ease relative hover:translate-x-[4px] ${newAnnouncement.scheduleType === 'hidden' ? (isDarkMode ? 'bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] !border-[#ef5350] shadow-[0_2px_8px_rgba(239,83,80,0.15)]' : 'bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] !border-[#710117] shadow-[0_2px_8px_rgba(113,1,23,0.15)]') : ''}`}>
                      <input
                        type="radio"
                        name="scheduleType"
                        value="hidden"
                        checked={newAnnouncement.scheduleType === 'hidden'}
                        onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduleType: e.target.value })}
                        className="w-[20px] h-[20px] mr-[12px] cursor-pointer"
                        style={{ accentColor: isDarkMode ? '#ef5350' : '#710117' }}
                      />
                      <span className={`${newAnnouncement.scheduleType === 'hidden' ? (isDarkMode ? 'text-[#ef5350] font-[600]' : 'text-[#710117] font-[600]') : (isDarkMode ? 'text-gray-300' : 'text-[#495057]')} text-[15px] font-[500] transition-all duration-200`}>Hide for now</span>
                    </label>
                    <label className={`flex items-center px-[1rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a] hover:bg-[#282828] hover:border-[#444]' : 'bg-[#f8f9fa] border-[#dee2e6] hover:bg-[#e9ecef] hover:border-[#adb5bd]'} border-[2px] border-solid rounded-[8px] cursor-pointer transition-all duration-200 ease relative hover:translate-x-[4px] ${newAnnouncement.scheduleType === 'scheduled' ? (isDarkMode ? 'bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] !border-[#ef5350] shadow-[0_2px_8px_rgba(239,83,80,0.15)]' : 'bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] !border-[#710117] shadow-[0_2px_8px_rgba(113,1,23,0.15)]') : ''}`}>
                      <input
                        type="radio"
                        name="scheduleType"
                        value="scheduled"
                        checked={newAnnouncement.scheduleType === 'scheduled'}
                        onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduleType: e.target.value })}
                        className="w-[20px] h-[20px] mr-[12px] cursor-pointer"
                        style={{ accentColor: isDarkMode ? '#ef5350' : '#710117' }}
                      />
                      <span className={`${newAnnouncement.scheduleType === 'scheduled' ? (isDarkMode ? 'text-[#ef5350] font-[600]' : 'text-[#710117] font-[600]') : (isDarkMode ? 'text-gray-300' : 'text-[#495057]')} text-[15px] font-[500] transition-all duration-200`}>Schedule for specific date/time</span>
                    </label>
                    <label className={`flex items-center px-[1rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a] hover:bg-[#282828] hover:border-[#444]' : 'bg-[#f8f9fa] border-[#dee2e6] hover:bg-[#e9ecef] hover:border-[#adb5bd]'} border-[2px] border-solid rounded-[8px] cursor-pointer transition-all duration-200 ease relative hover:translate-x-[4px] ${newAnnouncement.scheduleType === 'permanent' ? (isDarkMode ? 'bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] !border-[#ef5350] shadow-[0_2px_8px_rgba(239,83,80,0.15)]' : 'bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] !border-[#710117] shadow-[0_2px_8px_rgba(113,1,23,0.15)]') : ''}`}>
                      <input
                        type="radio"
                        name="scheduleType"
                        value="permanent"
                        checked={newAnnouncement.scheduleType === 'permanent'}
                        onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduleType: e.target.value })}
                        className="w-[20px] h-[20px] mr-[12px] cursor-pointer"
                        style={{ accentColor: isDarkMode ? '#ef5350' : '#710117' }}
                      />
                      <span className={`${newAnnouncement.scheduleType === 'permanent' ? (isDarkMode ? 'text-[#ef5350] font-[600]' : 'text-[#710117] font-[600]') : (isDarkMode ? 'text-gray-300' : 'text-[#495057]')} text-[15px] font-[500] transition-all duration-200`}>Keep visible permanently</span>
                    </label>
                  </div>
                  
                  {newAnnouncement.scheduleType === 'scheduled' && (
                    <div className={`${isDarkMode ? 'bg-[#2a2a2a] border-[#ef5350]' : 'bg-white border-[#710117]'} border-[2px] border-solid rounded-[10px] p-[1.5rem] mt-[1rem] shadow-[0_4px_12px_rgba(113,1,23,0.1)]`}>
                      <div className="mb-[1.5rem] last:mb-0">
                        <h5 className={`${isDarkMode ? 'text-[#ef5350] bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] border-l-[#ef5350]' : 'text-[#710117] bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] border-l-[#710117]'} text-[15px] font-[700] mb-[1rem] px-[0.75rem] py-[0.5rem] border-l-[4px] border-l-solid rounded-[4px] flex items-center gap-[0.5rem] before:content-['🕒'] before:text-[18px]`}>
                          Start Date & Time
                        </h5>
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[1rem]">
                          <div className="flex flex-col">
                            <label className={`block ${isDarkMode ? 'text-gray-400' : 'text-[#495057]'} text-[13px] font-[600] mb-[0.5rem] uppercase tracking-[0.5px]`}>Date:</label>
                            <input
                              type="date"
                              value={newAnnouncement.scheduledStartDate}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduledStartDate: e.target.value })}
                              min={new Date().toISOString().split('T')[0]}
                              className={`w-full px-[0.75rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] text-gray-200 hover:border-[#444] focus:border-[#ef5350] focus:shadow-[0_0_0_0.25rem_rgba(239,83,80,0.15)] focus:bg-[#2a1a1a]' : 'bg-white border-[#ced4da] text-[#495057] hover:border-[#adb5bd] focus:border-[#710117] focus:shadow-[0_0_0_0.25rem_rgba(113,1,23,0.15)] focus:bg-[#fff5f5]'} border-[2px] border-solid rounded-[6px] text-[14px] font-[500] transition-all duration-200 ease focus:outline-none`}
                            />
                          </div>
                          <div className="flex flex-col">
                            <label className={`block ${isDarkMode ? 'text-gray-400' : 'text-[#495057]'} text-[13px] font-[600] mb-[0.5rem] uppercase tracking-[0.5px]`}>Time:</label>
                            <input
                              type="time"
                              value={newAnnouncement.scheduledStartTime}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduledStartTime: e.target.value })}
                              className={`w-full px-[0.75rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] text-gray-200 hover:border-[#444] focus:border-[#ef5350] focus:shadow-[0_0_0_0.25rem_rgba(239,83,80,0.15)] focus:bg-[#2a1a1a]' : 'bg-white border-[#ced4da] text-[#495057] hover:border-[#adb5bd] focus:border-[#710117] focus:shadow-[0_0_0_0.25rem_rgba(113,1,23,0.15)] focus:bg-[#fff5f5]'} border-[2px] border-solid rounded-[6px] text-[14px] font-[500] transition-all duration-200 ease focus:outline-none`}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="mb-[1.5rem] last:mb-0">
                        <h5 className={`${isDarkMode ? 'text-[#ef5350] bg-[linear-gradient(135deg,#2a1a1a_0%,#3a1515_100%)] border-l-[#ef5350]' : 'text-[#710117] bg-[linear-gradient(135deg,#fff5f5_0%,#ffe5e5_100%)] border-l-[#710117]'} text-[15px] font-[700] mb-[1rem] px-[0.75rem] py-[0.5rem] border-l-[4px] border-l-solid rounded-[4px] flex items-center gap-[0.5rem] before:content-['🕒'] before:text-[18px]`}>
                          End Date & Time
                        </h5>
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[1rem]">
                          <div className="flex flex-col">
                            <label className={`block ${isDarkMode ? 'text-gray-400' : 'text-[#495057]'} text-[13px] font-[600] mb-[0.5rem] uppercase tracking-[0.5px]`}>Date:</label>
                            <input
                              type="date"
                              value={newAnnouncement.scheduledEndDate}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduledEndDate: e.target.value })}
                              min={newAnnouncement.scheduledStartDate || new Date().toISOString().split('T')[0]}
                              className={`w-full px-[0.75rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] text-gray-200 hover:border-[#444] focus:border-[#ef5350] focus:shadow-[0_0_0_0.25rem_rgba(239,83,80,0.15)] focus:bg-[#2a1a1a]' : 'bg-white border-[#ced4da] text-[#495057] hover:border-[#adb5bd] focus:border-[#710117] focus:shadow-[0_0_0_0.25rem_rgba(113,1,23,0.15)] focus:bg-[#fff5f5]'} border-[2px] border-solid rounded-[6px] text-[14px] font-[500] transition-all duration-200 ease focus:outline-none`}
                            />
                          </div>
                          <div className="flex flex-col">
                            <label className={`block ${isDarkMode ? 'text-gray-400' : 'text-[#495057]'} text-[13px] font-[600] mb-[0.5rem] uppercase tracking-[0.5px]`}>Time:</label>
                            <input
                              type="time"
                              value={newAnnouncement.scheduledEndTime}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, scheduledEndTime: e.target.value })}
                              className={`w-full px-[0.75rem] py-[0.75rem] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] text-gray-200 hover:border-[#444] focus:border-[#ef5350] focus:shadow-[0_0_0_0.25rem_rgba(239,83,80,0.15)] focus:bg-[#2a1a1a]' : 'bg-white border-[#ced4da] text-[#495057] hover:border-[#adb5bd] focus:border-[#710117] focus:shadow-[0_0_0_0.25rem_rgba(113,1,23,0.15)] focus:bg-[#fff5f5]'} border-[2px] border-solid rounded-[6px] text-[14px] font-[500] transition-all duration-200 ease focus:outline-none`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className={`${isDarkMode ? 'bg-[#2a2a2a] border-[#ef5350]' : 'bg-white border-[#ffc107]'} p-[1rem] rounded-[8px] border-[2px] border-solid mt-[1rem]`}>
                    <label className={`flex items-center cursor-pointer font-[600] ${isDarkMode ? 'text-gray-300 hover:text-[#ef5350]' : 'text-[#495057] hover:text-[#710117]'} text-[15px] transition-colors duration-200`}>
                      <input
                        type="checkbox"
                        checked={newAnnouncement.isPinned}
                        onChange={(e) => setNewAnnouncement({ ...newAnnouncement, isPinned: e.target.checked })}
                        className="w-[20px] h-[20px] mr-[10px] cursor-pointer"
                        style={{ accentColor: '#ffc107' }}
                      />
                      <span>📌 Pin to top (always visible to users)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-center gap-[1em] px-[7.5em] mt-auto pt-[1.5em] pb-[1.5em]">
                <button 
                  className={`flex-1 cursor-pointer rounded-[8px] border-none outline-none max-w-[300px] font-[500] py-[1em] transition-all duration-200 ease ${isDarkMode ? 'bg-[#ef5350] text-white hover:bg-[#f44336] hover:shadow-[0_4px_12px_rgba(239,83,80,0.4)]' : 'bg-[#97001e] text-white hover:bg-[#720017] hover:shadow-[0_4px_12px_rgba(151,0,30,0.4)]'}`}
                  onClick={() => saveAnnouncement(newAnnouncement)}
                  disabled={isSavingAnnouncement}
                  style={{ 
                    opacity: isSavingAnnouncement ? 0.6 : 1,
                    cursor: isSavingAnnouncement ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isSavingAnnouncement ? 'Creating...' : 'Create Announcement'}
                </button>
                <button 
                  className={`flex-1 cursor-pointer rounded-[8px] border-none outline-none max-w-[300px] font-[500] py-[1em] transition-all duration-200 ease ${isDarkMode ? 'bg-[#3a3a3a] text-gray-300 hover:bg-[#444] hover:text-white' : 'bg-[#e9ecef] text-[#495057] hover:bg-[#dee2e6]'}`}
                  onClick={closeCreateModal}
                >
                  Cancel
                </button>
              </div>
              </div>
            </div>

            {/* Attachments Sidebar - Right Column */}
            <div className={`col-start-2 row-start-2 flex flex-col ${isDarkMode ? 'border-l-[#3a3a3a] bg-[#404040]' : 'border-l-[#e9ecef] bg-[#f8f9fa]'} border-l border-l-solid overflow-y-auto`}>
              <div className={`flex flex-col p-[16px] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
                <AttachmentManager
                  selectedFiles={selectedFiles}
                  existingAttachments={[]}
                  onFileSelect={handleFileSelect}
                  onRemoveFile={removeFile}
                  isEditMode={false}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Announcement Modal */}
      {isEditModalOpen && editingAnnouncement && (
        <div className="fixed inset-0 w-full h-full bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000] backdrop-blur-[4px]" onClick={closeEditModal}>
          <div 
            className={`grid grid-cols-[1.2fr_1fr] grid-rows-[auto_1fr] gap-0 ${isDarkMode ? 'bg-[#1a1a1a] border-[rgba(255,255,255,0.1)]' : 'bg-[#fff8f8] border-[#2020208a]'} border-[2px] border-solid rounded-[20px] w-full max-w-[1400px] h-[90vh] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.3)]`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header - Spans both columns */}
            <div className={`col-span-2 row-start-1 flex items-center justify-between px-[2.7em] py-[1.5em] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-[#9e1d1d] border-[#e9ecef]'} border-b border-b-solid m-0 rounded-t-[12px] sticky top-0 z-10`}>
              <h2 className={`m-0 text-start text-[1.5rem] font-[600] ${isDarkMode ? 'text-white' : 'text-white'}`}>Edit Announcement</h2>
              <button 
                className={`${isDarkMode ? 'bg-[#3a3a3a] border-[#555] hover:bg-[#555] hover:border-[#666]' : 'bg-[rgba(255,255,255,0.2)] border-[rgba(255,255,255,0.3)] hover:bg-[rgba(255,255,255,0.3)]'} border border-solid text-white w-[32px] h-[32px] rounded-[6px] cursor-pointer flex items-center justify-center text-[18px] transition-all duration-200 ease p-0 hover:scale-105`}
                onClick={closeEditModal}
              >
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>

            {/* Editor Container - Left Column */}
            <div className={`col-start-1 row-start-2 overflow-y-auto px-[24px] py-[20px] min-h-0 ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#fff8f8]'}`}>
              <div className="flex flex-col">
                <AnnouncementEditor
                  title={editingAnnouncement.title}
                  content={editingAnnouncement.content}
                  onTitleChange={(value) => setEditingAnnouncement({ ...editingAnnouncement, title: value })}
                  onContentChange={(value) => setEditingAnnouncement({ ...editingAnnouncement, content: value })}
                />
                
                {/* Scheduling Options */}
                <div className={`mt-[30px] p-[20px] rounded-[12px] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-[#f8f9fa] border-[#e5e7eb]'} border-[1px] border-solid`}>
                  <h4 className={`flex items-center gap-[10px] mt-0 mb-[16px] text-[16px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#1a1a1a]'}`}>
                    <ion-icon name="calendar-outline" style={{ fontSize: '20px' }}></ion-icon>
                    Announcement Scheduling
                  </h4>
                  <div className="flex flex-col gap-[12px]">
                    <label className={`flex items-center gap-[10px] p-[12px] rounded-[8px] cursor-pointer transition-colors ${isDarkMode ? 'hover:bg-[#3a3a3a]' : 'hover:bg-[#f0f0f0]'}`}>
                      <input
                        type="radio"
                        name="scheduleTypeEdit"
                        value="immediate"
                        checked={editingAnnouncement.scheduleType === 'immediate'}
                        onChange={(e) => {
                          const now = new Date();
                          const gmt8Time = new Date(now.getTime() + (8 * 60 * 60 * 1000));
                          const dateStr = gmt8Time.toISOString().split('T')[0];
                          const timeStr = gmt8Time.toISOString().split('T')[1].substring(0, 5);
                          
                          setEditingAnnouncement({ 
                            ...editingAnnouncement, 
                            scheduleType: e.target.value,
                            scheduledStartDate: dateStr,
                            scheduledStartTime: timeStr
                          });
                        }}
                      />
                      <span className={isDarkMode ? 'text-white' : 'text-[#374151]'}>Show now and hide after one week</span>
                    </label>
                    <label className={`flex items-center gap-[10px] p-[12px] rounded-[8px] cursor-pointer transition-colors ${isDarkMode ? 'hover:bg-[#3a3a3a]' : 'hover:bg-[#f0f0f0]'}`}>
                      <input
                        type="radio"
                        name="scheduleTypeEdit"
                        value="hidden"
                        checked={editingAnnouncement.scheduleType === 'hidden'}
                        onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduleType: e.target.value })}
                      />
                      <span className={isDarkMode ? 'text-white' : 'text-[#374151]'}>Hide for now</span>
                    </label>
                    <label className={`flex items-center gap-[10px] p-[12px] rounded-[8px] cursor-pointer transition-colors ${isDarkMode ? 'hover:bg-[#3a3a3a]' : 'hover:bg-[#f0f0f0]'}`}>
                      <input
                        type="radio"
                        name="scheduleTypeEdit"
                        value="scheduled"
                        checked={editingAnnouncement.scheduleType === 'scheduled'}
                        onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduleType: e.target.value })}
                      />
                      <span className={isDarkMode ? 'text-white' : 'text-[#374151]'}>Schedule for specific date/time</span>
                    </label>
                    <label className={`flex items-center gap-[10px] p-[12px] rounded-[8px] cursor-pointer transition-colors border-[2px] border-solid ${editingAnnouncement.scheduleType === 'permanent' ? (isDarkMode ? 'bg-[#3a3a3a] border-[#d97706]' : 'bg-[#fff3cd] border-[#ffa600]') : (isDarkMode ? 'border-[#3a3a3a] hover:bg-[#3a3a3a]' : 'border-[#e5e7eb] hover:bg-[#f0f0f0]')}`}>
                      <input
                        type="radio"
                        name="scheduleTypeEdit"
                        value="permanent"
                        checked={editingAnnouncement.scheduleType === 'permanent'}
                        onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduleType: e.target.value })}
                      />
                      <span className={isDarkMode ? 'text-white' : 'text-[#374151]'}>Keep visible permanently</span>
                    </label>
                  </div>
                  
                  {editingAnnouncement.scheduleType === 'scheduled' && (
                    <div className={`mt-[16px] p-[16px] rounded-[8px] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#ffffff]'}`}>
                      <div className="grid grid-cols-2 gap-[20px]">
                        <div>
                          <h5 className={`mt-0 mb-[12px] text-[14px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#374151]'}`}>Start Date & Time</h5>
                          <div className="flex flex-col gap-[8px]">
                            <div>
                              <label className={`text-[13px] font-[500] block mb-[4px] ${isDarkMode ? 'text-[#d1d5db]' : 'text-[#374151]'}`}>Date:</label>
                              <input
                                type="date"
                                value={editingAnnouncement.scheduledStartDate}
                                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduledStartDate: e.target.value })}
                                min={new Date().toISOString().split('T')[0]}
                                className={`w-full px-[8px] py-[6px] rounded-[6px] border-[1px] border-solid ${isDarkMode ? 'bg-[#2a2a2a] border-[#374151] text-white' : 'bg-white border-[#e5e7eb] text-[#374151]'}`}
                              />
                            </div>
                            <div>
                              <label className={`text-[13px] font-[500] block mb-[4px] ${isDarkMode ? 'text-[#d1d5db]' : 'text-[#374151]'}`}>Time:</label>
                              <input
                                type="time"
                                value={editingAnnouncement.scheduledStartTime}
                                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduledStartTime: e.target.value })}
                                className={`w-full px-[8px] py-[6px] rounded-[6px] border-[1px] border-solid ${isDarkMode ? 'bg-[#2a2a2a] border-[#374151] text-white' : 'bg-white border-[#e5e7eb] text-[#374151]'}`}
                              />
                            </div>
                          </div>
                        </div>
                        <div>
                          <h5 className={`mt-0 mb-[12px] text-[14px] font-[600] ${isDarkMode ? 'text-white' : 'text-[#374151]'}`}>End Date & Time</h5>
                          <div className="flex flex-col gap-[8px]">
                            <div>
                              <label className={`text-[13px] font-[500] block mb-[4px] ${isDarkMode ? 'text-[#d1d5db]' : 'text-[#374151]'}`}>Date:</label>
                              <input
                                type="date"
                                value={editingAnnouncement.scheduledEndDate}
                                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduledEndDate: e.target.value })}
                                min={editingAnnouncement.scheduledStartDate || new Date().toISOString().split('T')[0]}
                                className={`w-full px-[8px] py-[6px] rounded-[6px] border-[1px] border-solid ${isDarkMode ? 'bg-[#2a2a2a] border-[#374151] text-white' : 'bg-white border-[#e5e7eb] text-[#374151]'}`}
                              />
                            </div>
                            <div>
                              <label className={`text-[13px] font-[500] block mb-[4px] ${isDarkMode ? 'text-[#d1d5db]' : 'text-[#374151]'}`}>Time:</label>
                              <input
                                type="time"
                                value={editingAnnouncement.scheduledEndTime}
                                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, scheduledEndTime: e.target.value })}
                                className={`w-full px-[8px] py-[6px] rounded-[6px] border-[1px] border-solid ${isDarkMode ? 'bg-[#2a2a2a] border-[#374151] text-white' : 'bg-white border-[#e5e7eb] text-[#374151]'}`}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <label className={`flex items-center gap-[10px] mt-[16px] p-[12px] rounded-[8px] cursor-pointer transition-colors border-[2px] border-solid ${editingAnnouncement.isPinned ? (isDarkMode ? 'bg-[#3a3a3a] border-[#d97706]' : 'bg-[#fff3cd] border-[#ffa600]') : (isDarkMode ? 'border-[#3a3a3a] hover:bg-[#3a3a3a]' : 'border-[#e5e7eb] hover:bg-[#f0f0f0]')}`}>
                    <input
                      type="checkbox"
                      checked={editingAnnouncement.isPinned}
                      onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, isPinned: e.target.checked })}
                    />
                    <span className={isDarkMode ? 'text-white' : 'text-[#374151]'}>📌 Pin to top (always visible to users)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Attachments Panel - Right Column */}
            <div className={`col-start-2 row-start-2 overflow-y-auto px-[24px] py-[20px] min-h-0 border-l border-l-solid ${isDarkMode ? 'bg-[#1a1a1a] border-[#3a3a3a]' : 'bg-[#ffffff] border-[#e5e7eb]'}`}>
              <div className="flex flex-col h-full">
                <h3 className={`mt-0 mb-[16px] text-[18px] font-[600] flex items-center justify-between ${isDarkMode ? 'text-white' : 'text-[#1a1a1a]'}`}>
                  Attachments
                  <span className={`text-[14px] font-[500] ${isDarkMode ? 'text-[#9ca3af]' : 'text-[#6b7280]'}`}>{(editingAnnouncement.attachments?.length || 0) + selectedFiles.length}/4 files</span>
                </h3>
                <div className="flex-1 min-h-0 overflow-y-auto">
                  <AttachmentManager
                    selectedFiles={selectedFiles}
                    existingAttachments={editingAnnouncement.attachments || []}
                    onFileSelect={handleFileSelect}
                    onRemoveFile={removeFile}
                    onRemoveExistingAttachment={(index) => {
                      const updatedAttachments = editingAnnouncement.attachments.filter((_, i) => i !== index);
                      setEditingAnnouncement({ ...editingAnnouncement, attachments: updatedAttachments });
                    }}
                    isEditMode={true}
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons - Spans both columns */}
            <div className={`col-span-2 row-start-3 flex items-center justify-end gap-[12px] px-[2.7em] py-[1.5em] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-[#f8f9fa] border-[#e5e7eb]'} border-t border-t-solid rounded-b-[12px]`}>
              <button 
                className={`px-[24px] py-[10px] rounded-[8px] font-[600] cursor-pointer transition-all ${isDarkMode ? 'bg-[#3a3a3a] text-white border border-[#555] hover:bg-[#4a4a4a]' : 'bg-[#e5e7eb] text-[#374151] border border-[#d1d5db] hover:bg-[#d1d5db]'}`}
                onClick={closeEditModal}
              >
                Cancel
              </button>
              <button 
                className={`px-[24px] py-[10px] rounded-[8px] font-[600] cursor-pointer transition-all ${isSavingAnnouncement ? 'opacity-60 cursor-not-allowed' : ''} ${isDarkMode ? 'bg-[#d97706] text-white hover:bg-[#b45309]' : 'bg-[#9e1d1d] text-white hover:bg-[#7a1515]'}`}
                onClick={() => saveAnnouncement(editingAnnouncement)}
                disabled={isSavingAnnouncement}
              >
                {isSavingAnnouncement ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tracking Modal */}
      {showTrackingModal && selectedTrackingDocument && (
        <div className="modal-overlay" onClick={closeTrackingModal}>
          <div className="modal-content tracking-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Manage Document Tracking</h2>
              <button className="close-btn" onClick={closeTrackingModal}>
                <ion-icon name="close-outline"></ion-icon>
              </button>
            </div>
            <div className="tracking-modal-body">
              {/* Left Panel: Tracking Timeline */}
              <div className="tracking-timeline-panel">
                <h3>Tracking Timeline</h3>
                {selectedTrackingDocument.tracking?.steps && selectedTrackingDocument.tracking.steps.length > 0 ? (
                  <div className="timeline">
                    {[...selectedTrackingDocument.tracking.steps].reverse().map((step, index) => (
                      <div key={index} className="timeline-item">
                        <div className="timeline-marker">
                          <span className="step-icon">{getStepIcon(step.type)}</span>
                        </div>
                        <div className="timeline-content">
                          <div className="timeline-header">
                            <h5>{step.title}</h5>
                            <span className="timeline-date">{formatTrackingDate(step.timestamp)}</span>
                          </div>
                          <p className="timeline-description">{step.description}</p>
                          {step.attachmentUrl && (
                            <div className="step-attachment">
                              {step.attachmentUrl.toLowerCase().endsWith('.pdf') ? (
                                <a href={step.attachmentUrl} target="_blank" rel="noopener noreferrer" className="attachment-link">
                                  📄 View Receiving Copy (PDF)
                                </a>
                              ) : (
                                <a href={step.attachmentUrl} target="_blank" rel="noopener noreferrer" className="attachment-link">
                                  🖼️ View Receiving Copy (Image)
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-timeline">
                    <p>No tracking steps recorded yet. Add a step to begin tracking.</p>
                  </div>
                )}
              </div>

              {/* Right Panel: Document Info + Actions */}
              <div className="tracking-info-actions-panel">
                {/* Document Information Section */}
                <div className="document-info-section">
                  <h3>Document Information</h3>
                  <p><strong>Type:</strong> {selectedTrackingDocument.documentType || 'N/A'}</p>
                  <p><strong>Owner:</strong> {selectedTrackingDocument.owner?.name || selectedTrackingDocument.ownerName || 'Unknown'}</p>
                  <p><strong>Submitted:</strong> {formatTrackingDate(selectedTrackingDocument.submittedAt || selectedTrackingDocument.dateCreated || selectedTrackingDocument.tracking?.dateStarted)}</p>
                  
                  <h4>Current Status</h4>
                  <p>
                    <strong>Receiving:</strong> 
                    <span style={{ color: getTrackingStatusColor(selectedTrackingDocument.tracking?.receivingStatus) }}>
                      {selectedTrackingDocument.tracking?.receivingStatus || 'Pending'}
                    </span>
                  </p>
                  {selectedTrackingDocument.tracking?.resultStatus && (
                    <p>
                      <strong>Result:</strong> 
                      <span style={{ color: getTrackingStatusColor(selectedTrackingDocument.tracking?.resultStatus) }}>
                        {selectedTrackingDocument.tracking?.resultStatus}
                      </span>
                    </p>
                  )}
                </div>

                {/* Update Tracking Section */}
                <div className="update-tracking-section">
                  <h3>Update Tracking</h3>
                
                  <div className="action-section">
                    <button 
                      className="action-btn"
                      onClick={() => setActiveTrackingAction('receiving')}
                    >
                    Update Receiving Status
                  </button>
                  {activeTrackingAction === 'receiving' && (
                    <div className="action-form">
                      <select 
                        value={trackingForm.receivingStatus}
                        onChange={(e) => setTrackingForm({...trackingForm, receivingStatus: e.target.value})}
                      >
                        <option value="">Select Status</option>
                        <option value="Received">Received</option>
                        <option value="Partially Received">Partially Received</option>
                        <option value="Permanently Received">Permanently Received</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                      <textarea
                        placeholder="Add optional comment..."
                        value={trackingForm.receivingComment}
                        onChange={(e) => setTrackingForm({...trackingForm, receivingComment: e.target.value})}
                      />
                      <div className="file-upload-section">
                        <label htmlFor="receivingCopyFile">
                          Upload Receiving Copy (Required) *
                        </label>
                        <input
                          id="receivingCopyFile"
                          type="file"
                          accept="image/*,.pdf"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              if (file.size > 10 * 1024 * 1024) {
                                alert('File size must be less than 10MB');
                                e.target.value = '';
                                return;
                              }
                              setTrackingForm({...trackingForm, receivingCopyFile: file});
                            }
                          }}
                        />
                        {trackingForm.receivingCopyFile && (
                          <div className="file-preview">
                            Selected: {trackingForm.receivingCopyFile.name} 
                            ({(trackingForm.receivingCopyFile.size / 1024 / 1024).toFixed(2)}MB)
                          </div>
                        )}
                        <small style={{color: '#666', display: 'block', marginTop: '5px'}}>
                          Image or PDF file, max 10MB
                        </small>
                      </div>
                      <button onClick={() => handleTrackingSubmit('receiving')} disabled={isSubmitting}>
                        {isSubmitting ? '⏳ Submitting...' : 'Submit'}
                      </button>
                    </div>
                  )}
                  </div>

                  <div className="action-section">
                    <button 
                      className="action-btn"
                      onClick={() => setActiveTrackingAction('step')}
                    >
                    Add Processing Step
                  </button>
                  {activeTrackingAction === 'step' && (
                    <div className="action-form">
                      <input
                        type="text"
                        placeholder="Step title..."
                        value={trackingForm.stepTitle}
                        onChange={(e) => setTrackingForm({...trackingForm, stepTitle: e.target.value})}
                      />
                      <textarea
                        placeholder="Step description..."
                        value={trackingForm.stepDescription}
                        onChange={(e) => setTrackingForm({...trackingForm, stepDescription: e.target.value})}
                      />
                      <div className="file-upload-section">
                        <label>Attachment (Optional):</label>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              const maxSize = 10 * 1024 * 1024;
                              if (file.size > maxSize) {
                                alert('File must be less than 10MB');
                                e.target.value = '';
                                return;
                              }
                              setTrackingForm({...trackingForm, stepFile: file});
                            }
                          }}
                        />
                        {trackingForm.stepFile && (
                          <div className="file-preview">
                            <span>{trackingForm.stepFile.name} ({(trackingForm.stepFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                            <button 
                              type="button"
                              onClick={() => setTrackingForm({...trackingForm, stepFile: null})}
                              className="remove-file-btn"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        <small>Max 1 file, 10MB. Accepted: Images or PDF</small>
                      </div>
                      <button onClick={() => handleTrackingSubmit('step')} disabled={isSubmitting}>
                        {isSubmitting ? '⏳ Adding...' : 'Add Step'}
                      </button>
                    </div>
                  )}
                  </div>

                  <div className="action-section">
                    <button 
                      className="action-btn"
                      onClick={() => setActiveTrackingAction('result')}
                    >
                    Update Result Status
                  </button>
                  {activeTrackingAction === 'result' && (
                    <div className="action-form">
                      <select 
                        value={trackingForm.resultStatus}
                        onChange={(e) => setTrackingForm({...trackingForm, resultStatus: e.target.value})}
                      >
                        <option value="">Select Result</option>
                        <option value="Done">Done</option>
                        <option value="Returned">Returned</option>
                        <option value="Returned with Comments">Returned with Comments</option>
                      </select>
                      <textarea
                        placeholder="Add optional comment..."
                        value={trackingForm.resultComment}
                        onChange={(e) => setTrackingForm({...trackingForm, resultComment: e.target.value})}
                      />
                      <div className="file-upload-section">
                        <label>Receiving Copy (Required):</label>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          required
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              const maxSize = 10 * 1024 * 1024;
                              if (file.size > maxSize) {
                                alert('File must be less than 10MB');
                                e.target.value = '';
                                return;
                              }
                              setTrackingForm({...trackingForm, resultFile: file});
                            }
                          }}
                        />
                        {trackingForm.resultFile && (
                          <div className="file-preview">
                            <span>{trackingForm.resultFile.name} ({(trackingForm.resultFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                            <button 
                              type="button"
                              onClick={() => setTrackingForm({...trackingForm, resultFile: null})}
                              className="remove-file-btn"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        <small>Required: Image or PDF file, max 10MB</small>
                      </div>
                      <button onClick={() => handleTrackingSubmit('result')} disabled={isSubmitting}>
                        {isSubmitting ? '⏳ Submitting...' : 'Submit'}
                      </button>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Role Change Popup */}
      {rolePopupIdx !== null && (
        <div className="popup-overlay" onClick={() => setRolePopupIdx(null)}>
          <div className="popup-content" onClick={(e) => e.stopPropagation()}>
            <h3>Change User Role</h3>
            <p>Select new role for {users[rolePopupIdx]?.name || users[rolePopupIdx]?.email}</p>
            <select onChange={handleRoleChange} defaultValue="">
              <option value="" disabled>Select Role</option>
              <option value="user">User</option>
              <option value="sadmin">Admin</option>
            </select>
            <div className="popup-actions">
              <button onClick={() => setRolePopupIdx(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deletePopupIdx !== null && (
        <div className="popup-overlay" onClick={() => setDeletePopupIdx(null)}>
          <div className="popup-content delete-confirm" onClick={(e) => e.stopPropagation()}>
            <h3>Confirm Deletion</h3>
            <p>Are you sure you want to delete user: <strong>{users[deletePopupIdx]?.name || users[deletePopupIdx]?.email}</strong>?</p>
            <p className="warning-text">This action cannot be undone.</p>
            <div className="popup-actions">
              <button className="btn-cancel" onClick={() => setDeletePopupIdx(null)}>Cancel</button>
              <button className="btn-delete" onClick={handleDeleteUser}>Delete User</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className={`toast-notification ${showDeleteToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        User deleted successfully
      </div>
      
      <div className={`toast-notification ${showRoleChangedToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        User role changed successfully
      </div>

      {/* Category Toast Notifications */}
      <div className={`toast-notification success ${showCategorySuccessToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        {categoryToastMessage}
      </div>

      <div className={`toast-notification error ${showCategoryErrorToast ? 'show' : ''}`}>
        <ion-icon name="close-circle-outline"></ion-icon>
        {categoryToastMessage}
      </div>

      <div className={`toast-notification delete ${showCategoryDeleteToast ? 'show' : ''}`}>
        <ion-icon name="trash-outline"></ion-icon>
        {categoryToastMessage}
      </div>

      {/* Department Toast Notifications */}
      <div className={`toast-notification success ${showDepartmentSuccessToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        {departmentToastMessage}
      </div>

      <div className={`toast-notification error ${showDepartmentErrorToast ? 'show' : ''}`}>
        <ion-icon name="close-circle-outline"></ion-icon>
        {departmentToastMessage}
      </div>

      <div className={`toast-notification delete ${showDepartmentDeleteToast ? 'show' : ''}`}>
        <ion-icon name="trash-outline"></ion-icon>
        {departmentToastMessage}
      </div>
    </div>
  );
}

export default AdminPanel;
