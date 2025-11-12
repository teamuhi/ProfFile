import React from 'react';
import '../styles/AttachmentManager.css';
import { useTheme } from '../contexts/ThemeContext';

const AttachmentManager = ({
  selectedFiles = [],
  existingAttachments = [],
  onFileSelect,
  onRemoveFile,
  onRemoveExistingAttachment,
  isEditMode = false
}) => {
  const { isDarkMode } = useTheme();
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    onFileSelect(files);
  };

  const getTotalFileCount = () => {
    return (existingAttachments?.length || 0) + (selectedFiles?.length || 0);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const isImageFile = (filename) => {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    return imageExtensions.includes(extension);
  };

  const getFileIcon = (filename) => {
    const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    
    if (isImageFile(filename)) {
      return 'image-outline';
    } else if (extension === '.pdf') {
      return 'document-text-outline';
    } else if (['.doc', '.docx'].includes(extension)) {
      return 'document-outline';
    } else if (['.txt'].includes(extension)) {
      return 'document-text-outline';
    } else {
      return 'attach-outline';
    }
  };

  return (
    <div className={`flex flex-col h-full overflow-auto bg-[#f8f9fa] rounded-[12px] gap-[1em] p-[3em] ${isDarkMode ? "!bg-[#303030]" : ""}`}>
      <div className={`flex justify-between px-[1em] py-[1em] items-center mb-[8px] rounded-[5px] bg-[#ffa600]`}>
        <h3 className={`m-[0] text-[#1f2937] text-[18px] font-[600]`}>Attachments</h3>
        <span className={`bg-[#e5e7eb] text-[#6b7280] py-[4px] px-[12px] rounded-[20px] text-[12px] font-[500]`}>
          {getTotalFileCount()}/4 files
        </span>
      </div>

      {/* File Upload Area */}
      <div className={`border-2 border-dashed border-[rgba(0,0,0,0.2)] rounded-[10px] py-[40px] px-[20px] text-center transition-all duration-150 ease-in-out cursor-pointer bg-[rgba(0,0,0,0.02)] hover:bg-[rgba(0,0,0,0.05)] ${isDarkMode ? "!border-[rgba(255,255,255,0.2)] !bg-[rgba(255,255,255,0.03)] hover:!bg-[rgba(255,255,255,0.05)]" : ""}`}>
        <label htmlFor="file-upload" className={`inline-flex items-center gap-[8px] py-[12px] px-[16px] border-2 border-dashed border-[#4b000f] rounded-[8px] bg-[rgba(0,0,0,0.01)] cursor-pointer transition-all duration-100 ease-in-out text-[14px] text-[#710117] flex-col hover:bg-[rgba(0,0,0,0.02)] ${isDarkMode ? "!border-[rgba(255,255,255,0.2)] !bg-[rgba(255,255,255,0.03)]" : ""}`}>
          <div className={`text-[3rem] text-[#6c757d] mb-[16px] block text-center w-full bg-transparent h-[48px] rounded-[12px]`}>
            <ion-icon name="cloud-upload-outline"></ion-icon>
          </div>
          <div className={`flex flex-col gap-[4px] text-[1.1rem] text-[#495057] mb-[8px]`}>
            <span className={`text-[1rem] text-[#374151] font-[600] ${isDarkMode ? "!text-[#eeeeee] !font-[400]" : ""}`}>Upload Files</span>
            <span className={`text-[0.9rem] text-[#424447] font-[400] ${isDarkMode ? "!text-[#aaaaaa] !font-[400]" : ""}`}>
              {getTotalFileCount() >= 4 ? 'Maximum files reached' : 'Click to select files or drag and drop'}
            </span>
          </div>
        </label>
        <input
          type="file"
          id="file-upload"
          multiple
          accept="image/*,.pdf,.doc,.docx,.txt"
          onChange={handleFileSelect}
          disabled={getTotalFileCount() >= 4}
          style={{ display: 'none' }}
        />
      </div>

      {/* Existing Attachments (Edit Mode) */}
      {isEditMode && existingAttachments && existingAttachments.length > 0 && (
        <div className="existing-attachments">
          <h4 className={`m-[0] text-[#374151] text-[14px] font-[600] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>Current Attachments</h4>
          <div className={`flex flex-col max-h-[200px] overflow-y-auto`}>
            {existingAttachments.map((attachment, index) => (
              <div key={`existing-${index}`} className={`flex justify-between items-center rounded-[10px] px-[1em] py-[0.5em] mb-[0.2em] border border-[rgb(176,27,27)] border-l-[4px] border-l-[#ba1e1e] ${isDarkMode ? "!bg-[rgba(255,255,255,0.12)] !border-[#eeeeee] !border-l-[#ba1e1e]" : ""}`}>
                <div className={`bg-[#dbeafe] text-[#2563eb] w-[32px] h-[32px] rounded-[6px] flex items-center justify-center text-[16px] flex-shrink-0`}>
                  <ion-icon name={getFileIcon(attachment.name)}></ion-icon>
                </div>
                <div className={`flex-1 min-w-[0]`}>
                  <div className={`text-[13px] text-[#495057] m-0 mb-[4px] font-[500] break-words text-center ${isDarkMode ? "!text-[#eeeeee]" : ""}`} title={attachment.name}>
                    {attachment.name}
                  </div>
                  <div className={`flex items-center justify-center gap-[8px] text-[12px] text-[#6b7280]`}>
                    <span className={`font-[500] text-[#6c757d] text-[11px] ${isDarkMode ? "!text-[rgba(255,255,255,0.5)]" : ""}`}>
                      {formatFileSize(attachment.size || 0)}
                    </span>
                    {isImageFile(attachment.name) && (
                      <span className="attachment-type">Image</span>
                    )}
                  </div>
                </div>
                <div className={`flex shrink-0 gap-[4px]`}>
                  <a 
                    href={attachment.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className={`flex items-center justify-center rounded-[5px] px-[1em] h-[30px] text-[#710117] gap-[8px] bg-[rgba(113,1,23,0.1)] border border-[rgba(113,1,23,0.3)] cursor-pointer no-underline transition-all duration-100 ease-in-out hover:bg-[rgba(113,1,23,0.2)] ${isDarkMode ? "!bg-[rgba(255,255,255,0.2)] !border-[#bbbbbb] !text-[#ffffff] hover:!bg-[#353535]" : ""}`}
                    title="View file"
                  >
                  <span className='text-[0.8rem]'>View</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveExistingAttachment(index)}
                    className={`flex items-center justify-center rounded-[5px] px-[1em] h-[30px] text-[#710117] gap-[8px] bg-[rgba(113,1,23,0.1)] border border-[rgba(113,1,23,0.3)] cursor-pointer no-underline transition-all duration-100 ease-in-out hover:bg-[rgba(113,1,23,0.2)] ${isDarkMode ? "!bg-[rgba(255,255,255,0.2)] !border-[#bbbbbb] !text-[#ffffff] hover:!bg-[#353535]" : ""}`}
                    title="Remove attachment"
                  >
                    <ion-icon name="trash-outline"></ion-icon>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Files */}
      {selectedFiles && selectedFiles.length > 0 && (
        <div className={`flex flex-col gap-[12px]`}>
          <h4 className={`m-[0] text-[#374151] text-[14px] font-[600] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>New Files to Upload</h4>
          <div className={`flex flex-col max-h-[200px] overflow-y-auto`}>
            {selectedFiles.map((file, index) => (
              <div key={`new-${index}`} className={`flex justify-between items-center rounded-[10px] px-[1em] py-[0.5em] mb-[0.2em] border border-[rgb(176,27,27)] border-l-[4px] border-l-[#ba1e1e] ${isDarkMode ? "!bg-[rgba(255,255,255,0.12)] !border-[#eeeeee] !border-l-[#ba1e1e]" : ""}`}>
                <div className={`bg-[#dbeafe] text-[#2563eb] w-[32px] h-[32px] rounded-[6px] flex items-center justify-center text-[16px] flex-shrink-0`}>
                  <ion-icon name={getFileIcon(file.name)}></ion-icon>
                </div>
                <div className={`flex-1 min-w-[0]`}>
                  <div className={`text-[13px] text-[#495057] m-0 mb-[4px] font-[500] break-words text-center ${isDarkMode ? "!text-[#eeeeee]" : ""}`} title={file.name}>
                    {file.name}
                  </div>
                  <div className={`flex items-center justify-center gap-[8px] text-[12px] text-[#6b7280]`}>
                    <span className={`font-[500] text-[#6c757d] text-[11px] ${isDarkMode ? "!text-[rgba(255,255,255,0.5)]" : ""}`}>
                      {formatFileSize(file.size || 0)}
                    </span>
                    {isImageFile(file.name) && (
                      <span className="attachment-type">Image</span>
                    )}
                  </div>
                </div>
                <div className={`flex items-end justify-center gap-[0.5em] flex-shrink-0`}>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(index)}
                    className={`flex items-center justify-center rounded-[5px] px-[1em] h-[30px] text-[#710117] gap-[8px] bg-[rgba(113,1,23,0.1)] border border-[rgba(113,1,23,0.3)] cursor-pointer no-underline transition-all duration-100 ease-in-out hover:bg-[rgba(113,1,23,0.2)] ${isDarkMode ? "!bg-[rgba(255,255,255,0.2)] !border-[#bbbbbb] !text-[#ffffff] hover:!bg-[#353535]" : ""}`}
                    title="Remove file"
                  >
                    <ion-icon name="trash-outline"></ion-icon>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {getTotalFileCount() === 0 && (
        <div className={`flex flex-col items-center gap-[12px] py-[32px] px-[16px] text-center bg-white border border-[#e5e7eb] rounded-[8px] ${isDarkMode ? "!bg-[rgba(255,255,255,0.15)] !border-[rgba(255,255,255,0.3)]" : ""}`}>
          <div className={`bg-[#f3f4f6] text-[#9ca3af] w-[48px] h-[48px] rounded-[12px] flex items-center justify-center text-[4rem]`}>
            <ion-icon name="attach-outline"></ion-icon>
          </div>
          <p className={`m-0 text-[16px] font-[500] text-[#374151] ${isDarkMode ? "!text-[#eeeeee] !font-[400]" : ""}`}>No attachments yet</p>
          <span className={`m-0 text-[14px] font-[400] text-[#a3a3a3]`}>Add images, PDFs, or documents to your announcement</span>
        </div>
      )}

      {/* File Type Guidelines */}
      <div className={`bg-white border border-[#666] rounded-[8px] p-[16px] ${isDarkMode ? "!bg-[rgba(255,255,255,0.15)] !border-[rgba(255,255,255,0.3)]" : ""}`}>
        <h4 className={`m-0 mb-[12px] text-[#374151] text-[14px] font-[600] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>Supported File Types</h4>
        <div className={`grid grid-cols-2 gap-[12px] mb-[12px]`}>
          <div className={`flex flex-col items-center gap-[4px] p-[12px] bg-[#f8f9fa] rounded-[6px] text-center ${isDarkMode ? "!bg-[rgba(255,255,255,0.4)]" : ""}`}>
            <ion-icon name="image-outline" className={`md hydrated`}></ion-icon>
            <span className={`text-[12px] text-[#374151] font-[500]`}>Images</span>
            <small className={`text-[12px] text-[#6b7280] font-[300] ${isDarkMode ? "!text-[#151515] !font-[400]" : ""}`}>JPG, PNG, GIF, WebP</small>
          </div>
          <div className={`flex flex-col items-center gap-[4px] p-[12px] bg-[#f8f9fa] rounded-[6px] text-center ${isDarkMode ? "!bg-[rgba(255,255,255,0.4)]" : ""}`}>
            <ion-icon name="document-text-outline" className={`md hydrated`}></ion-icon>
            <span className={`text-[12px] text-[#374151] font-[500]`}>Documents</span>
            <small className={`text-[12px] text-[#6b7280] font-[300] ${isDarkMode ? "!text-[#151515] !font-[400]" : ""}`}>PDF, DOC, DOCX, TXT</small>
          </div>
        </div>
        <div className={`flex flex-col gap-[4px] pt-[12px] border-t border-[#e5e7eb] ${isDarkMode ? "!border-[rgba(255,255,255,0.3)]" : ""}`}>
          <span className={`text-[12px] text-[#6b7280] font-[300] text-center ${isDarkMode ? "!text-[#eeeeee] !font-[300]" : ""}`}>Maximum file size: 10MB per file</span>
          <span className={`text-[12px] text-[#6b7280] font-[300] text-center ${isDarkMode ? "!text-[#eeeeee] !font-[300]" : ""}`}>Maximum files: 4 attachments</span>
        </div>
      </div>
    </div>
  );
};

export default AttachmentManager;
