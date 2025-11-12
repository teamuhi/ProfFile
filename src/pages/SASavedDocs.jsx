import '../App.css';
import '../css/SavedDocs.css';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import PDFLOGO from '../assets/pdf-logo.png';
import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import documentAPI from '../services/documentAPI';
import templateAPI from '../services/templateAPI';
import DocumentPreview from '../components/DocumentPreview';
import DocumentEditModal from '../components/DocumentEditModal';
import DocumentTrackingDetail from '../components/DocumentTrackingDetail';
import JourneyDetail from '../components/JourneyDetail'
import FilterModal from '../components/FilterModal';
import { getApiBaseUrl } from '../utils/apiConfig';;

function SASavedDocs(){

  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isListView, setIsListView] = useState(true);
  const [highlightedDocId, setHighlightedDocId] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('owned'); // 'owned', 'tagged', or 'starred'
  const [trackingLoading, setTrackingLoading] = useState({});
  const [journeyLoading, setJourneyLoading] = useState({});
  const [previewDocument, setPreviewDocument] = useState(null);
  const [showDocumentPreview, setShowDocumentPreview] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingDocument, setTrackingDocument] = useState(null);
  const [showJourneyModal, setShowJourneyModal] = useState(false);
  const [journeyDocument, setJourneyDocument] = useState(null);
  const [sortBy, setSortBy] = useState('date-newest'); // 'alphabetical', 'date-newest', 'date-oldest'
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [searchTerm, setSearchTerm] = useState(''); // For search functionality
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [starringDocId, setStarringDocId] = useState(null); // Track which doc is being starred
  const documentRefs = useRef({});

  const handleToggleStar = async (document) => {
    // Prevent multiple clicks while starring
    if (starringDocId === document.id) return;
    
    try {
      setStarringDocId(document.id); // Set loading state
      const isCurrentlyStarred = document.rawData?.starredBy?.includes(user.uid) || false;
      const newStarredStatus = !isCurrentlyStarred;
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/star`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ isStarred: newStarredStatus })
      });
      
      if (response.ok) {
        // Refresh documents to show updated star status
        await fetchDocuments();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to update star status');
      }
    } catch (error) {
      console.error('❌ Error toggling star:', error);
      alert('Failed to update star status');
    } finally {
      setStarringDocId(null); // Clear loading state
    }
  };

  const handleEditDocument = (document) => {
    console.log('🔧 Opening edit modal for document:', document);
    console.log('📝 Document ID:', document.id);
    console.log('📦 Document rawData:', document.rawData);
    // Pass the rawData which contains the actual Firestore document
    setEditingDocument(document.rawData);
    setShowEditModal(true);
  };

  // Handle closing edit modal
  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setEditingDocument(null);
  };

  // Handle save after editing
  const handleSaveEdit = async () => {
    // Refresh documents list to show updated data
    await fetchDocuments();
    handleCloseEditModal();
  };

  const handleStartTracking = async (document) => {
    try {
      setTrackingLoading(prev => ({ ...prev, [document.id]: true }));
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      
      // First, set document status to finalized
      console.log('🔄 Setting document status to finalized before starting tracking...');
      try {
        const statusResponse = await fetch(`${API_BASE_URL}/documents/${document.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await user.getIdToken()}`
          },
          body: JSON.stringify({ status: 'finalized' })
        });

        if (statusResponse.ok) {
          console.log('✅ Document status updated to finalized');
        } else {
          console.error('❌ Failed to update document status');
        }
      } catch (statusError) {
        console.error('❌ Error updating document status:', statusError);
        // Continue anyway
      }

      // Add delay to ensure document is ready
      console.log('⏳ Waiting 500ms before starting tracking...');
      await new Promise(resolve => setTimeout(resolve, 500));
      
      console.log('🚀 Starting tracking for document:', document.id);
      const response = await fetch(`${API_BASE_URL}/documents/${document.id}/start-tracking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Tracking started successfully:', result);
        fetchDocuments();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to start tracking');
      }
    } catch (error) {
      console.error('❌ Error starting tracking:', error);
      alert('Failed to start tracking');
    } finally {
      setTrackingLoading(prev => ({ ...prev, [document.id]: false }));
    }
  };

  const handleStartJourney = async (document) => {
    try {
      setJourneyLoading(prev => ({ ...prev, [document.id]: true }));
      
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      
      // First, set document status to finalized
      console.log('🔄 Setting document status to finalized before starting journey...');
      try {
        const statusResponse = await fetch(`${API_BASE_URL}/documents/${document.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await user.getIdToken()}`
          },
          body: JSON.stringify({ status: 'finalized' })
        });

        if (statusResponse.ok) {
          console.log('✅ Document status updated to finalized');
        } else {
          console.error('❌ Failed to update document status');
        }
      } catch (statusError) {
        console.error('❌ Error updating document status:', statusError);
        // Continue anyway
      }

      // Add delay to ensure document is ready
      console.log('⏳ Waiting 500ms before starting journey...');
      await new Promise(resolve => setTimeout(resolve, 500));
      
      console.log('🚀 Starting journey for document:', document.id);
      const response = await fetch(`${API_BASE_URL}/journey/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({ documentId: document.id })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Journey started successfully:', result);
        alert('Journey started successfully!');
        // Refresh to get updated document with journey
        await fetchDocuments();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to start journey');
      }
    } catch (error) {
      console.error('❌ Error starting journey:', error);
      alert('Failed to start journey');
    } finally {
      setJourneyLoading(prev => ({ ...prev, [document.id]: false }));
    }
  };

  const handleViewTracking = (document) => {
    console.log('📋 Opening tracking modal for document:', document);
    setTrackingDocument(document.rawData);
    setShowTrackingModal(true);
  };

  const handleCloseTrackingModal = () => {
    setShowTrackingModal(false);
    setTrackingDocument(null);
  };

  const handleTrackingUpdate = async () => {
    // Refresh documents list after tracking update
    await fetchDocuments();
  };

  const handleViewJourney = (document) => {
    console.log('🚀 Opening journey modal for document:', document);
    setJourneyDocument(document.rawData);
    setShowJourneyModal(true);
  };

  const handleCloseJourneyModal = () => {
    setShowJourneyModal(false);
    setJourneyDocument(null);
  };

  const handleJourneyUpdate = async () => {
    // Refresh documents list after journey update
    await fetchDocuments();
  };

  const handleViewDocument = (document) => {
    const supportedTypes = ['TRF', 'LF'];
    const isTemplateDocument = document.isTemplate;
    
    if (!supportedTypes.includes(document.documentType) && !isTemplateDocument) {
      alert(`Document preview is not yet available for ${document.documentType} documents. Currently supported: ${supportedTypes.join(', ')} and template-based documents`);
      return;
    }

    if (isTemplateDocument) {
      setPreviewDocument(document);
      setShowDocumentPreview(true);
      return;
    }

    navigate(`/document-preview/${document.id}`);
  };

  const handleCloseDocumentPreview = () => {
    setShowDocumentPreview(false);
    setPreviewDocument(null);
  };

  // Fetch user documents
  const fetchDocuments = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      // Fetch all accessible documents (owned + tagged) for the current user
      const allDocs = await documentAPI.getAllAccessibleDocuments();
      
      const allDocuments = await Promise.all(allDocs.map(async (doc) => {
        // Helper function to safely format dates
        const formatDate = (dateValue) => {
          if (!dateValue) return 'N/A';
          
          try {
            let date;
            
            // Handle different date formats
            if (typeof dateValue === 'string') {
              date = new Date(dateValue);
            } else if (dateValue instanceof Date) {
              date = dateValue;
            } else if (dateValue && typeof dateValue === 'object' && dateValue.seconds) {
              date = new Date(dateValue.seconds * 1000);
            } else if (dateValue && typeof dateValue === 'object' && dateValue.toDate) {
              date = dateValue.toDate();
            } else {
              date = new Date(dateValue);
            }
            
            if (isNaN(date.getTime())) {
              return 'N/A';
            }
            
            return date.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            });
          } catch {
            return 'N/A';
          }
        };

        // Determine document type and name
        let displayType, displayName, displayDescription;
        
        console.log('📄 [SA DOC MAPPING] Processing document:', doc.id);
        console.log('📄 [SA DOC MAPPING] Document type:', doc.documentType);
        console.log('📄 [SA DOC MAPPING] Document data:', doc.data);
        
        if (doc.documentType && (doc.documentType.startsWith('TEMPLATE_') || doc.documentType === 'TEMPLATE')) {
          // Template-based document
          const templateId = doc.data?.templateId;
          console.log('🎯 [SA DOC MAPPING] Template ID from doc.data:', templateId);
          console.log('🎯 [SA DOC MAPPING] Template Name from doc.data:', doc.data?.templateName);
          
          const templateName = templateId ? await getTemplateNameById(templateId) : (doc.data?.templateName || 'Unknown Template');
          console.log('🎯 [SA DOC MAPPING] Final template name used:', templateName);
          
          displayType = templateName; // Show actual template name instead of "TEMPLATE"
          // Priority: data.title (custom name) > templateName > fallback
          displayName = doc.data?.title || doc.data?.templateName || `${templateName}-${doc.id}.pdf`;
          displayDescription = doc.data?.title || `Document from template "${templateName}"`;
          
          console.log('✅ [SA DOC MAPPING] Display type set to:', displayType);
        } else {
          // Traditional document type
          const type = doc.documentType || 'UNKNOWN';
          displayType = type;
          // Priority: data.title (custom name) > type-based name
          displayName = doc.data?.title || `${type}-${doc.id}.pdf`;
          displayDescription = `${type} document`;
          console.log('📝 [SA DOC MAPPING] Non-template document, type:', displayType);
        }

        const createdDate = formatDate(doc.dateCreated);
        const modifiedDate = formatDate(doc.dateModified);
        const displayDate = createdDate !== 'N/A' ? createdDate : modifiedDate;
        
        // Determine if user is the owner or tagged
        // First check: Is the current user the owner of this document?
        const isOwner = doc.owner?.uid === user.uid;
        
        // Second check: Is the current user in the taggedUsers array (but NOT the owner)?
        const taggedUsers = doc.taggedUsers || [];
        const isInTaggedUsers = taggedUsers.includes(user.uid);
        const isTagged = !isOwner && isInTaggedUsers;
        
        console.log('Document ID:', doc.id, '| Owner UID:', doc.owner?.uid, '| Current User:', user.uid, '| isOwner:', isOwner, '| isInTaggedUsers:', isInTaggedUsers, '| Final isTagged:', isTagged);
        console.log('📋 Document Journey Info:', { 
          id: doc.id, 
          hasJourneyId: !!doc.journeyId, 
          journeyId: doc.journeyId,
          hasTracking: !!doc.tracking 
        });
        
        // Check if document is starred by current user
        const isStarred = doc.starredBy && doc.starredBy.includes(user.uid);
        
        return {
          id: doc.id,
          name: displayName,
          type: displayType,
          date: displayDate,
          description: `${displayDescription} created on ${displayDate}`,
          status: doc.status || 'Draft',
          documentType: displayType,
          rawData: doc,
          tracking: doc.tracking,
          journey: doc.journeyId ? true : false, // Check if journey exists (journeyId is the reference)
          journeyId: doc.journeyId, // Keep the actual journeyId for reference
          isOwner: isOwner, // User is the owner
          isTagged: isTagged, // User is tagged (not the owner, but in taggedUsers)
          isStarred: isStarred, // User has starred this document
          isTemplate: doc.documentType && (doc.documentType.startsWith('TEMPLATE_') || doc.documentType === 'TEMPLATE'),
          templateInfo: doc.documentType && (doc.documentType.startsWith('TEMPLATE_') || doc.documentType === 'TEMPLATE') ? {
            templateId: doc.data?.templateId,
            templateName: doc.data?.templateName,
            templateVersion: doc.data?.templateVersion
          } : null
        };
      }));

      console.log('===== FINAL DOCUMENTS ARRAY (SA) =====');
      console.log('Total documents:', allDocuments.length);
      console.log('Owned documents:', allDocuments.filter(d => !d.isTagged).length);
      console.log('Tagged documents:', allDocuments.filter(d => d.isTagged).length);
      console.log('Documents with isTagged=true:', allDocuments.filter(d => d.isTagged));
      
      setDocuments(allDocuments);
    } catch (error) {
      console.error('Error fetching documents:', error);
      setError('Failed to load documents. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch all templates
  const fetchTemplates = async () => {
    try {
      console.log('🔍 [SA TEMPLATE FETCH] Starting template fetch...');
      const response = await templateAPI.getTemplates();
      console.log('📦 [SA TEMPLATE FETCH] API Response:', response);
      
      if (response.success && response.data) {
        // Filter only active templates for the dropdown
        const activeTemplates = response.data.filter(t => t.isActive === true && t.status === 'active');
        console.log('✅ [SA TEMPLATE FETCH] Active templates loaded:', activeTemplates.length, 'of', response.data.length);
        console.log('📋 [SA TEMPLATE FETCH] Active Template IDs:', activeTemplates.map(t => ({ id: t.id, name: t.name })));
        setTemplates(activeTemplates);
      } else if (response.success && response.templates) {
        // Filter only active templates for the dropdown
        const activeTemplates = response.templates.filter(t => t.isActive === true && t.status === 'active');
        console.log('✅ [SA TEMPLATE FETCH] Active templates loaded (alt format):', activeTemplates.length, 'of', response.templates.length);
        console.log('📋 [SA TEMPLATE FETCH] Active Template IDs:', activeTemplates.map(t => ({ id: t.id, name: t.name })));
        setTemplates(activeTemplates);
      } else {
        console.warn('⚠️ [SA TEMPLATE FETCH] Invalid response format:', response);
      }
    } catch (error) {
      console.error('❌ [SA TEMPLATE FETCH] Error fetching templates:', error);
    }
  };

  // Helper function to get template name by ID
  const getTemplateNameById = async (templateId) => {
    console.log('🔎 [SA TEMPLATE LOOKUP] Searching for templateId:', templateId);
    
    // First, try to find in the already loaded templates array
    const cachedTemplate = templates.find(t => t.id === templateId);
    
    if (cachedTemplate) {
      console.log('✅ [SA TEMPLATE LOOKUP] Found in cache:', cachedTemplate.name);
      return cachedTemplate.name;
    }
    
    // If not in cache, fetch directly from API
    console.log('📡 [SA TEMPLATE LOOKUP] Not in cache, fetching from API...');
    try {
      const response = await templateAPI.getTemplateById(templateId);
      if (response.success && response.data) {
        console.log('✅ [SA TEMPLATE LOOKUP] Fetched from API:', response.data.name);
        return response.data.name;
      }
    } catch (error) {
      console.error('❌ [SA TEMPLATE LOOKUP] Error fetching template:', error);
    }
    
    console.warn('⚠️ [SA TEMPLATE LOOKUP] Template not found for ID:', templateId);
    return 'Unknown Template';
  };

  useEffect(() => {
    fetchDocuments();
    fetchTemplates();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle highlight parameter from URL
  useEffect(() => {
    const highlightId = searchParams.get('highlight');
    if (highlightId && documents.length > 0) {
      setHighlightedDocId(highlightId);
      
      // Scroll to the highlighted document after a short delay
      setTimeout(() => {
        const element = documentRefs.current[highlightId];
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Remove highlight after 3 seconds
          setTimeout(() => {
            setHighlightedDocId(null);
            // Remove the highlight parameter from URL
            searchParams.delete('highlight');
            setSearchParams(searchParams, { replace: true });
          }, 3000);
        }
      }, 500);
    }
  }, [searchParams, documents]); // eslint-disable-line react-hooks/exhaustive-deps

  // Monitor templates state changes
  useEffect(() => {
    console.log('🔄 [SA TEMPLATES STATE] Templates state updated:', templates.length, 'templates');
    if (templates.length > 0) {
      console.log('📋 [SA TEMPLATES STATE] Template details:', templates.map(t => ({ id: t.id, name: t.name })));
    }
  }, [templates]);

  // Sort documents based on sortBy state
  const getSortedDocuments = (docs) => {
    const sortedDocs = [...docs];
    
    switch(sortBy) {
      case 'alphabetical':
        return sortedDocs.sort((a, b) => a.name.localeCompare(b.name));
      case 'date-newest':
        return sortedDocs.sort((a, b) => {
          const dateA = a.rawData?.dateCreated || a.rawData?.dateModified;
          const dateB = b.rawData?.dateCreated || b.rawData?.dateModified;
          if (!dateA) return 1;
          if (!dateB) return -1;
          const timeA = dateA.seconds ? dateA.seconds * 1000 : new Date(dateA).getTime();
          const timeB = dateB.seconds ? dateB.seconds * 1000 : new Date(dateB).getTime();
          return timeB - timeA; // Newest first
        });
      case 'date-oldest':
        return sortedDocs.sort((a, b) => {
          const dateA = a.rawData?.dateCreated || a.rawData?.dateModified;
          const dateB = b.rawData?.dateCreated || b.rawData?.dateModified;
          if (!dateA) return 1;
          if (!dateB) return -1;
          const timeA = dateA.seconds ? dateA.seconds * 1000 : new Date(dateA).getTime();
          const timeB = dateB.seconds ? dateB.seconds * 1000 : new Date(dateB).getTime();
          return timeA - timeB; // Oldest first
        });
      default:
        return sortedDocs;
    }
  };

  // Cleanup on component unmount
  useEffect(() => {
    return () => {
      if (previewDocument && previewDocument.pdfUrl) {
        URL.revokeObjectURL(previewDocument.pdfUrl);
      }
    };
  }, [previewDocument]);

  return(
    <>
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className="main-content">
            <div className={`flex-1 rounded-t-[10px] px-[3em] overflow-y-auto relative ${isDarkMode ? 'bg-[#0d0d0d]' : 'bg-[rgb(255,237,237)]'}`}>
              <div className="mt-[2em] text-center">
                <h1 className={`!text-[2.9rem] !font-[400] drop-shadow-[0_0_3px_rgba(0,0,0,0.07)] ${isDarkMode ? 'text-white' : 'text-[#000]'}`}>Saved Documents</h1>
                <p className={`text-[1.05rem] mt-[0.5em] italic ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>All your saved documents are listed below. You can view, download, or delete them.</p>
              </div>

              {/* Document Tabs */}
              <div className={`flex my-[1em] mt-[1em] mb-[0.5em] border-b-[2px] pb-0 ${isDarkMode ? 'border-gray-600' : 'border-[rgba(0,0,0,0.2)]'}`}>
                <button 
                  className={`text-[1rem] font-medium py-[0.8em] px-[1.5em] cursor-pointer relative transition-all duration-300 ease-in-out border-b-[3px] border-transparent bg-transparent ${isDarkMode ? 'text-gray-300 hover:bg-[rgba(255,255,255,0.05)]' : 'text-[#666] hover:bg-[rgba(0,0,0,0.05)]'} ${activeTab === 'owned' ? (isDarkMode ? 'text-[#ff6b6b] border-b-[#ff6b6b] bg-[rgba(255,107,107,0.1)]' : 'text-[#a20021] border-b-[#a20021] bg-[rgba(162,0,33,0.05)]') : ''}`}
                  onClick={() => setActiveTab('owned')}
                >
                  📄 My Documents ({documents.filter(doc => !doc.isTagged).length})
                </button>
                <button 
                  className={`text-[1rem] font-medium py-[0.8em] px-[1.5em] cursor-pointer relative transition-all duration-300 ease-in-out border-b-[3px] border-transparent bg-transparent ${isDarkMode ? 'text-gray-300 hover:bg-[rgba(255,255,255,0.05)]' : 'text-[#666] hover:bg-[rgba(0,0,0,0.05)]'} ${activeTab === 'tagged' ? (isDarkMode ? 'text-[#ff6b6b] border-b-[#ff6b6b] bg-[rgba(255,107,107,0.1)]' : 'text-[#a20021] border-b-[#a20021] bg-[rgba(162,0,33,0.05)]') : ''}`}
                  onClick={() => setActiveTab('tagged')}
                >
                  👥 Tagged Documents ({documents.filter(doc => doc.isTagged).length})
                </button>
                <button 
                  className={`text-[1rem] font-medium py-[0.8em] px-[1.5em] cursor-pointer relative transition-all duration-300 ease-in-out border-b-[3px] border-transparent bg-transparent ${isDarkMode ? 'text-gray-300 hover:bg-[rgba(255,255,255,0.05)]' : 'text-[#666] hover:bg-[rgba(0,0,0,0.05)]'} ${activeTab === 'starred' ? (isDarkMode ? 'text-[#ff6b6b] border-b-[#ff6b6b] bg-[rgba(255,107,107,0.1)]' : 'text-[#a20021] border-b-[#a20021] bg-[rgba(162,0,33,0.05)]') : ''}`}
                  onClick={() => setActiveTab('starred')}
                >
                  ⭐ Starred Documents ({documents.filter(doc => doc.isStarred).length})
                </button>
              </div>

              <div className="flex flex-col gap-[0.5em] mt-[1em]">
                <div className={`flex h-[60px] justify-between items-center rounded-[10px] p-[0.5em] gap-[1em] border-[3px] ${isDarkMode ? 'bg-[#1a1a1a] border-gray-600' : 'bg-white border-[rgba(0,0,0,0.5)]'}`}>
                  {/* Filter Modal Button */}
                  <button
                    onClick={() => setShowFilterModal(true)}
                    className='flex items-center justify-center h-full px-[1.5em] bg-[linear-gradient(-35deg,_#710117,_#a20021)] bg-[length:150%_200%] text-white font-medium text-[0.85rem] rounded-[10px] shadow-[0_4px_15px_rgba(0,0,0,0.2)] cursor-pointer transition-all duration-300 ease-in-out [text-shadow:0_0_5px_rgba(0,0,0,0.5)] hover:bg-[position:100%_0] hover:shadow-[0_6px_20px_rgba(0,0,0,0.3)] hover:scale-[1.01]'
                  >
                    ⚙️ Filters & Search
                  </button>
                  
                  {/* Grid/List View Toggle */}
                  <button
                    className='flex items-center justify-center h-full px-[1.5em] bg-[linear-gradient(-35deg,_#710117,_#a20021)] bg-[length:150%_200%] text-white font-medium text-[0.85rem] rounded-[10px] shadow-[0_4px_15px_rgba(0,0,0,0.2)] cursor-pointer transition-all duration-300 ease-in-out [text-shadow:0_0_5px_rgba(0,0,0,0.5)] hover:bg-[position:100%_0] hover:shadow-[0_6px_20px_rgba(0,0,0,0.3)] hover:scale-[1.01]'
                    type="button"
                    onClick={() => setIsListView(v => !v)}
                  >
                    {isListView ? "Grid View" : "List View"}
                  </button>
                </div>

                {/* Filter Modal */}
                <FilterModal
                  isOpen={showFilterModal}
                  onClose={() => setShowFilterModal(false)}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  selectedTemplate={selectedTemplate}
                  onTemplateChange={setSelectedTemplate}
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                  templates={templates}
                  isDarkMode={isDarkMode}
                />

                <div className={`border-[3px] p-[2em] rounded-[15px] overflow-y-auto h-[65vh] max-h-[65vh] min-h-[50vh] shadow-[0_2px_5px_rgba(0,0,0,0.4)] ${isDarkMode ? 'border-gray-600 bg-[#1a1a1a]' : 'border-[rgba(0,0,0,0.5)] bg-white'}`}>
                  {loading ? (
                    <div className={`loading-state ${isDarkMode ? 'text-gray-300' : ''}`}>Loading documents...</div>
                  ) : error ? (
                    <div className={`error-state ${isDarkMode ? 'text-gray-300' : ''}`}>{error}</div>
                  ) : documents.length === 0 ? (
                    <div className={`empty-state ${isDarkMode ? 'text-gray-300' : ''}`}>No documents found.</div>
                  ) : !isListView ? (
                    <div className="flex gap-[0.8em] justify-start flex-wrap">
                      {getSortedDocuments(documents.filter(doc => {
                          // Filter by tab (owned vs tagged vs starred)
                          let tabFilter;
                          if (activeTab === 'owned') {
                            tabFilter = !doc.isTagged; // Show all owned documents including starred
                          } else if (activeTab === 'tagged') {
                            tabFilter = doc.isTagged;
                          } else if (activeTab === 'starred') {
                            tabFilter = doc.isStarred;
                          }
                          // Filter by selected template (if any)
                          const templateFilter = !selectedTemplate || doc.rawData?.data?.templateId === selectedTemplate;
                          // Filter by search term
                          const searchFilter = !searchTerm || 
                            doc.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            doc.type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            doc.documentType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            doc.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            doc.description?.toLowerCase().includes(searchTerm.toLowerCase());
                          return tabFilter && templateFilter && searchFilter;
                        }))
                        .map(doc => (
                        <div 
                          className={`rounded-[15px] shadow-[0_0_10px_rgba(0,0,0,0.5)] flex flex-col items-center justify-between p-[1.5em] w-full max-w-[400px] transition-[box-shadow,transform] duration-[180ms] ease-in-out relative ${highlightedDocId === doc.id ? 'highlighted' : ''} ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`} 
                          key={doc.id}
                          ref={el => documentRefs.current[doc.id] = el}
                        >
                          <img src={PDFLOGO} className={`max-w-[100%] h-[auto] w-[30%] rounded-[10px] mb-[1em] flex items-center justify-center`} alt="Document icon"></img>
                          <div className="w-full text-center">
                            <h2 className={`text-[1.15rem] font-[600] mb-[0.3em] ${isDarkMode ? 'text-white' : 'text-[#202020]'}`}>{doc.name}</h2>
                            <p className={`text-[0.95rem] mb-[0.7em] overflow-hidden whitespace-nowrap text-ellipsis ${isDarkMode ? 'text-gray-300' : 'text-[#444]'}`} data-tooltip={doc.description}>{doc.description}</p>
                            <div className={`flex gap-[0.8em] text-[0.92rem] justify-center ${isDarkMode ? 'text-gray-400' : 'text-[#888]'}`}>
                              <span>{doc.type}</span>
                              <span>{doc.date}</span>
                            </div>
                          </div>
                          <div className="!flex !gap-[0.5em] mt-[1em] flex-wrap justify-center w-full items-center">
                            <button 
                              className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`}
                              onClick={() => handleViewDocument(doc)}
                            >
                              View
                            </button>
                            
                            {/* Tagged users can view tracking/journey if they exist, but cannot start them or edit/delete */}
                            {doc.isTagged ? (
                              <>
                                {/* Show View Journey button if journey exists */}
                                {doc.journey && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleViewJourney(doc)}
                                  >
                                    View Tracing
                                  </button>
                                )}
                                {/* Show View Tracking button if tracking exists */}
                                {doc.tracking && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleViewTracking(doc)}
                                  >
                                    View Tracking
                                  </button>
                                )}
                              </>
                            ) : (
                              /* Owner has full control */
                              <>
                                <button 
                                  className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`}
                                  onClick={() => handleEditDocument(doc)}
                                >
                                  Edit
                                </button>
                                {!doc.journey && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleStartJourney(doc)}
                                    disabled={journeyLoading[doc.id]}
                                  >
                                    {journeyLoading[doc.id] ? 'Starting...' : '🚀 Self Trace'}
                                  </button>
                                )}
                                {doc.journey && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleViewJourney(doc)}
                                  >
                                    View Tracing
                                  </button>
                                )}
                                {!doc.tracking && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleStartTracking(doc)}
                                    disabled={trackingLoading[doc.id]}
                                  >
                                    {trackingLoading[doc.id] ? 'Starting...' : 'Start Tracking'}
                                  </button>
                                )}
                                {doc.tracking && (
                                  <button 
                                    className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                    onClick={() => handleViewTracking(doc)}
                                  >
                                    View Tracking
                                  </button>
                                )}
                                <button 
                                  disabled={starringDocId === doc.id}
                                  className={`border-[2px] rounded-[8px] cursor-pointer text-[1.2rem] transition-all duration-300 ease-in-out flex items-center justify-center min-w-[45px] py-[0.2em] px-[0.7em] ${starringDocId === doc.id ? 'opacity-60 cursor-not-allowed' : 'hover:[transform:scale(1.05)]'} ${doc.isStarred ? isDarkMode ? 'bg-[linear-gradient(135deg,_#ff8c00_0%,_#ffa500_100%)] text-white border-[#ff8c00] shadow-[0_0_15px_rgba(255,140,0,0.5)]' : 'bg-[linear-gradient(135deg,_#ff8c00_0%,_#ffa500_100%)] text-white border-[#ff8c00] shadow-[0_0_15px_rgba(255,140,0,0.5)]' : isDarkMode ? 'border-[#666] text-[#ccc]' : 'border-[#ddd] text-[#666]'}`}
                                  onClick={() => handleToggleStar(doc)}
                                  title={starringDocId === doc.id ? 'Starring...' : (doc.isStarred ? 'Unstar document' : 'Star document')}
                                >
                                  {starringDocId === doc.id ? '⏳' : (doc.isStarred ? '⭐' : '☆')}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="max-h-[55vh] min-h-[200px] overflow-y-auto overflow-x-auto w-full bg-transparent">
                      <table className={`saved-docs-table border-separate w-full min-w-full md:min-w-[800px] overflow-y-auto border-spacing-0 border-[2px] ${isDarkMode ? 'bg-[#1a1a1a] border-gray-600' : 'bg-white border-[rgba(0,0,0,0.3)]'}`}>
                        <thead>
                          <tr>
                            <th className='!sticky !top-0 !z-[2] !bg-[#860f0f] !text-white !font-semibold !text-[1.05rem] !text-center !p-[1em] !border-b-[0]'>Name</th>
                            <th className='!sticky !top-0 !z-[2] !bg-[#860f0f] !text-white !font-semibold !text-[1.05rem] !text-center !p-[1em] !border-b-[0]'>Type</th>
                            <th className='!sticky !top-0 !z-[2] !bg-[#860f0f] !text-white !font-semibold !text-[1.05rem] !text-center !p-[1em] !border-b-[0]'>Date Saved</th>
                            <th className='!sticky !top-0 !z-[2] !bg-[#860f0f] !text-white !font-semibold !text-[1.05rem] !text-center !p-[1em] !border-b-[0]'>Description</th>
                            <th className='!sticky !top-0 !z-[2] !bg-[#860f0f] !text-white !font-semibold !text-[1.05rem] !text-center !p-[1em] !border-b-[0]'>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {getSortedDocuments(documents.filter(doc => {
                              // Filter by tab (owned vs tagged vs starred)
                              let tabFilter;
                              if (activeTab === 'owned') {
                                tabFilter = !doc.isTagged; // Show all owned documents including starred
                              } else if (activeTab === 'tagged') {
                                tabFilter = doc.isTagged;
                              } else if (activeTab === 'starred') {
                                tabFilter = doc.isStarred;
                              }
                              // Filter by selected template (if any)
                              const templateFilter = !selectedTemplate || doc.rawData?.data?.templateId === selectedTemplate;
                              // Filter by search term
                              const searchFilter = !searchTerm || 
                                doc.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                doc.type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                doc.documentType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                doc.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                doc.description?.toLowerCase().includes(searchTerm.toLowerCase());
                              return tabFilter && templateFilter && searchFilter;
                            }))
                            .map(doc => (
                            <tr 
                              key={doc.id}
                              className={highlightedDocId === doc.id ? 'highlighted' : ''}
                              ref={el => documentRefs.current[doc.id] = el}
                            >
                              <td className={`text-[0.9rem] max-w-[300px] overflow-hidden text-ellipsis whitespace-nowrap p-[1em] text-left ${isDarkMode ? 'border-b border-gray-600 text-gray-200' : 'border-b border-[#dee2e6] text-[#333]'}`}>
                                <img src={PDFLOGO} className={`inline-block w-[50px] rounded-[8px] mr-[0.7em] align-middle max-w-full h-auto`} alt="Document icon"></img>
                                <span className="font-medium align-middle whitespace-nowrap overflow-hidden text-ellipsis" data-tooltip={doc.name}>{doc.name}</span>
                              </td>
                              <td className={`!text-center p-[1em] whitespace-nowrap overflow-hidden text-ellipsis ${isDarkMode ? 'border-b border-gray-600 text-gray-200' : 'border-b border-[#dee2e6] text-[#333]'}`}>{doc.type}</td>
                              <td className={`!text-center p-[1em] whitespace-nowrap overflow-hidden text-ellipsis ${isDarkMode ? 'border-b border-gray-600 text-gray-200' : 'border-b border-[#dee2e6] text-[#333]'}`}>{doc.date}</td>
                              <td className={`text-[0.9rem] max-w-[300px] overflow-hidden text-ellipsis whitespace-nowrap p-[1em] text-left ${isDarkMode ? 'border-b border-gray-600 text-gray-200' : 'border-b border-[#dee2e6] text-[#333]'}`} data-tooltip={doc.description}>{doc.description}</td>
                              <td className={`flex items-center justify-center gap-[0.5em] p-[1em] text-left ${isDarkMode ? 'border-b border-gray-600' : 'border-b border-[rgba(0,0,0,0.4)]'}`}>
                                <button 
                                 className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_2px_3px_rgba(0,0,0,0.3)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#282828] text-gray-200 hover:[background-color:#333]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:rgba(0,0,0,0.1)]'}`} 
                                  onClick={() => handleViewDocument(doc)}
                                >
                                  View
                                </button>
                                
                                {/* Tagged users can view tracking/journey if they exist, but cannot start them or edit/delete */}
                                {doc.isTagged ? (
                                  <>
                                    {/* Show View Journey button if journey exists */}
                                    {doc.journey && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_2px_3px_rgba(0,0,0,0.3)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#282828] text-gray-200 hover:[background-color:#333]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:rgba(0,0,0,0.1)]'}`} 
                                        onClick={() => handleViewJourney(doc)}
                                      >
                                        View Tracing
                                      </button>
                                    )}
                                    {/* Show View Tracking button if tracking exists */}
                                    {doc.tracking && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_2px_3px_rgba(0,0,0,0.3)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#282828] text-gray-200 hover:[background-color:#333]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:rgba(0,0,0,0.1)]'}`} 
                                        onClick={() => handleViewTracking(doc)}
                                      >
                                        View Tracking
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  /* Owner has full control */
                                  <>
                                    <button 
                                      className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`}
                                      onClick={() => handleEditDocument(doc)}
                                    >
                                      Edit
                                    </button>
                                    {!doc.journey && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                        onClick={() => handleStartJourney(doc)}
                                        disabled={journeyLoading[doc.id]}
                                      >
                                        {journeyLoading[doc.id] ? 'Starting...' : '🚀 Self Trace'}
                                      </button>
                                    )}
                                    {doc.journey && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#383838] text-gray-100 hover:[background-color:#424242] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                        onClick={() => handleViewJourney(doc)}
                                      >
                                        View Tracing
                                      </button>
                                    )}
                                    {!doc.tracking && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                        onClick={() => handleStartTracking(doc)}
                                        disabled={trackingLoading[doc.id]}
                                      >
                                        {trackingLoading[doc.id] ? 'Starting...' : 'Start Tracking'}
                                      </button>
                                    )}
                                    {doc.tracking && (
                                      <button 
                                        className={`!p-[0.8em_1.2em] border-none rounded-[8px] font-semibold text-[0.8rem] cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-center whitespace-nowrap overflow-hidden text-ellipsis transition-all duration-200 ease-in-out flex items-center justify-center !m-0 !flex-[0_1_auto] hover:[transform:translateY(-2px)] ${isDarkMode ? 'bg-[#4a4a4a] text-gray-50 hover:[background-color:#555555] shadow-[0_6px_16px_rgba(0,0,0,0.6)]' : 'bg-[#f3f4f6] text-[#282828] hover:[background-color:#e5e7eb]'}`} 
                                        onClick={() => handleViewTracking(doc)}
                                      >
                                        View Tracking
                                      </button>
                                    )}
                                    <button 
                                      disabled={starringDocId === doc.id}
                                      className={`border-[2px] rounded-[8px] cursor-pointer text-[1.2rem] transition-all duration-300 ease-in-out flex items-center justify-center min-w-[45px] py-[0.2em] px-[0.7em] ${starringDocId === doc.id ? 'opacity-60 cursor-not-allowed' : 'hover:[transform:scale(1.05)]'} ${doc.isStarred ? isDarkMode ? 'bg-[linear-gradient(135deg,_#ff8c00_0%,_#ffa500_100%)] text-white border-[#ff8c00] shadow-[0_0_15px_rgba(255,140,0,0.5)]' : 'bg-[linear-gradient(135deg,_#ff8c00_0%,_#ffa500_100%)] text-white border-[#ff8c00] shadow-[0_0_15px_rgba(255,140,0,0.5)]' : isDarkMode ? 'border-[#666] text-[#ccc]' : 'border-[#ddd] text-[#666]'}`}
                                      onClick={() => handleToggleStar(doc)}
                                      title={starringDocId === doc.id ? 'Starring...' : (doc.isStarred ? 'Unstar document' : 'Star document')}
                                    >
                                      {starringDocId === doc.id ? '⏳' : (doc.isStarred ? '⭐' : '☆')}
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Document Preview Modal */}
      {showDocumentPreview && previewDocument && (
        <DocumentPreview
          documentId={previewDocument.id}
          documentTitle={previewDocument.name}
          onClose={handleCloseDocumentPreview}
        />
      )}

      {/* Document Edit Modal */}
      {showEditModal && editingDocument && (
        <DocumentEditModal
          isOpen={showEditModal}
          onClose={handleCloseEditModal}
          document={editingDocument}
          onSave={handleSaveEdit}
        />
      )}

      {/* Document Tracking Modal */}
      {showTrackingModal && trackingDocument && (
        <div
          className={`fixed inset-0 flex items-center justify-center z-[1000] ${isDarkMode ? 'bg-black/70' : 'bg-[rgba(0,0,0,0.5)]'}`}
          onClick={handleCloseTrackingModal}
        >
          <div
            className={`flex flex-col gap-4 text-center rounded-[20px] border-2 w-full pb-12 max-w-[1200px] max-h-[90vh] overflow-y-auto shadow-[0_10px_30px_rgba(0,0,0,0.3)] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3f3f3f]' : 'bg-[#fff8f8] border-[#2020208a]'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <DocumentTrackingDetail
              document={trackingDocument}
              onBack={handleCloseTrackingModal}
              onUpdate={handleTrackingUpdate}
            />
          </div>
        </div>
      )}

      {/* Journey Modal */}
      {showJourneyModal && journeyDocument && (
        <div
          className={`fixed inset-0 flex items-center justify-center z-[1000] ${isDarkMode ? 'bg-black/70' : 'bg-[rgba(0,0,0,0.5)]'}`}
          onClick={handleCloseJourneyModal}
        >
          <div
            className={`w-[95vw] max-w-[1400px] h-[90vh] max-h-[90vh] overflow-y-auto rounded-[20px] p-0 border ${isDarkMode ? 'bg-[#1d1d1d] border-[#3d3d3d]' : 'bg-white border-[rgba(220,38,38,0.2)]'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <JourneyDetail
              document={journeyDocument}
              onBack={handleCloseJourneyModal}
              onUpdate={handleJourneyUpdate}
            />
          </div>
        </div>
      )}
    </>
  )
}

export default SASavedDocs;