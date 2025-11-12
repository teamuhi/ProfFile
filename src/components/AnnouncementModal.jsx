import { useEffect, useState } from 'react';
import { formatDateTime } from '../utils/dateUtils';
import '../styles/AnnouncementModal.css';
import { useTheme } from '../contexts/ThemeContext';


function AnnouncementModal({ announcement, isOpen, onClose }) {
  const [selectedImage, setSelectedImage] = useState(null);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const { isDarkMode } = useTheme();

  // Helper function to download files
  const downloadFile = async (url, filename) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error downloading file:', error);
      // Fallback: open in new tab
      window.open(url, '_blank');
    }
  };

  // Helper function to check if file is an image
  const isImageFile = (filename, type) => {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    const imageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp', 'image/svg+xml'];
    
    const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    return imageExtensions.includes(extension) || imageTypes.includes(type);
  };

  // Helper function to open image viewer
  const openImageViewer = (imageUrl, imageName) => {
    setSelectedImage({ url: imageUrl, name: imageName });
    setIsImageViewerOpen(true);
  };

  // Helper function to close image viewer
  const closeImageViewer = () => {
    setSelectedImage(null);
    setIsImageViewerOpen(false);
  };

  // Helper function to format markdown-like text
  const formatMarkdownText = (text) => {
    if (!text) return '';
    
    let formatted = text;
    
    // Bold + Italic: ***text*** or ___text___ (must be first to avoid conflicts)
    formatted = formatted.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    formatted = formatted.replace(/___([^_]+)___/g, '<strong><em>$1</em></strong>');
    
    // Strikethrough: ~~text~~
    formatted = formatted.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    
    // Bold: **text** or __text__
    formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    
    // Italic: *text* or _text_
    // Using word boundaries and non-greedy matching to avoid conflicts
    formatted = formatted.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    formatted = formatted.replace(/\b_([^_\n]+)_\b/g, '<em>$1</em>');
    
    // Underline: <u>text</u> (HTML style)
    formatted = formatted.replace(/<u>([^<]+)<\/u>/gi, '<u>$1</u>');
    
    // Hyperlinks: [text](url)
    formatted = formatted.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    
    // Line breaks
    formatted = formatted.replace(/\n/g, '<br>');
    
    return formatted;
  };
  // Handle ESC key to close modal
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);


  if (!isOpen || !announcement) return null;

  return (
    <div className={`fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000]`} onClick={onClose}>
      <div className={`bg-white flex flex-col gap-4 text-center rounded-[20px] border-2 border-[#2020208a] w-full pb-[3em] max-w-[1200px] max-h-[90vh] overflow-y-auto shadow-[0_10px_30px_rgba(0,0,0,0.3)] text-[#1f2937] animate-[fadeIn_0.2s_ease-in-out] ${isDarkMode ? "!bg-[#353535]" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className={`text-white border-b flex justify-between items-center p-[1.5em_2.7em] bg-[#9e1d1d] m-0 rounded-t-[12px] ${isDarkMode ? "!bg-[#252525] !border-b-[#252525]" : ""}`}>
          <h2 className={`text-start text-white text-[1.5rem] font-semibold`}>{announcement.title}</h2>
          <button className={`bg-none border-none text-[3em] cursor-pointer text-white p-0 w-[30px] h-[30px] flex items-center justify-center rounded-full transition-all duration-300 ease-in-out hover:text-[#aaaaaa] ${isDarkMode ? "!text-[#ffffff] hover:!text-[#bbbbbb]" : ""}`} onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className={`p-[3em] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
          <div className={`mb-[24px] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>
            <div dangerouslySetInnerHTML={{ __html: formatMarkdownText(announcement.content) }} />
          </div>
          
          {((announcement.images && announcement.images.length > 0) || (announcement.attachments && announcement.attachments.length > 0)) && (
            <div className={`mb-[24px]`}>
              <h4 className={`text-[#1f2937] text-[1.125rem] font-[600] m-[0_0_16px_0] ${isDarkMode ? "!text-[#ffffff]" : ""}`}>Attachments ({announcement.images ? announcement.images.length : announcement.attachments.length})</h4>
              <div className={`grid grid-cols-[repeat(auto-fit,_minmax(200px,_1fr))] gap-4`}>
                {announcement.images ? 
                  announcement.images.map((image, index) => {
                    // Handle both formats: images array of objects or images array of strings
                    const imageUrl = typeof image === 'string' ? image : image.url;
                    const imageName = typeof image === 'string' ? `Image ${index + 1}` : image.name;
                    const imageSize = typeof image === 'string' ? 0 : image.size;
                    const imageType = typeof image === 'string' ? 'image/jpeg' : image.type;
                    const isImage = isImageFile(imageName, imageType);
                    
                    return (
                      <div key={index} className={`rounded-[12px] overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.1)] transition-transform duration-200 ease-in-out`}>
                        <div 
                          className={`${isImage ? 'transition-transform transition-shadow duration-200 ease-in-out hover:[transform:scale(1.1)]' : ''}`}
                          onClick={() => isImage && openImageViewer(imageUrl, imageName)}
                        >
                          <img className={`w-full h-[200px] object-cover block max-w-full cursor-pointer ${isDarkMode ? "!bg-[#454545]" : ""}`} src={imageUrl} alt={`${announcement.title} ${index + 1}`} />
                          {/* {isImage && (
                            <div className={`absolute inset-0 bg-[rgba(0,0,0,0.6)] flex items-center justify-center opacity-0 transition-opacity duration-200 ease-in-out`}>
                              <span className={`text-white text-[24px] [text-shadow:0_2px_4px_rgba(0,0,0,0.5)]`}>🔍</span>
                            </div>
                          )} */}
                        </div>
                        <div className={`px-3 py-2 bg-[#f8f9fa] border-t border-t-[#e9ecef] flex justify-between items-center gap-2 ${isDarkMode ? "!bg-[#383838] !border-t-[rgba(255,255,255,0.4)]" : ""}`}>
                          <div className={`flex-1 min-w-[0]`}>
                            <p className={`m-0 mb-1.5 text-[12px] text-[#495057] font-medium whitespace-nowrap overflow-hidden overflow-ellipsis ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{imageName}</p>
                            <small className={`text-[#6c757d] text-[10px] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{(imageSize / 1024 / 1024).toFixed(2)} MB</small>
                          </div>
                          <button 
                            className={`bg-[#ff8000] text-white border-none px-[1em] py-[0.8em] rounded-[4px] text-[10px] cursor-pointer transition-colors duration-200 ease-in-out flex-shrink-0 hover:bg-[#e67300]`}
                            onClick={() => downloadFile(imageUrl, imageName)}
                            title="Download file"
                          >
                            ⬇️ Download
                          </button>
                        </div>
                      </div>
                    );
                  }) :
                  announcement.attachments.map((attachment, index) => {
                    const isImage = isImageFile(attachment.name, attachment.type);
                    
                    return (
                      <div key={index} className={`rounded-[12px] overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.1)] transition-transform duration-200 ease-in-out`}>
                        <div 
                          className={`${isImage ? 'cursor-pointer transition-transform transition-shadow duration-200 ease-in-out' : ''}`}
                          onClick={() => isImage && openImageViewer(attachment.url, attachment.name)}
                        >
                          <img className={`w-full h-[200px] object-cover block max-w-full cursor-pointer`} src={attachment.url} alt={`${announcement.title} ${index + 1}`} />
                          {/* {isImage && (
                            <div className={`absolute inset-0 bg-[rgba(0,0,0,0.6)] flex items-center justify-center opacity-0 transition-opacity duration-200 ease-in-out z-[1]`}>
                              <span className={`text-white text-[24px] [text-shadow:0_2px_4px_rgba(0,0,0,0.5)]`}>🔍</span>
                            </div>
                          )} */}
                        </div>
                        <div className={`px-3 py-2 bg-[#f8f9fa] border-t border-t-[#e9ecef] flex justify-between items-center gap-2 ${isDarkMode ? "!bg-[#454545] !border-t-[rgba(255,255,255,0.4)]" : ""}`}>
                          <div className={`flex-1 min-w-[0]`}>
                            <p className={`m-0 mb-1.5 text-[12px] text-[#495057] font-medium whitespace-nowrap overflow-hidden overflow-ellipsis ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{attachment.name}</p>
                            <small className={`text-[#6c757d] text-[10px] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{(attachment.size / 1024 / 1024).toFixed(2)} MB</small>
                          </div>
                          <button 
                           className={`bg-[#ff8000] text-white border-none px-[1em] py-[0.8em] rounded-[4px] text-[10px] cursor-pointer transition-colors duration-200 ease-in-out flex-shrink-0 hover:bg-[#e67300]`} 
                            onClick={() => downloadFile(attachment.url, attachment.name)}
                            title="Download file"
                          >
                            ⬇️ Download
                          </button>
                        </div>
                      </div>
                    );
                  })
                }
              </div>
            </div>
          )}
          
          <div className={`bg-[#f9fafb] rounded-[12px] p-5 border border-[#e5e7eb] ${isDarkMode ? "!bg-[#494949] !border-[rgba(255,255,255,0.2)]" : ""}`}>
            <div className={`flex justify-between items-center py-2 border-b border-b-[#e5e7eb] ${isDarkMode ? "!border-b-[rgba(255,255,255,0.5)]" : ""}`}>
              <span className={`text-[#374151] text-[0.875rem] font-[600] ${isDarkMode ? "!text-[#eeeeee] !font-[500]" : ""}`}>Posted by:</span>
              <span className={`text-[#6b7280] text-[0.875rem] text-right ${isDarkMode ? "!text-[#dddddd] !font-[400]" : ""}`}>{announcement.authorName || 'Unknown'}</span>
            </div>
            
            <div className={`flex justify-between items-center py-2 border-b border-b-[#e5e7eb] ${isDarkMode ? "!border-b-[rgba(255,255,255,0.5)]" : ""}`}>
              <span className={`text-[#374151] text-[0.875rem] font-[600] ${isDarkMode ? "!text-[#eeeeee] !font-[500]" : ""}`}>Date created:</span>
              <span className={`text-[#6b7280] text-[0.875rem] text-right ${isDarkMode ? "!text-[#dddddd] !font-[400]" : ""}`}>{formatDateTime(announcement.dateCreated)}</span>
            </div>
            
            {announcement.lastModified && announcement.lastModified !== announcement.dateCreated && (
              <div className={`flex justify-between items-center py-2 border-b border-b-[#e5e7eb]`}>
                <span className={`text-[#374151] text-[0.875rem] font-[600]`}>Last modified:</span>
                <span className={`text-[#6b7280] text-[0.875rem] text-right`}>{formatDateTime(announcement.lastModified)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Viewer Modal */}
      {isImageViewerOpen && selectedImage && (
        <div className={`fixed top-0 left-0 w-full h-full bg-[rgba(0,0,0,0.7)] flex items-center justify-center z-[2000] backdrop-blur-[4px]`} onClick={closeImageViewer}>
          <div className={`bg-white rounded-[16px] max-w-[90vw] max-h-[90vh] w-auto h-auto overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.3)] animate-[imageViewerSlideIn_0.3s_ease-out]`} onClick={(e) => e.stopPropagation()}>
            <div className={`flex justify-between items-center py-[0.9rem] px-[2rem] border-b border-b-[#e5e7eb] bg-[#ab2626] ${isDarkMode ? "!bg-[#252525] !border-b-[transparent]" : ""}`}>
              <h3 className={`m-0 text-[1.1rem] text-white font-semibold whitespace-nowrap overflow-hidden overflow-ellipsis max-w-[70%]`}>{selectedImage.name}</h3>
              <button className={`bg-none border-none text-[2.5rem] cursor-pointer text-white rounded-[4px] transition-all duration-50 ease-in-out hover:text-[#1a1a1a] ${isDarkMode ? "!text-[#ffffff] hover:!text-[#bbbbbb]" : ""}`} onClick={closeImageViewer}>
                ×
              </button>
            </div>
            <div className={`p-[20px] bg-[#f8f9fa] text-center ${isDarkMode ? "!bg-[#353535]" : ""}`}>
              <img className={`max-w-full max-h-[60vh] object-contain rounded-[8px] shadow-[0_4px_12px_rgba(0,0,0,0.1)]`} src={selectedImage.url} alt={selectedImage.name} />
            </div>
            <div className={`px-5 py-4 border-t border-t-[#e5e7eb] text-center bg-white ${isDarkMode ? "!bg-[#353535] !border-t-[transparent]" : ""}`}>
              <button 
                className={`bg-[#a81212] text-white border-none px-6 py-3 rounded-[8px] text-[14px] font-medium cursor-pointer transition-all duration-30 ease-in-out hover:bg-[#720909]`}
                onClick={() => downloadFile(selectedImage.url, selectedImage.name)}
              >
                ⬇️ Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AnnouncementModal;
