import { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import templateAPI from '../services/templateAPI';
import '../css/DocumentTracking.css';

function DocumentTrackingList({ documents, onDocumentSelect }) {
  const { isDarkMode } = useTheme();
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isListView, setIsListView] = useState(false); // false = card view (default), true = list view

  // Fetch templates for filtering
  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setError('');
      const response = await templateAPI.getTemplates();
      if (response.success && response.data) {
        // Filter only active templates
        const activeTemplates = response.data.filter(t => t.isActive === true && t.status === 'active');
        setTemplates(activeTemplates);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
      setError('Failed to load templates');
    }
  };

  // Helper function to get document display name
  const getDocumentName = (doc) => {
    console.log('🔍 DocumentTrackingList - getDocumentName called for doc:', doc.id);
    console.log('🔍 DocumentTrackingList - doc.data:', doc.data);
    console.log('🔍 DocumentTrackingList - doc.data?.title:', doc.data?.title);
    console.log('🔍 DocumentTrackingList - doc.data?.templateName:', doc.data?.templateName);
    console.log('🔍 DocumentTrackingList - doc.documentType:', doc.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (doc.data?.title) {
      console.log('🔍 DocumentTrackingList - Using data.title:', doc.data.title);
      return doc.data.title;
    }
    if (doc.data?.templateName) {
      console.log('🔍 DocumentTrackingList - Using data.templateName:', doc.data.templateName);
      return doc.data.templateName;
    }
    console.log('🔍 DocumentTrackingList - Using documentType:', doc.documentType);
    return doc.documentType || 'Document';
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
      }
      return 'Invalid date';
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Error formatting date';
    }
  };


  return (
    <div className="max-w-[1400px] m-[0_auto]">
      <div className="flex flex-col justify-center items-center mt-[2em] mb-[30px] text-center">
        <h1 className={`!text-[2.9rem] !font-[400] drop-shadow-[0_0_3px_rgba(0,0,0,0.07)] text-[#000] ${ isDarkMode ? "text-white" : "" }`}>Document Tracking</h1>
        <p className={`text-[#6c757d] text-[1.1rem] m-[0] ${isDarkMode ? "text-[#7a7a7a]" : "" }`}>Track the status of your submitted documents</p>
      </div>

      {/* Search Bar */}
      <div className="relative mb-[20px] max-w-[600px] mx-auto">
        <input
          type="text"
          placeholder="Search documents..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`w-full py-[12px] pr-[40px] pl-[16px] border-[2px] border-[#e0e0e0] rounded-[10px] text-[1rem] bg-white text-[#333] transition-all duration-300 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.05)] outline-none hover:border-[darkred] focus:border-[darkred] ${ isDarkMode ? "!bg-[#222] border-[rgba(255,255,255,0.2)] text-white placeholder-[rgba(255,255,255,0.3)]" : "" }`}
        />
        {searchTerm && (
          <button 
            onClick={() => setSearchTerm('')}
            className={`absolute right-[12px] top-1/2 -translate-y-1/2 bg-none border-none text-[1.3rem] cursor-pointer py-[4px] px-[8px] transition-all duration-200 ease-in-out rounded-[4px] ${isDarkMode ? 'text-[#aaaaaa] hover:text-[#ff6b6b] hover:bg-[#3a3a3a]' : 'text-[#999] hover:text-[darkred]'}`}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {/* Filter Section */}
      <div className="flex justify-between items-center flex-wrap gap-[15px] mb-[20px]">
        <div className="flex items-center gap-[8px]">
          <label htmlFor="template-filter" className={`font-[400] text-[#495057] whitespace-nowrap text-[1rem] ${isDarkMode ? "text-[#eee]" : "" }`}>Filter By:</label>
          <select 
            id="template-filter"
            value={selectedTemplate} 
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className={`py-[8px] px-[12px] border-[2px] border-[#dee2e6] rounded-[6px] bg-white cursor-pointer text-[14px] text-[#2c3e50] outline-none ${isDarkMode ? "!bg-[#333] text-[#ccc] border-[rgba(255,255,255,0.2)]" : "" }`}
          >
            <option value="" style={isDarkMode ? { backgroundColor: '#2d2d2d' } : {}}>All Templates</option>
            {templates.map(template => (
              <option key={template.id} value={template.id} style={isDarkMode ? { backgroundColor: '#2d2d2d' } : {}}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center">
          <button 
            type="button" 
            className="py-[0.6rem] px-[1.2rem] bg-[linear-gradient(135deg,#a20021,#710117)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-300 ease-in-out shadow-[0_2px_4px_rgba(162,0,33,0.2)] hover:bg-[linear-gradient(135deg,#8b001d,#5a0113)]"
            onClick={() => setIsListView(v => !v)}
          >
            {isListView ? "Card View" : "List View"}
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="tracking-content">
        {documents.filter(doc => {
          // Filter by selected template
          if (selectedTemplate && doc.data?.templateId !== selectedTemplate) return false;
          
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
        }).length === 0 ? (
          <div className={`flex flex-col bg-white rounded-[12px] mt-[1em] shadow-[0_2px_10px_rgba(0,0,0,0.1)] items-center justify-center text-center p-[4em_2em] gap-[20px] ${isDarkMode ? '!bg-[#2b2b2b] !shadow-[0_2px_10px_rgba(0,0,0,0.3)] border border-[#444]' : ''}`}>
            <div className={`text-[2.5rem] w-[64px] h-[64px] rounded-[16px] flex items-center justify-center mb-[16px] ${isDarkMode ? 'bg-[#3a3a3a] text-[#aaaaaa]' : 'bg-[#f3f4f6] text-[#9ca3af]'}`}>📋</div>
            <h3 className={`text-[1.5rem] mb-[0.5rem] ${isDarkMode ? 'text-[#f0f0f0]' : 'text-[#2c3e50]'}`}>No tracked documents</h3>
            <p className={`text-[1rem] italic m-0 ${isDarkMode ? 'text-[#9a9a9a]' : 'text-[#6c757d]'}`}>You haven't started tracking any documents yet.</p>
          </div>
        ) : isListView ? (
          <div className={`rounded-[10px] shadow-[0_2px_8px_rgba(0,0,0,0.1)] overflow-x-auto mt-[1.5rem] ${isDarkMode ? 'shadow-[0_2px_8px_rgba(0,0,0,0.3)]' : ''}`}>
            <table className={`w-full border-collapse ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
              <thead>
                <tr className={`${isDarkMode ? 'bg-gradient-to-br from-[#ef5350] to-[#c62828]' : 'bg-gradient-to-br from-[#a20021] to-[#710117]'} text-white`}>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Document Name</th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Status</th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Started</th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Last Updated</th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Steps</th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'}`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.filter(doc => {
                  // Filter by selected template
                  if (selectedTemplate && doc.data?.templateId !== selectedTemplate) return false;
                  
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
                }).map((doc) => {
                  const displayName = getDocumentName(doc);
                  return (
                    <tr key={doc.id} className={`transition-colors duration-200 ${
                      isDarkMode
                        ? 'border-b border-[rgba(255,255,255,0.1)] hover:bg-[rgba(255,255,255,0.05)]'
                        : 'border-b border-[#e0e0e0] hover:bg-[#fff5f5]'
                    }`}>
                      <td className={`p-4 text-[0.9rem] font-medium ${isDarkMode ? 'text-white' : 'text-[#222]'}`}>
                        {displayName}
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        <span className={`py-1 px-3 rounded-[20px] text-[0.875rem] font-medium ${
                          doc.tracking.receivingStatus
                            ? isDarkMode
                              ? 'bg-[rgba(244,67,54,0.2)] text-[#6bef50]'
                              : 'bg-[#ffebee] text-[#91ff00]'
                            : isDarkMode
                              ? 'bg-[rgba(198,40,40,0.2)] text-[#ef5350]'
                              : 'bg-[#ffebee] text-[#c62828]'
                        }`}>
                          {doc.tracking.receivingStatus || 'Pending'}
                        </span>
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {formatDate(doc.tracking.dateStarted)}
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {formatDate(doc.tracking.lastUpdated)}
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {doc.tracking.steps?.length || 0}
                      </td>
                      <td className="p-4">
                        <button 
                          className={`py-2 px-4 text-white border-none rounded-md text-[0.85rem] cursor-pointer transition-all duration-200 ${
                            isDarkMode
                              ? 'bg-gradient-to-br from-[#ef5350] to-[#c62828] hover:bg-gradient-to-br hover:from-[#f44336] hover:to-[#b71c1c] hover:-translate-y-[1px]'
                              : 'bg-gradient-to-br from-[#a20021] to-[#710117] hover:bg-gradient-to-br hover:from-[#8a001c] hover:to-[#5f0114] hover:-translate-y-[1px]'
                          }`}
                          onClick={() => onDocumentSelect(doc)}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={`grid grid-cols-[repeat(auto-fill,minmax(400px,1fr))] gap-6 mt-5`}>
            {documents.filter(doc => {
              // Filter by selected template
              if (selectedTemplate && doc.data?.templateId !== selectedTemplate) return false;
              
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
            }).map((doc) => {
              const displayName = getDocumentName(doc);
              console.log(`🎨 RENDERING - doc.id: ${doc.id}, displayName: "${displayName}", doc.data:`, doc.data);
              return (
                <div 
                  key={doc.id} 
                  className={`rounded-lg cursor-pointer py-5 px-6 border transition-all duration-300 flex flex-col justify-between ${
                    isDarkMode
                      ? 'bg-[#333] border-[rgba(255,255,255,0.2)] shadow-[0_2px_4px_rgba(0,0,0,0.3)] hover:shadow-[0_4px_12px_rgba(239,83,80,0.3)] hover:-translate-y-[2px] hover:border-[#ef5350]'
                      : 'bg-white border-[#f77272] shadow-[0_2px_4px_rgba(0,0,0,0.05)] hover:-translate-y-[2px] hover:border-[#c62828]'
                  }`}
                  onClick={() => onDocumentSelect(doc)}
                >
                  <div className={`flex justify-between items-center flex-wrap gap-4 mb-6 pb-4 border-b ${
                    isDarkMode ? 'border-[rgba(255,255,255,0.2)]' : 'border-[#e0e0e0]'
                  }`}>
                    <h3 className={`text-xl m-0 overflow-hidden text-ellipsis whitespace-nowrap ${
                      isDarkMode ? 'text-white' : 'text-[#333]'
                    }`}>
                      {displayName}
                    </h3>
                    <span className={`py-1 px-3 rounded-[20px] text-[0.875rem] font-medium ${
                      doc.tracking.receivingStatus
                        ? isDarkMode
                          ? 'bg-[rgba(244,67,54,0.2)] text-[#6bef50]'
                          : 'bg-[#ffebee] text-[#91ff00]'
                        : isDarkMode
                          ? 'bg-[rgba(198,40,40,0.2)] text-[#ef5350]'
                          : 'bg-[#ffebee] text-[#c62828]'
                    }`}>
                      {doc.tracking.receivingStatus || 'Pending'}
                    </span>
                  </div>
                  <div className="mb-4">
                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-center text-[0.875rem]">
                        <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                          Started:
                        </span>
                        <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                          {formatDate(doc.tracking.dateStarted)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[0.875rem]">
                        <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                          Last Updated:
                        </span>
                        <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                          {formatDate(doc.tracking.lastUpdated)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[0.875rem]">
                        <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                          Steps:
                        </span>
                        <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                          {doc.tracking.steps?.length || 0}
                        </span>
                      </div>
                      {doc.tracking.resultStatus && (
                        <div className="flex justify-between items-center text-[0.875rem]">
                          <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                            Result:
                          </span>
                          <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                            {doc.tracking.resultStatus}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <button className={`bg-none border-none font-medium cursor-pointer py-2 px-0 transition-colors duration-300 ${
                      isDarkMode
                        ? 'text-[#ef5350] hover:text-[#e57373]'
                        : 'text-[#c62828] hover:text-[#b71c1c]'
                    }`}>
                      View Details →
                    </button>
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

export default DocumentTrackingList;
