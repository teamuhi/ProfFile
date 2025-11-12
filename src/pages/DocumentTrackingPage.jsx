import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import { getApiBaseUrl } from '../utils/apiConfig';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import DocumentTrackingList from '../components/DocumentTrackingList';
import DocumentTrackingDetail from '../components/DocumentTrackingDetail';
import { useTheme } from '../contexts/ThemeContext';
import '../css/DocumentTracking.css';

function DocumentTrackingPage() {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [documents, setDocuments] = useState([]);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarVisible, setSidebarVisible] = useState(false);

  const fetchUserDocuments = useCallback(async () => {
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
        console.log('🔍 DocumentTrackingPage - All documents response:', result);
        
        // Filter documents that have tracking
        const trackedDocuments = result.documents.filter(doc => doc.tracking);
        console.log('🔍 DocumentTrackingPage - Tracked documents:', trackedDocuments);
        
        // Log each tracked document's data structure
        trackedDocuments.forEach((doc, index) => {
          console.log(`🔍 DocumentTrackingPage - Document ${index}:`, {
            id: doc.id,
            documentType: doc.documentType,
            hasData: !!doc.data,
            dataKeys: doc.data ? Object.keys(doc.data) : [],
            dataTitle: doc.data?.title,
            dataTemplateName: doc.data?.templateName,
            tracking: doc.tracking ? 'exists' : 'missing'
          });
          console.log(`🔍 DocumentTrackingPage - Full doc ${index}:`, doc);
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
  }, [user]);

  useEffect(() => {
    fetchUserDocuments();
  }, [fetchUserDocuments]);

  const handleDocumentSelect = (document) => {
    setSelectedDocument(document);
  };

  const handleBackToList = () => {
    setSelectedDocument(null);
  };

  if (loading) {
    return (
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className={`tracking-main-content ${isDarkMode ? 'tracking-main-content--dark' : 'tracking-main-content--light'}`}>
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading document tracking...</p>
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
  <div className={`tracking-main-content ${isDarkMode ? 'tracking-main-content--dark' : 'tracking-main-content--light'}`}>
          {/* Show/hide sidebar button for <=767px */}
          <button
            className="sidebar-toggle-btn"
            aria-label={sidebarVisible ? "Hide sidebar" : "Show sidebar"}
            onClick={() => setSidebarVisible(v => !v)}
            style={{
              display: window.innerWidth <= 767 ? 'block' : 'none',
              position: 'absolute',
              left: sidebarVisible ? 270 : 0,
              top: 10,
              zIndex: 1001,
              background: 'transparent',
              border: 'none',
              fontSize: 28,
              cursor: 'pointer',
              color: '#333',
              padding: 8
            }}
          >
            ☰
          </button>

          {error && (
            <div className="error-message">
              <p>{error}</p>
            </div>
          )}

          {!selectedDocument ? (
            <DocumentTrackingList
              documents={documents}
              onDocumentSelect={handleDocumentSelect}
            />
          ) : (
            <DocumentTrackingDetail
              document={selectedDocument}
              onBack={handleBackToList}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default DocumentTrackingPage;
