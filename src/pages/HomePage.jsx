import '../App.css';
import '../index.css';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import AnnouncementModal from '../components/AnnouncementModal';
import ImageModal from '../components/ImageModal';
import { useState, useEffect, useRef } from "react";
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import apiService from '../services/apiService';
import { formatDate } from '../utils/dateUtils';
import PDFLOGO from '../assets/pdf-logo.png';

function HomePage() {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const { isDarkMode } = useTheme();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [recentDocuments, setRecentDocuments] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalDocuments: 0,
    mostCreatedType: '',
    mostCreatedCount: 0,
    totalDownloads: 0,
    typeCounts: {}
  });
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [analyticsFilter, setAnalyticsFilter] = useState('default'); // 'default', 'least-to-highest', 'highest-to-least'
  const filterPopupRef = useRef(null);



  // Helper function to format markdown-like text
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

  // Modal handlers
  const openAnnouncementModal = (announcement) => {
    setSelectedAnnouncement(announcement);
    setIsModalOpen(true);
  };

  const closeAnnouncementModal = () => {
    setIsModalOpen(false);
    setSelectedAnnouncement(null);
  };

  // Image modal handlers
  const openImageModal = (imageUrl, e) => {
    e.stopPropagation(); // Prevent announcement modal from opening
    setSelectedImage(imageUrl);
    setIsImageModalOpen(true);
  };

  const closeImageModal = () => {
    setIsImageModalOpen(false);
    setSelectedImage(null);
  };

  // Navigation handlers
  const handleDocumentClick = (document) => {
    // Navigate to savedDocs page with highlight parameter
    const targetPage = userRole === 'superadmin' ? '/sa-savedDocs' : '/savedDocs';
    navigate(`${targetPage}?highlight=${document.id}`);
  };

  const handleSeeAllDocuments = () => {
    navigate('/savedDocs');
  };

  const handleSeeAllAnnouncements = () => {
    navigate('/announcements');
  };

  // Filter popup handlers
  const toggleFilterPopup = () => {
    setShowFilterPopup(!showFilterPopup);
  };

  const handleFilterChange = (filterType) => {
    setAnalyticsFilter(filterType);
    setShowFilterPopup(false);
  };

  // Function to get sorted analytics data based on filter
  const getSortedAnalyticsData = () => {
    if (!analytics.typeCounts) return [];
    
    const entries = Object.entries(analytics.typeCounts);
    
    switch (analyticsFilter) {
      case 'least-to-highest':
        return entries.sort(([,a], [,b]) => a - b);
      case 'highest-to-least':
        return entries.sort(([,a], [,b]) => b - a);
      default:
        return entries; // Default order
    }
  };

  // Fetch documents and calculate analytics
  const fetchDocuments = async () => {
    try {
      console.log('🔄 Fetching recent documents from new API...');
      
      // Use the new recent documents endpoint
      const recentDocsResponse = await apiService.getRecentDocuments(5);
      
      if (recentDocsResponse.documents) {
        console.log('✅ Recent documents fetched:', recentDocsResponse.documents.length);
        console.log('📄 Recent documents:', recentDocsResponse.documents);
        
        const formattedDocs = recentDocsResponse.documents.map(doc => ({
          id: doc.id,
          type: doc.templateName || doc.documentType, // Template name for display
          documentType: doc.documentType, // Original document type
          fileName: doc.fileName, // Custom title from backend
          displayName: doc.fileName,
          lastModified: doc.dateModified,
          dateCreated: doc.dateCreated,
          status: doc.status,
          timesDownloaded: doc.timesDownloaded || 0,
          data: doc.data
        }));
        
        setRecentDocuments(formattedDocs);
        console.log('✅ Formatted recent documents:', formattedDocs);
      }

      // Fetch analytics from stats endpoint
      console.log('📊 Fetching document statistics...');
      const statsResponse = await apiService.getDocumentStats();
      
      if (statsResponse.stats) {
        const stats = statsResponse.stats;
        console.log('✅ Statistics fetched:', stats);
        
        // Find most created type
        const typeEntries = Object.entries(stats.byType);
        const mostCreatedType = typeEntries.length > 0 
          ? typeEntries.reduce((a, b) => b[1] > a[1] ? b : a)
          : ['None', 0];
        
        setAnalytics({
          totalDocuments: stats.totalDocuments,
          mostCreatedType: mostCreatedType[0],
          mostCreatedCount: mostCreatedType[1],
          totalDownloads: stats.totalDownloads,
          typeCounts: stats.byType
        });
        
        console.log('✅ Analytics updated:', {
          totalDocuments: stats.totalDocuments,
          mostCreatedType: mostCreatedType[0],
          totalDownloads: stats.totalDownloads
        });
      }

    } catch (err) {
      console.error('❌ Error fetching documents:', err);
      // Set empty data on error
      setRecentDocuments([]);
      setAnalytics({
        totalDocuments: 0,
        mostCreatedType: 'None',
        mostCreatedCount: 0,
        totalDownloads: 0,
        typeCounts: {}
      });
    }
  };

  // Helper function to filter announcements by date and scheduling
  const filterAnnouncementsByDate = (announcements) => {
    const now = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    return announcements.filter(announcement => {
      // Check if announcement is scheduled for future
      if (announcement.scheduleType === 'scheduled' && announcement.scheduledDate) {
        const scheduledDateTime = new Date(announcement.scheduledDate);
        if (announcement.scheduledTime) {
          const [hours, minutes] = announcement.scheduledTime.split(':');
          scheduledDateTime.setHours(parseInt(hours), parseInt(minutes));
        }
        // Don't show if scheduled for future
        if (scheduledDateTime > now) {
          return false;
        }
      }
      
      // Always show pinned announcements
      if (announcement.isPinned) {
        return true;
      }
      
      // Show permanent announcements
      if (announcement.scheduleType === 'permanent') {
        return true;
      }
      
      // For immediate announcements, check if within 7 days
      const createdDate = new Date(announcement.dateCreated);
      return createdDate >= sevenDaysAgo;
    });
  };

  // Fetch announcements from backend API
  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        setLoading(true);
        const response = await apiService.getAnnouncements();
        const allAnnouncementData = response.announcements || [];
        
        // Filter for recent 7 days for home display
        const recentAnnouncements = filterAnnouncementsByDate(allAnnouncementData);
        
        // Sort announcements: pinned first, then by date
        const sortedAnnouncements = recentAnnouncements.sort((a, b) => {
          // Pinned announcements come first
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          
          // Then sort by date (newest first)
          return new Date(b.dateCreated) - new Date(a.dateCreated);
        });
        
        setAnnouncements(sortedAnnouncements);
        
      } catch (err) {
        console.error('Error fetching announcements:', err);
        // Fallback to sample data if backend fetch fails
        const sampleData = [
          {
            id: 'sample1',
            title: "New PDS Template Available",
            content: "An updated Personal Data Sheet template has been released with improved formatting and additional fields.",
            images: [],
            dateCreated: new Date().toISOString(), // Make it recent
            lastModified: new Date().toISOString(),
            postedBy: "system",
            authorName: "System Administrator"
          }
        ];
        setAnnouncements(sampleData);
      } finally {
        setLoading(false);
      }
    };

    const fetchData = async () => {
      await Promise.all([
        fetchAnnouncements(),
        fetchDocuments()
      ]);
    };

    fetchData();
  }, []);

  // Close filter popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterPopupRef.current && !filterPopupRef.current.contains(event.target)) {
        setShowFilterPopup(false);
      }
    };

    if (showFilterPopup) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilterPopup]);

  // Debug theme application
  useEffect(() => {
    console.log('🏠 HomePage - Current theme:', isDarkMode ? 'Dark' : 'Light');
    console.log('🏠 HomePage - Body classes:', document.body.className);
  }, [isDarkMode]);

  return (
    <div className="main-page-vertical-container">
      <TopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className="main-content">
          <div className={`flex-1 p-6 md:py-20 overflow-y-auto rounded-tl-[10px] rounded-tr-[10px] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[rgb(255,237,237)]'}`}>
            {/* Normal Dashboard Grid */}
            <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[1400px] mx-auto w-full rounded-xl p-5 ${isDarkMode ? 'bg-[#2a2a2a]/80' : 'bg-white/80'}`}>
              {/* Announcements Section */}
              <div className={`rounded-2xl p-6 shadow-[0_2px_12px_rgba(0,0,0,0.5)] transition-shadow duration-200 md:col-span-1 md:row-span-2 flex flex-col overflow-hidden max-h-[78vh] ${isDarkMode ? 'bg-[#1e1e1e] !shadow-[0_0_5px_rgba(255,255,255,0.2)]' : 'bg-white'}`}>
                <div className="flex justify-between items-center mb-5 rounded-xl px-6 py-5 bg-gradient-to-br from-[#762323] to-[#952929] sticky top-0 z-10 flex-shrink-0">
                  <h3 className="text-[1.35rem] font-bold text-white">Announcements</h3>
                  <span className="cursor-pointer text-white font-medium transition-colors duration-200 hover:text-gray-200 hover:underline" onClick={handleSeeAllAnnouncements}>See all</span>
                </div>
                <div className="flex flex-col overflow-y-auto flex-1 px-5 py-5">
                  {loading ? (
                    <div className="loading-state">
                      <div className="loading-spinner"></div>
                      <p>Loading announcements...</p>
                    </div>
                  ) : announcements.length === 0 ? (
                    <div className="empty-state">
                      <p>No announcements available at the moment.</p>
                    </div>
                  ) : (
                    announcements.map(announcement => (
                      <div 
                        key={announcement.id} 
                        className={`border border-[rgba(0,0,0,0.2)] rounded-[6px] p-[16px] mb-[12px] shadow-[0_4px_10px_rgba(0,0,0,0.2)] border-l-[4px] border-l-[#821313] cursor-pointer transition-all duration-200 ease-linear hover:[transform:translateY(-4px)] ${announcement.isPinned ? 'pinned' : ''} ${isDarkMode ? "!bg-[#272727] !border-[rgba(255,255,255,0.17)] !border-l-[#821313] " : ""}`}
                        onClick={() => openAnnouncementModal(announcement)}
                      >
                        <div className={`my-[12px] text-[13px] leading-[1.6] text-[#475569]`}>
                          <h4 className={`text-[1rem] font-[600] text-[#1f2937] mb-[8px] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>
                            {announcement.isPinned && <span className={`inline-block mr-[4px]`}>📌 </span>}
                            {announcement.title}
                          </h4>
                          <div 
                            className={`line-clamp-3 overflow-hidden text-ellipsis leading-[1.6] text-[0.875rem] text-[#6b7280] ${isDarkMode ? "!text-[#cccccc]" : ""}`}
                            dangerouslySetInnerHTML={{ 
                              __html: formatMarkdownText(announcement.content)
                            }}
                          />
                          <div className={`flex justify-between items-center mt-[12px] pt-[12px] border-t border-[rgba(0,0,0,0.4)] gap-[12px] ${isDarkMode ? "!border-[rgba(255,255,255,0.2)]" : ""}`}>
                            <span className={`before:content-['📅'] before:text-[14px] text-[0.75rem] text-[#9ca3af] my-[4px] flex items-center gap-[4px]`}>
                              {formatDate(announcement.dateCreated)}
                            </span>
                            {announcement.authorName && (
                              <span className={`text-[0.75rem] text-[#6b7280] italic my-[4px] flex items-center gap-[4px] before:content-['👤'] before:text-[14px] ${isDarkMode ? "!text-[#dddddd]" : ""}`}>
                                By: {announcement.authorName}
                              </span>
                            )}
                          </div>
                        </div>
                        {((announcement.images && announcement.images.length > 0) || (announcement.attachments && announcement.attachments.length > 0)) && (
                          <div className={`flex gap-[8px] flex-wrap mt-[8px]`}>
                            <div 
                              className={`w-[60px] h-[60px] rounded-[8px] overflow-hidden flex-shrink-0 relative cursor-pointer transition-transform transition-shadow duration-200 ease-linear`}
                              onClick={(e) => {
                                // Handle both formats: images array of objects or attachments array of objects
                                const firstAttachment = announcement.images ? announcement.images[0] : announcement.attachments[0];
                                const firstImageUrl = typeof firstAttachment === 'string' ? firstAttachment : firstAttachment.url;
                                openImageModal(firstImageUrl, e);
                              }}
                            >
                              <img className={`w-full h-full object-cover max-w-full`}
                                src={(() => {
                                  // Handle both formats: images array of objects or attachments array of objects
                                  const firstAttachment = announcement.images ? announcement.images[0] : announcement.attachments[0];
                                  return typeof firstAttachment === 'string' ? firstAttachment : firstAttachment.url;
                                })()} 
                                alt={announcement.title} 
                              />
                              {((announcement.images && announcement.images.length > 1) || (announcement.attachments && announcement.attachments.length > 1)) && (
                                <div className={`absolute bottom-[4px] right-[4px] bg-[rgba(0,0,0,0.7)] text-white text-[0.6rem] px-[4px] py-[2px] rounded-[4px] font-[500]`}>
                                  +{announcement.images ? announcement.images.length - 1 : announcement.attachments.length - 1} more
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Documents Section */}
              <div className={`rounded-2xl p-6 shadow-[0_2px_12px_rgba(0,0,0,0.5)] transition-shadow duration-200 md:col-span-1 md:row-span-1 ${isDarkMode ? 'bg-[#1e1e1e] !shadow-[0_0_5px_rgba(255,255,255,0.2)]' : 'bg-white'}`}>
                <div className="flex justify-between items-center mb-5 rounded-xl px-6 py-5 bg-gradient-to-br from-[#762323] to-[#952929]">
                  <h3 className="text-[1.35rem] font-bold text-white">Recent Documents</h3>
                  <span className="cursor-pointer text-white font-medium transition-colors duration-200 hover:text-gray-200 hover:underline" onClick={handleSeeAllDocuments}>See all</span>
                </div>
                <div className="flex flex-col gap-3 max-h-[220px] overflow-y-auto">
                  {recentDocuments.length === 0 ? (
                    <div className="empty-state">
                      <p>No documents found. Start creating your first document!</p>
                    </div>
                  ) : (
                    recentDocuments.map(doc => (
                      <div 
                        key={doc.id} 
                        className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a]' : 'bg-gray-50 border-gray-50'}`}
                        onClick={() => handleDocumentClick(doc)}
                      >
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isDarkMode ? 'bg-gradient-to-br from-[#3a3a3a] to-[#4a4a4a]' : 'bg-gradient-to-br from-white to-[#c5bdcca1]'}`}>
                          <img src={PDFLOGO} alt={`${doc.type} document`} className="w-8 h-8 object-contain" />
                        </div>
                        <div className="flex-1 gap-2">
                          <h4 className={`text-sm font-semibold mb-1 ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#252525]'}`}>{doc.type}</h4>
                          <p className={`text-xs mb-1 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#596785]'}`}>{doc.fileName}</p>
                          <span className={`text-xs ${isDarkMode ? 'text-[#a0a0a0]' : 'text-[#333]'}`}>{formatDate(doc.dateCreated)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                </div>

              {/* Analytics Section */}
              <div className={`rounded-2xl p-6 shadow-[0_2px_12px_rgba(0,0,0,0.5)] transition-shadow duration-200 md:col-span-1 md:row-span-1 ${isDarkMode ? 'bg-[#1e1e1e] !shadow-[0_0_5px_rgba(255,255,255,0.2)]' : 'bg-white'}`}>
                <div className="flex justify-between items-center mb-5 rounded-xl px-6 py-5 bg-gradient-to-br from-[#762323] to-[#952929]">
                  <h3 className="text-[1.35rem] font-bold text-white">Document Analytics</h3>
                  <div className="relative flex items-center" ref={filterPopupRef}>
                    <ion-icon 
                      name="menu-outline" 
                      className="text-2xl text-white cursor-pointer p-1 rounded transition-all duration-200 hover:text-gray-200 hover:bg-[#91102a4d]"
                      onClick={toggleFilterPopup}
                      title="Filter analytics"
                    ></ion-icon>
                    {showFilterPopup && (
                      <div className="filter-popup">
                        <div className="filter-popup-content">
                          <h4>Filter from:</h4>
                          <div className="filter-options">
                            <div 
                              className={`filter-option ${analyticsFilter === 'least-to-highest' ? 'active' : ''}`}
                              onClick={() => handleFilterChange('least-to-highest')}
                            >
                              Least to Highest used
                            </div>
                            <div 
                              className={`filter-option ${analyticsFilter === 'highest-to-least' ? 'active' : ''}`}
                              onClick={() => handleFilterChange('highest-to-least')}
                            >
                              Highest to Least used
                            </div>
                            <div 
                              className={`filter-option ${analyticsFilter === 'default' ? 'active' : ''}`}
                              onClick={() => handleFilterChange('default')}
                            >
                              Default Order
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-5 justify-between">
                  <div className="flex gap-4">
                    <div className="text-center flex-1">
                      <div className={`text-3xl font-bold mb-1 ${isDarkMode ? 'text-white' : 'text-black'}`}>{analytics.totalDocuments}</div>
                      <div className={`text-xs font-medium ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#444952]'}`}>Total Documents</div>
                    </div>
                    <div className="text-center flex-1">
                      <div className={`text-3xl font-bold mb-1 ${isDarkMode ? 'text-white' : 'text-black'}`}>{analytics.mostCreatedCount}</div>
                      <div className={`text-xs font-medium ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#444952]'}`}>Most Created ({analytics.mostCreatedType})</div>
                    </div>
                    {/* <div className="text-center flex-1">
                      <div className="text-3xl font-bold text-white mb-1">{analytics.totalDownloads}</div>
                      <div className="text-xs text-[#444952] font-medium">Downloads</div>
                    </div> */}
                  </div>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-end justify-between h-[120px] gap-2 px-2">
                      {getSortedAnalyticsData().slice(0, 7).map(([type, count]) => {
                        const maxCount = Math.max(...Object.values(analytics.typeCounts || {}));
                        const height = maxCount > 0 ? Math.max((count / maxCount) * 100, 5) : 5;
                        
                        return (
                          <div 
                            key={type}
                            className="flex-1 bg-gradient-to-t from-[#710117] to-[#a20021] rounded-t min-h-[20px] transition-all duration-300 hover:from-[#520111] hover:to-[#94001e]" 
                            style={{height: `${height}%`}}
                            title={`${type}: ${count} documents`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex justify-between px-2">
                      {getSortedAnalyticsData().slice(0, 7).map(([type, count]) => (
                        <span key={type} title={`${count} documents`} className="text-xs text-gray-500 text-center flex-1">
                          {type}
                        </span>
                      ))}
                    </div>
                </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Announcement Modal */}
      <AnnouncementModal 
        announcement={selectedAnnouncement}
        isOpen={isModalOpen}
        onClose={closeAnnouncementModal}
      />
      
      {/* Image Modal */}
      <ImageModal 
        imageUrl={selectedImage}
        isOpen={isImageModalOpen}
        onClose={closeImageModal}
        altText="Announcement Image"
      />
    </div>
  );
}

export default HomePage;
