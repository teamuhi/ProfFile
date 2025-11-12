import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import apiService from '../services/apiService';
import { formatDate } from '../utils/dateUtils';
import { useTheme } from '../contexts/ThemeContext';

export default function AnnouncementsPage() {
  const navigate = useNavigate();
  const { isDarkMode } = useTheme();
  const [allAnnouncements, setAllAnnouncements] = useState([]);
  const [announcementSearchTerm, setAnnouncementSearchTerm] = useState('');
  const [announcementDateFilter, setAnnouncementDateFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);

  // Format markdown text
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
    e.stopPropagation();
    setSelectedImage(imageUrl);
    setIsImageModalOpen(true);
  };

  const closeImageModal = () => {
    setIsImageModalOpen(false);
    setSelectedImage(null);
  };

  // Load announcements on mount
  useEffect(() => {
    const loadAnnouncements = async () => {
      try {
        setLoading(true);
        const response = await apiService.getAnnouncements();
        
        if (response && response.announcements) {
          // Filter announcements by scheduling rules
          const filteredAnnouncements = filterAnnouncementsByDate(response.announcements);
          setAllAnnouncements(filteredAnnouncements);
        } else {
          setAllAnnouncements([]);
        }
      } catch (error) {
        console.error('Error fetching announcements:', error);
        setAllAnnouncements([]);
      } finally {
        setLoading(false);
      }
    };

    loadAnnouncements();
  }, []);

  // Filter announcements by date and scheduling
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

  // Filter announcements for display
  const getFilteredAnnouncements = () => {
    let filtered = allAnnouncements;

    // Apply search filter
    if (announcementSearchTerm.trim()) {
      filtered = filtered.filter(announcement =>
        announcement.title.toLowerCase().includes(announcementSearchTerm.toLowerCase()) ||
        announcement.content.toLowerCase().includes(announcementSearchTerm.toLowerCase())
      );
    }

    // Apply date filter
    if (announcementDateFilter !== 'all') {
      const now = new Date();
      const filterDate = new Date();
      
      switch (announcementDateFilter) {
        case '7days':
          filterDate.setDate(now.getDate() - 7);
          break;
        case '30days':
          filterDate.setDate(now.getDate() - 30);
          break;
        case '90days':
          filterDate.setDate(now.getDate() - 90);
          break;
        default:
          break;
      }
      
      if (announcementDateFilter !== 'all') {
        filtered = filtered.filter(announcement => {
          const createdDate = new Date(announcement.dateCreated);
          return createdDate >= filterDate;
        });
      }
    }

    return filtered;
  };

  return (
    <div className="main-page-vertical-container">
      <TopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className="main-content">
          <div className={`flex-1 p-6 md:py-20 overflow-y-auto rounded-tl-[10px] rounded-tr-[10px] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[rgb(255,237,237)]'}`}>
            <div className="w-full max-w-[1200px] mx-auto p-5">
              {/* Header */}
              <div className="flex items-center gap-5 mb-8 pb-4 border-b-2 border-gray-200">
                <button 
                  className="bg-[#b82020] text-white border-none px-5 py-4 rounded-lg cursor-pointer text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#911818] hover:shadow-[0_5px_12px_rgba(0,0,0,0.3)]" 
                  onClick={() => navigate('/home')}
                >
                  &larr; Back to Dashboard
                </button>
                <h2 className={`m-0 text-[28px] font-semibold ${isDarkMode ? 'text-white' : 'text-black'}`}>All Announcements</h2>
              </div>
              
              {/* Filters */}
              <div className="flex gap-5 mb-8 items-center flex-wrap">
                <div className="flex-1 min-w-[300px]">
                  <input
                    type="text"
                    placeholder="Search announcements by title or content..."
                    value={announcementSearchTerm}
                    onChange={(e) => setAnnouncementSearchTerm(e.target.value)}
                    className={`outline-none w-full px-4 py-3 border-2 rounded-lg text-sm transition-all duration-200 focus:border-[#a20020] focus:shadow-[0_0_4px_#eb4263] focus:-translate-y-0.5 hover:border-[#a20020] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a] text-white' : 'bg-white border-gray-200'}`}
                  />
                </div>
                
                <div className="min-w-[200px]">
                  <select
                    value={announcementDateFilter}
                    onChange={(e) => setAnnouncementDateFilter(e.target.value)}
                    className={`outline-none w-full px-4 py-3 border-2 rounded-lg text-sm cursor-pointer transition-all duration-200 focus:border-[#a20020] focus:shadow-[0_0_4px_#eb4263] focus:-translate-y-0.5 hover:border-[#a20020] ${isDarkMode ? 'bg-[#2a2a2a] border-[#3a3a3a] text-white' : 'bg-white border-gray-200'}`}
                  >
                    <option value="all">All Time</option>
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="90days">Last 90 Days</option>
                  </select>
                </div>
              </div>
              
              {/* Loading State */}
              {loading && (
                <div className={`text-center py-12 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#b82020]"></div>
                  <p className="mt-4">Loading announcements...</p>
                </div>
              )}
              
              {/* Announcements List */}
              {!loading && (
                <div className="flex flex-col gap-5">
                  {getFilteredAnnouncements().sort((a, b) => {
                    // Pinned announcements come first
                    if (a.isPinned && !b.isPinned) return -1;
                    if (!a.isPinned && b.isPinned) return 1;
                    // Then sort by date (newest first)
                    return new Date(b.dateCreated) - new Date(a.dateCreated);
                  }).map(announcement => (
                    <div 
                      key={announcement.id} 
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 ${
                        announcement.isPinned 
                          ? `border-l-4 border-l-[#b82020] ${isDarkMode ? 'bg-gradient-to-r from-[#b82020]/10 to-transparent' : 'bg-gradient-to-r from-[#b82020]/5 to-transparent'}`
                          : `border-gray-300 ${isDarkMode ? 'bg-[#333333] border-[#444444]' : 'bg-white'}`
                      } ${isDarkMode ? 'hover:shadow-[0_4px_12px_rgba(0,0,0,0.3)]' : 'hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)]'}`}
                      onClick={() => openAnnouncementModal(announcement)}
                    >
                      <div className="flex flex-col gap-3">
                        <h4 className={`m-0 font-semibold text-base ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333333]'}`}>
                          {announcement.isPinned && <span>📌 </span>}
                          {announcement.title}
                        </h4>
                        <div 
                          className={`text-sm leading-relaxed break-words ${isDarkMode ? 'text-[#cccccc]' : 'text-[#666666]'}`}
                          dangerouslySetInnerHTML={{ 
                            __html: formatMarkdownText(announcement.content.substring(0, 200) + (announcement.content.length > 200 ? '...' : ''))
                          }}
                        />
                        <div className={`flex gap-4 text-xs flex-wrap ${isDarkMode ? 'text-[#999999]' : 'text-[#999999]'}`}>
                          <span className="font-medium">
                            {formatDate(announcement.dateCreated)}
                          </span>
                          {announcement.authorName && (
                            <span className="italic">
                              By: {announcement.authorName}
                            </span>
                          )}
                        </div>
                      </div>
                      {((announcement.images && announcement.images.length > 0) || (announcement.attachments && announcement.attachments.length > 0)) && (
                        <div className="flex gap-3 mt-3">
                          <div 
                            className="max-w-[200px] rounded-md overflow-hidden relative cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={(e) => {
                              const firstAttachment = announcement.images ? announcement.images[0] : announcement.attachments[0];
                              const firstImageUrl = typeof firstAttachment === 'string' ? firstAttachment : firstAttachment.url;
                              openImageModal(firstImageUrl, e);
                            }}
                          >
                            <img 
                              src={(() => {
                                const firstAttachment = announcement.images ? announcement.images[0] : announcement.attachments[0];
                                return typeof firstAttachment === 'string' ? firstAttachment : firstAttachment.url;
                              })()} 
                              alt={announcement.title}
                              className="w-full h-auto object-cover"
                            />
                            {((announcement.images && announcement.images.length > 1) || (announcement.attachments && announcement.attachments.length > 1)) && (
                              <div className="absolute bottom-2 right-2 bg-black/70 text-white px-2 py-1 rounded text-xs font-semibold">
                                +{announcement.images ? announcement.images.length - 1 : announcement.attachments.length - 1} more
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  
                  {getFilteredAnnouncements().length === 0 && (
                    <div className={`text-center py-12 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#666666]'}`}>
                      <p>No announcements found matching your criteria.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Announcement Modal */}
      {isModalOpen && selectedAnnouncement && (
        <div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={closeAnnouncementModal}
        >
          <div 
            className={`rounded-lg max-w-[600px] w-full max-h-[80vh] overflow-y-auto p-6 ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className={`text-xl font-bold m-0 ${isDarkMode ? 'text-white' : 'text-black'}`}>
                  {selectedAnnouncement.isPinned && <span>📌 </span>}
                  {selectedAnnouncement.title}
                </h3>
                <div className={`text-sm mt-2 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#666666]'}`}>
                  <p>{formatDate(selectedAnnouncement.dateCreated)}</p>
                  {selectedAnnouncement.authorName && (
                    <p>By: {selectedAnnouncement.authorName}</p>
                  )}
                </div>
              </div>
              <button 
                onClick={closeAnnouncementModal}
                className={`text-2xl bg-none border-none cursor-pointer transition-colors ${isDarkMode ? 'text-[#b0b0b0] hover:text-white' : 'text-[#666666] hover:text-black'}`}
              >
                ✕
              </button>
            </div>

            <div 
              className={`text-sm leading-relaxed ${isDarkMode ? 'text-[#cccccc]' : 'text-[#333333]'}`}
              dangerouslySetInnerHTML={{ 
                __html: formatMarkdownText(selectedAnnouncement.content)
              }}
            />

            {((selectedAnnouncement.images && selectedAnnouncement.images.length > 0) || (selectedAnnouncement.attachments && selectedAnnouncement.attachments.length > 0)) && (
              <div className="mt-6">
                <h4 className={`font-semibold ${isDarkMode ? 'text-white' : 'text-black'}`}>Attachments</h4>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  {(selectedAnnouncement.images || selectedAnnouncement.attachments || []).map((attachment, idx) => {
                    const imageUrl = typeof attachment === 'string' ? attachment : attachment.url;
                    return (
                      <div 
                        key={idx} 
                        className="cursor-pointer hover:opacity-80 transition-opacity rounded-lg overflow-hidden"
                        onClick={(e) => openImageModal(imageUrl, e)}
                      >
                        <img 
                          src={imageUrl} 
                          alt={`Attachment ${idx + 1}`}
                          className="w-full h-auto rounded-lg"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Image Modal */}
      {isImageModalOpen && selectedImage && (
        <div 
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          onClick={closeImageModal}
        >
          <div className="flex items-center justify-center">
            <img 
              src={selectedImage} 
              alt="Full size" 
              className="max-w-full max-h-[90vh] rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}
