import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import DocumentTrackingList from '../components/DocumentTrackingList';
import AdminTrackingList from '../components/AdminTrackingList';
import DocumentTrackingDetail from '../components/DocumentTrackingDetail'
import { getApiBaseUrl } from '../utils/apiConfig';;
import { useTheme } from '../contexts/ThemeContext';
// import '../css/AdminTrackingLightMode.css';
// import '../css/AdminTrackingDarkMode.css';

function AdminTrackingPage() {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [documents, setDocuments] = useState([]);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTrackedDocuments();
  }, []);

  const fetchTrackedDocuments = async () => {
    try {
      setLoading(true);
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/tracking/all`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        console.log('🔍 AdminTrackingPage - All tracked documents:', result.documents);
        
        // Log each document's data structure
        result.documents.forEach((doc, index) => {
          console.log(`🔍 AdminTrackingPage - Document ${index}:`, {
            id: doc.id,
            documentType: doc.documentType,
            hasData: !!doc.data,
            dataKeys: doc.data ? Object.keys(doc.data) : [],
            dataTitle: doc.data?.title,
            dataTemplateName: doc.data?.templateName,
            tracking: doc.tracking ? 'exists' : 'missing'
          });
        });
        
        setDocuments(result.documents);
      } else {
        setError('Failed to fetch tracked documents');
      }
    } catch (error) {
      console.error('Error fetching tracked documents:', error);
      setError('Failed to fetch tracked documents');
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentSelect = (document) => {
    setSelectedDocument(document);
  };

  const handleBackToList = () => {
    setSelectedDocument(null);
  };

  const handleTrackingUpdate = () => {
    // Refresh the selected document's tracking info
    if (selectedDocument) {
      fetchDocumentTracking(selectedDocument.id);
    }
    // Also refresh the list
    fetchTrackedDocuments();
  };

  const fetchDocumentTracking = async (documentId) => {
    try {
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents/${documentId}/tracking`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        setSelectedDocument(prev => ({
          ...prev,
          tracking: result.tracking
        }));
      }
    } catch (error) {
      console.error('Error fetching tracking info:', error);
    }
  };

  if (loading) {
    return (
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className="flex-1 p-[30px] bg-[rgb(255,237,237)] relative overflow-auto min-h-[calc(100vh-80px)] !rounded-t-[10px]">
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading tracked documents...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-page-vertical-container">
      <TopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className={`flex-1 p-[30px] bg-[rgb(255,237,237)] relative overflow-auto min-h-[calc(100vh-80px)] !rounded-t-[10px] ${ isDarkMode ? '!bg-[#1a1a1a]' : ''}`}>
          {error && (
            <div className="error-message">
              <p>{error}</p>
            </div>
          )}

          {!selectedDocument ? (
            <DocumentTrackingList
              documents={documents}
              onDocumentSelect={handleDocumentSelect}
              onRefresh={fetchTrackedDocuments}
            />
          ) : (
            <DocumentTrackingDetail
              document={selectedDocument}
              onBack={handleBackToList}
              onUpdate={handleTrackingUpdate}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminTrackingPage;
