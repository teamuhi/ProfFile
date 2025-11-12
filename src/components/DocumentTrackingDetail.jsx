import { useState, useEffect } from 'react';
import { formatDate } from '../utils/dateUtils';
import '../css/DocumentTracking.css';
import { useTheme } from '../contexts/ThemeContext';

const getNormalizedTracking = (doc) => {
  const baseTracking = doc?.tracking ?? {};
  return {
    ...baseTracking,
    steps: Array.isArray(baseTracking.steps) ? baseTracking.steps : [],
    attachments: Array.isArray(baseTracking.attachments) ? baseTracking.attachments : [],
    comments: Array.isArray(baseTracking.comments) ? baseTracking.comments : [],
  };
};

function DocumentTrackingDetail({ document: trackingDocument, onBack }) {
  const { isDarkMode } = useTheme();

  const [tracking, setTracking] = useState(() => getNormalizedTracking(trackingDocument));

  // Helper function to get document name
  const getDocumentName = () => {
    // Priority: data.title > data.templateName > documentType
    if (trackingDocument.data?.title) {
      return trackingDocument.data.title;
    }
    if (trackingDocument.data?.templateName) {
      return trackingDocument.data.templateName;
    }
    return trackingDocument.documentType || 'Document';
  };

  useEffect(() => {
    console.log('🔍 DocumentTrackingDetail - document prop:', trackingDocument);
    console.log('🔍 DocumentTrackingDetail - document.tracking:', trackingDocument?.tracking);
    setTracking(getNormalizedTracking(trackingDocument));
  }, [trackingDocument]);

  // Helper function to download linked document
  const downloadLinkedDocument = async () => {
    if (!trackingDocument.pdfUrl && !trackingDocument.downloadUrl) {
      alert('No document available for download');
      return;
    }

    try {
      const url = trackingDocument.pdfUrl || trackingDocument.downloadUrl;
      const link = document.createElement('a');
      link.href = url;
      link.download = `${trackingDocument.documentType}_${trackingDocument.id}.pdf`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Error downloading document:', error);
      alert('Failed to download document');
    }
  };

  // Helper function to download tracking attachment
  const downloadAttachment = async (attachment) => {
    try {
      const link = document.createElement('a');
      link.href = attachment.url;
      link.download = attachment.name;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Error downloading attachment:', error);
      alert('Failed to download attachment');
    }
  };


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

  const getStepIcon = (type) => {
    switch (type) {
      case 'status_update': return '📋';
      case 'process_step': return '⚙️';
      case 'result': return '✅';
      default: return '📝';
    }
  };

  return (
    <div className={`w-full h-[95%] rounded-[15px] flex flex-col shadow-[0_0_5px_rgba(0,0,0,0.2)] overflow-hidden transition-colors duration-300 ease-in-out ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-[#f8f9fa]'}`}>
      <div className={`flex flex-col items-start p-5 border-b flex-shrink-0 transition-all duration-300 ease-in-out ${isDarkMode ? 'bg-[#1a1a1a] border-[#444444]' : 'bg-white border-[#e9ecef]'}`}>
        <button className="bg-gradient-to-br from-[#c62828] to-[#d32f2f] text-white border-none px-5 py-2.5 rounded-lg text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out mb-5 hover:from-[#8b0000] hover:to-[#a00000]" onClick={onBack}>
          &larr; Back to List
        </button>
        <h1 className='text-white text-[1.5rem] m-0 p-4 w-full rounded-lg font-semibold transition-colors duration-300 bg-[#a71f1f]'>{getDocumentName()} - Document Tracking</h1>
      </div>

      <div className={`flex-1 overflow-y-auto p-[20px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-[#f8f9fa]'}`}>
        <div className="grid grid-cols-[1fr_1fr] gap-[30px] min-h-full">
          {/* Left Panel - Document Information */}
          <div className="flex flex-col">
            <div className={`rounded-[12px] p-5 border shadow-[0_2px_10px_rgba(0,0,0,0.1)] h-fit transition-all duration-300 ease-in-out ${isDarkMode ? 'bg-[#333333] border-[#555555]' : 'bg-[#f5b8b846] border-[#f77272]'}`}>
              <h3 className={`mb-[25px] text-[1.3rem] rounded-[8px] p-[1em] pl-[1em] font-semibold border-b-[2px] transition-all duration-300 ease-in-out ${isDarkMode ? 'text-gray-50 bg-[#4a4a4a] border-b-[#666666]' : 'text-[#111] bg-[#ffae00] border-b-[#e9ecef]'}`}>{getDocumentName()}</h3>
              
              {/* Current Status */}
              <div className={`flex justify-between items-center px-[1em] p-[0.7em] rounded-[8px] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
                <h4 className={`text-[1.2rem] ${isDarkMode ? 'text-gray-50' : 'text-[#111]'}`}>Current Status</h4>
                <div className="flex flex-wrap gap-[8px]">
                  {tracking.receivingStatus && (
                    <span 
                      className="inline-block px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-medium uppercase tracking-[0.5px]"
                      style={{ backgroundColor: getStatusColor(tracking.receivingStatus) }}
                    >
                      {tracking.receivingStatus}
                    </span>
                  )}
                  {tracking.resultStatus && (
                    <span 
                      className="inline-block px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-medium uppercase tracking-[0.5px]"
                      style={{ backgroundColor: getStatusColor(tracking.resultStatus) }}
                    >
                      {tracking.resultStatus}
                    </span>
                  )}
                  {!tracking.receivingStatus && !tracking.resultStatus && (
                    <span className="inline-block px-[12px] py-[4px] rounded-[20px] text-white text-[0.8rem] font-medium uppercase tracking-[0.5px]"
                    style={{ backgroundColor: getStatusColor(tracking.receivingStatus) }}
                    >Pending Review</span>
                  )}
                </div>
              </div>

              {/* Tracking Information */}
              <div className={`p-[24px] border-b border-b-solid ${isDarkMode ? 'border-b-[#555555]' : 'border-b-[#e2e8f0]'}`}>
                <h4 className={`mb-[15px] text-[1.1rem] font-semibold transition-colors duration-300 ease-in-out ${isDarkMode ? 'text-gray-50' : 'text-[#495057]'}`}>Tracking Information</h4>
                <div className="grid grid-cols-[1fr] gap-[0.4rem]">
                  <div className={`flex justify-between items-center py-2 border text-[0.9rem] flex-col gap-1 ${isDarkMode ? 'bg-[#2a2a2a] border-[#555555]' : 'bg-white border-[rgb(169,54,54)]'}`}>
                    <span className={`text-[0.9rem] font-[500] ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>Started:</span>
                    <span className={`text-[0.9rem] font-[600] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>{formatDate(tracking.dateStarted)}</span>
                  </div>
                  <div className={`flex justify-between items-center py-2 border text-[0.9rem] flex-col gap-1 ${isDarkMode ? 'bg-[#2a2a2a] border-[#555555]' : 'bg-white border-[rgb(169,54,54)]'}`}>
                    <span className={`text-[0.9rem] font-[500] ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>Last Updated:</span>
                    <span className={`text-[0.9rem] font-[600] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>{formatDate(tracking.lastUpdated)}</span>
                  </div>
                  {tracking.dateCompleted && (
                    <div className={`flex justify-between items-center py-2 border text-[0.9rem] flex-col gap-1 ${isDarkMode ? 'bg-[#2a2a2a] border-[#555555]' : 'bg-white border-[rgb(169,54,54)]'}`}>
                      <span className={`text-[0.9rem] font-[500] ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>Completed:</span>
                      <span className={`text-[0.9rem] font-[600] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>{formatDate(tracking.dateCompleted)}</span>
                    </div>
                  )}
                  <div className={`flex justify-between items-center py-2 border text-[0.9rem] flex-col gap-1 ${isDarkMode ? 'bg-[#2a2a2a] border-[#555555]' : 'bg-white border-[rgb(169,54,54)]'}`}>
                    <span className={`text-[0.9rem] font-[500] ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>Total Steps:</span>
                    <span className={`text-[0.9rem] font-[600] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>{tracking.steps.length}</span>
                  </div>
                </div>
              </div>

              {/* Linked Document Download */}
              {(trackingDocument.pdfUrl || trackingDocument.downloadUrl) && (
                <div className="document-download-section">
                  <h4>Linked Document</h4>
                  <button 
                    className="btn-download-document"
                    onClick={downloadLinkedDocument}
                  >
                    📄 Download Document PDF
                  </button>
                </div>
              )}

              {/* Attachments Section */}
              {tracking.attachments && tracking.attachments.length > 0 && (
                <div className="attachments-section">
                  <h4>Attachments ({tracking.attachments.length})</h4>
                  <div className="attachments-list">
                    {tracking.attachments.map((attachment, index) => (
                      <div key={index} className="attachment-item">
                        <div className="attachment-info">
                          <span className="attachment-icon">📎</span>
                          <div className="attachment-details">
                            <span className="attachment-name">{attachment.name}</span>
                            <span className="attachment-size">
                              {(attachment.size / 1024).toFixed(2)} KB
                            </span>
                          </div>
                        </div>
                        <button 
                          className="btn-download-attachment"
                          onClick={() => downloadAttachment(attachment)}
                        >
                          ⬇️ Download
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Comments Section */}
              {tracking.comments && tracking.comments.length > 0 && (
                <div className={`rounded-[12px] p-[25px] shadow-[0_2px_10px_rgba(0,0,0,0.1)] ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
                  <h4 className={`mb-[15px] text-[1.1rem] font-[600] transition-colors duration-300 ease-linear ${isDarkMode ? 'text-gray-50' : 'text-[#495057]'}`}>Comments & Notes</h4>
                  <div className="flex flex-col gap-[15px]">
                    {tracking.comments.map((comment, index) => (
                      <div key={index} className={`p-[15px] border rounded-[8px] border-l-[4px] ${isDarkMode ? 'bg-[#1a1a1a] border-[#555555] border-l-[#ff6b6b]' : 'bg-[#f8f9fa] border-[rgba(0,0,0,0.2)] border-l-[#b81717]'}`}>
                        <div className="flex justify-between items-center">
                          <span className={`text-[0.8rem] ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>{formatDate(comment.timestamp)}</span>
                        </div>
                        <p className={`m-0 leading-[1.5] ${isDarkMode ? 'text-gray-50' : 'text-[#495057]'}`}>{comment.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Tracking Timeline */}
          <div className="flex flex-col">
            <div className={`rounded-[12px] p-5 border shadow-[0_2px_10px_rgba(0,0,0,0.1)] h-fit min-h-[80vh] flex flex-col transition-all duration-300 ease-in-out ${isDarkMode ? 'bg-[#333333] border-[#555555]' : 'bg-[#f5b8b846] border-[#f77272]'}`}>
              <h3 className={`mb-[25px] text-[1.3rem] rounded-[8px] p-[1em] pl-[1em] font-semibold border-b-[2px] transition-all duration-300 ease-in-out ${isDarkMode ? 'text-gray-50 bg-[#4a4a4a] border-b-[#666666]' : 'text-[#111] bg-[#ffae00] border-b-[#e9ecef]'}`}>Tracking Timeline</h3>
              <div className="timeline-container">
                {tracking.steps.length === 0 ? (
                  <div className={`text-center p-[40px_20px] italic ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>
                    <p>No steps recorded yet. Your document is pending review.</p>
                  </div>
                ) : (
                  <div className={`relative pl-[30px] before:content-[''] before:absolute before:left-[15px] before:top-0 before:bottom-0 before:w-[2px] ${isDarkMode ? 'before:bg-[#555555]' : 'before:bg-[#444444]'}`}>
                    {[...tracking.steps].reverse().map((step, index) => (
                      <div key={index} className="relative mb-4 flex items-start gap-5">
                        <div className={`absolute -left-[37px] top-0 w-[30px] h-[30px] border-[3px] rounded-full flex items-center justify-center z-[1] text-white font-semibold text-sm shadow-md ${isDarkMode ? 'bg-[#2a2a2a] border-[#ff6b6b]' : 'bg-white border-[#b71c1c]'}`}>
                          <span className="text-[1rem]">{getStepIcon(step.type)}</span>
                        </div>
                        <div className={`flex-1 p-5 mt-4 rounded-lg border border-l-[4px] max-w-[600px] w-full ${isDarkMode ? 'bg-[#2a2a2a] border-[#555555] border-l-[#ff6b6b]' : 'bg-white border-[rgba(0,0,0,0.3)] border-l-[#b71c1c]'}`}>
                          <div className={`flex justify-between items-start mb-[10px] flex-wrap gap-[10px] border-b-[1px] ${isDarkMode ? 'border-[#555555]' : 'border-[#a200204c]'}`}>
                            <h4 className={`m-0 text-[1.1rem] font-semibold pb-[1px] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>{step.title}</h4>
                            <span className={`text-[0.8rem] font-[500] whitespace-nowrap ${isDarkMode ? 'text-gray-400' : 'text-[#6c757d]'}`}>{formatDate(step.timestamp)}</span>
                          </div>
                          <p className={`m-[0] leading-[1.5] text-[0.9rem] ${isDarkMode ? 'text-gray-50' : 'text-[#495057]'}`}>{step.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DocumentTrackingDetail;
