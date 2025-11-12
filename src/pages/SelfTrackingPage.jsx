import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import SelfTrackingList from '../components/SelfTrackingList';
import SelfTrackingDetail from '../components/SelfTrackingDetail'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/SelfTracking.css';

function SelfTrackingPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchUserDocuments();
  }, []);

  const fetchUserDocuments = async () => {
    try {
      setLoading(true);
      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/documents`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        // Filter documents that have tracking enabled
        const trackedDocuments = result.documents.filter(doc => doc.tracking);
        
        console.log('🔍 SelfTrackingPage - All tracked documents:', trackedDocuments);
        
        // Log each document's data structure
        trackedDocuments.forEach((doc, index) => {
          console.log(`🔍 SelfTrackingPage - Document ${index}:`, {
            id: doc.id,
            documentType: doc.documentType,
            hasData: !!doc.data,
            dataKeys: doc.data ? Object.keys(doc.data) : [],
            dataTitle: doc.data?.title,
            dataTemplateName: doc.data?.templateName,
            tracking: doc.tracking ? 'exists' : 'missing'
          });
        });
        
        setDocuments(trackedDocuments);
      } else {
        setError('Failed to fetch documents');
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      setError('Failed to fetch documents');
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
    fetchUserDocuments();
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
          <div className="self-tracking-main-content">
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading your documents...</p>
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
        <div className="self-tracking-main-content">
          {error && (
            <div className="error-message">
              <p>{error}</p>
            </div>
          )}

          {!selectedDocument ? (
            <SelfTrackingList
              documents={documents}
              onDocumentSelect={handleDocumentSelect}
              onRefresh={fetchUserDocuments}
            />
          ) : (
            <SelfTrackingDetail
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

export default SelfTrackingPage;
