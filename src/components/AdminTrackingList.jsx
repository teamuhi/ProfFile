import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../contexts/ThemeContext';
import '../css/AdminTrackingDarkMode.css';
import '../css/AdminTrackingLightMode.css';

function AdminTrackingList({ documents, onDocumentSelect, onRefresh }) {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // all, active, completed
  const [searchTerm, setSearchTerm] = useState('');

  // Helper function to get document display name
  const getDocumentName = (doc) => {
    console.log('🔍 AdminTrackingList - getDocumentName called for doc:', doc.id);
    console.log('🔍 AdminTrackingList - doc.data:', doc.data);
    console.log('🔍 AdminTrackingList - doc.data?.title:', doc.data?.title);
    console.log('🔍 AdminTrackingList - doc.data?.templateName:', doc.data?.templateName);
    console.log('🔍 AdminTrackingList - doc.documentType:', doc.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (doc.data?.title) {
      console.log('🔍 AdminTrackingList - Using data.title:', doc.data.title);
      return doc.data.title;
    }
    if (doc.data?.templateName) {
      console.log('🔍 AdminTrackingList - Using data.templateName:', doc.data.templateName);
      return doc.data.templateName;
    }
    console.log('🔍 AdminTrackingList - Using documentType:', doc.documentType);
    return doc.documentType || 'Document';
  };

  const filteredDocuments = documents.filter(doc => {
    // Filter by status
    if (filter === 'active' && !doc.tracking.isActive) return false;
    if (filter === 'completed' && doc.tracking.isActive) return false;
    
    // Filter by search term
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const displayName = getDocumentName(doc);
      return (
        displayName.toLowerCase().includes(searchLower) ||
        doc.id.toLowerCase().includes(searchLower) ||
        doc.tracking?.receivingStatus?.toLowerCase().includes(searchLower) ||
        doc.tracking?.resultStatus?.toLowerCase().includes(searchLower)
      );
    }
    
    return true;
  });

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

  const getOwnerName = (ownerRef) => {
    // For now, just return the ID. In a real app, you'd fetch the user's name
    return ownerRef.id || 'Unknown User';
  };

  return (
    <div className={`max-w-[1400px] mx-auto ${isDarkMode ? '' : ''}`}>
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className={`text-4xl font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-[#2c3e50]'}`}>
          Document Tracking Management
        </h1>
        <p className={`text-lg ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>
          Manage and track document processing status
        </p>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="mt-8">
        {/* Search Bar */}
        <div className="relative mb-5 max-w-[600px] mx-auto">
          <input
            type="text"
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full py-3 pr-10 pl-4 rounded-[10px] text-base transition-all duration-300 border-2 ${
              isDarkMode 
                ? 'bg-[#2a2a2a] text-white border-[rgba(255,255,255,0.2)] placeholder:text-[#888] focus:border-[#a20021] focus:shadow-[0_0_0_4px_rgba(162,0,33,0.2),0_2px_8px_rgba(0,0,0,0.3)]' 
                : 'bg-white text-[#333] border-[#e0e0e0] placeholder:text-[#999] focus:border-[#a20021] focus:shadow-[0_0_0_4px_rgba(162,0,33,0.1),0_2px_8px_rgba(0,0,0,0.1)]'
            } focus:outline-none`}
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')}
              className={`absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none text-xl cursor-pointer py-1 px-2 transition-all duration-200 rounded ${
                isDarkMode 
                  ? 'text-[#888] hover:text-[#a20021] hover:bg-[rgba(162,0,33,0.1)]' 
                  : 'text-[#999] hover:text-[#a20021] hover:bg-[rgba(162,0,33,0.05)]'
              }`}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="mb-8 flex justify-center">
          <div className={`inline-flex gap-1.5 p-1 rounded-lg ${
            isDarkMode 
              ? 'bg-[#2d2d2d] shadow-[0_2px_10px_rgba(0,0,0,0.3)]' 
              : 'bg-white shadow-[0_2px_10px_rgba(0,0,0,0.1)]'
          }`}>
            <button 
              className={`py-2 px-4 border-none rounded-md cursor-pointer font-medium transition-all duration-200 text-sm ${
                filter === 'all'
                  ? 'bg-gradient-to-br from-[#710117] to-[#a20021] text-white'
                  : isDarkMode 
                    ? 'bg-transparent text-[#b0b0b0] hover:bg-[#404040] hover:text-white'
                    : 'bg-transparent text-[#6c757d] hover:bg-[#e9ecef] hover:text-[#495057]'
              }`}
              onClick={() => setFilter('all')}
            >
              All ({documents.length})
            </button>
            <button 
              className={`py-2 px-4 border-none rounded-md cursor-pointer font-medium transition-all duration-200 text-sm ${
                filter === 'active'
                  ? 'bg-gradient-to-br from-[#710117] to-[#a20021] text-white'
                  : isDarkMode 
                    ? 'bg-transparent text-[#b0b0b0] hover:bg-[#404040] hover:text-white'
                    : 'bg-transparent text-[#6c757d] hover:bg-[#e9ecef] hover:text-[#495057]'
              }`}
              onClick={() => setFilter('active')}
            >
              Active ({documents.filter(d => d.tracking.isActive).length})
            </button>
            <button 
              className={`py-2 px-4 border-none rounded-md cursor-pointer font-medium transition-all duration-200 text-sm ${
                filter === 'completed'
                  ? 'bg-gradient-to-br from-[#710117] to-[#a20021] text-white'
                  : isDarkMode 
                    ? 'bg-transparent text-[#b0b0b0] hover:bg-[#404040] hover:text-white'
                    : 'bg-transparent text-[#6c757d] hover:bg-[#e9ecef] hover:text-[#495057]'
              }`}
              onClick={() => setFilter('completed')}
            >
              Completed ({documents.filter(d => !d.tracking.isActive).length})
            </button>
          </div>
        </div>

        {filteredDocuments.length === 0 ? (
          <div className={`text-center py-[60px] px-5 rounded-xl ${
            isDarkMode 
              ? 'bg-[#2d2d2d] shadow-[0_2px_10px_rgba(0,0,0,0.3)]' 
              : 'flex flex-col bg-white mt-4 shadow-[0_2px_10px_rgba(0,0,0,0.1)]'
          }`}>
            <div className={`text-6xl mb-5 ${isDarkMode ? 'text-[#b0b0b0]' : ''}`}>
              📋
            </div>
            <h3 className={`mb-2.5 text-2xl ${isDarkMode ? 'text-white' : 'text-[#2c3e50]'}`}>
              No tracked documents
            </h3>
            <p className={`mb-2.5 text-base ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>
              No documents match the current filter.
            </p>
          </div>
        ) : (
          <div className="admin-tracking-grid">
            {filteredDocuments.map((doc) => {
              const displayName = getDocumentName(doc);
              console.log(`🎨 Admin RENDERING - doc.id: ${doc.id}, displayName: "${displayName}", doc.data:`, doc.data);
              return (
              <div key={doc.id} className="admin-tracking-card">
                <div className="admin-tracking-card-header">
                  <div className="document-info">
                    <h3>{displayName}</h3>
                    <p className="owner-info">Owner: {getOwnerName(doc.owner)}</p>
                  </div>
                  <div className="tracking-status">
                    {doc.tracking.receivingStatus && (
                      <span 
                        className="status-badge receiving"
                        style={{ backgroundColor: getStatusColor(doc.tracking.receivingStatus) }}
                      >
                        {doc.tracking.receivingStatus}
                      </span>
                    )}
                    {doc.tracking.resultStatus && (
                      <span 
                        className="status-badge result"
                        style={{ backgroundColor: getStatusColor(doc.tracking.resultStatus) }}
                      >
                        {doc.tracking.resultStatus}
                      </span>
                    )}
                    {!doc.tracking.receivingStatus && !doc.tracking.resultStatus && (
                      <span className="status-badge pending">Pending</span>
                    )}
                    {doc.tracking.isActive ? (
                      <span className="status-badge active">Active</span>
                    ) : (
                      <span className="status-badge completed">Completed</span>
                    )}
                  </div>
                </div>

                <div className="admin-tracking-card-body">
                  <div className="tracking-info">
                    <div className="info-item">
                      <span className="label">Started:</span>
                      <span className="value">{formatDate(doc.tracking.dateStarted)}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Last Updated:</span>
                      <span className="value">{formatDate(doc.tracking.lastUpdated)}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Steps:</span>
                      <span className="value">{doc.tracking.steps.length}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Comments:</span>
                      <span className="value">{doc.tracking.comments.length}</span>
                    </div>
                  </div>

                  <div className="tracking-actions">
                    <button 
                      className="btn-primary"
                      onClick={() => onDocumentSelect(doc)}
                    >
                      Manage Tracking
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminTrackingList;
