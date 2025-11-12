import React, { useState, useEffect } from 'react';
import documentAPI from '../services/documentAPI';
import '../css/DocumentPreview.css';
import { useTheme } from '../contexts/ThemeContext';

const DocumentPreview = ({ documentId, onClose, documentTitle }) => {
  const { isDarkMode } = useTheme();
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (documentId) {
      loadPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const loadPreview = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log(`📄 Loading preview for document: ${documentId}`);
      
      const response = await documentAPI.getDocumentPreview(documentId);
      
      if (response.previewUrl) {
        setPreviewUrl(response.previewUrl);
        setFileName(response.fileName || 'document-preview.pdf');
        console.log(`✅ Preview loaded successfully: ${response.previewUrl}`);
      } else {
        throw new Error('No preview URL received');
      }
      
    } catch (error) {
      console.error('❌ Error loading document preview:', error);
      setError(error.message || 'Failed to load document preview');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (previewUrl) {
      const link = document.createElement('a');
      link.href = previewUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleRefresh = () => {
    loadPreview();
  };

  if (!documentId) {
    return null;
  }

  return (
  <div className={`fixed inset-0 flex justify-center items-center z-[1000] p-[20px] ${isDarkMode ? 'bg-black/80' : 'bg-[rgba(0,0,0,0.7)]'}`}>
      <div className={`rounded-[12px] shadow-[0_10px_30px_rgba(0,0,0,0.3)] w-[90%] max-w-[1200px] h-[90%] max-h-[800px] flex flex-col overflow-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className={`flex justify-between items-center px-[16px] py-[12px] border-b rounded-t-[6px] ${isDarkMode ? 'bg-[#1a1a1a] border-[#444444]' : 'bg-[#ffa600] border-[#d1d5db]'}`}>
          <div className="preview-title">
            <h3 className={`m-0 text-[1.5rem] font-[500] ${isDarkMode ? '!text-white' : '!text-[#222]'}`}>📄 Document Preview</h3>
            {documentTitle && (
              <p className={`flex flex-col gap-[4px] pl-[2.9em] mt-[4px] mb-0 text-[0.85rem] font-medium ${isDarkMode ? '!text-[#ffce85]' : '!text-[#4f4f4f]'}`}>
                {documentTitle}
              </p>
            )}
          </div>
          <div className="flex gap-[0.8em] items-center">
            {previewUrl && (
              <>
                <button 
                  className="flex items-center gap-[6px] px-[16px] py-[8px] bg-[#710117] text-white border-none rounded-[6px] cursor-pointer text-[14px] font-medium transition-all duration-200 hover:bg-[#8a001c]" 
                  onClick={handleRefresh}
                  title="Refresh Preview"
                >
                  🔄 Refresh
                </button>
                <button 
                  className="flex items-center gap-[6px] px-[16px] py-[8px] bg-[#710117] text-white border-none rounded-[6px] cursor-pointer text-[14px] font-medium transition-all duration-200 hover:bg-[#8a001c]" 
                  onClick={handleDownload}
                  title="Download PDF"
                >
                  📥 Download
                </button>
              </>
            )}
            <button 
              className={`border text-[1.4rem] cursor-pointer text-white p-0 w-[38px] h-[38px] flex items-center justify-center rounded-[8px] transition-all duration-300 ease-in-out font-light leading-[1] ${isDarkMode ? 'bg-[#333333] border-[rgba(255,255,255,0.2)] hover:bg-[#444444]' : 'bg-[#710117] border-[rgba(198,40,40,0.1)] hover:bg-[#8a001c]'}`} 
              onClick={onClose}
              title="Close Preview"
            >
              ✕
            </button>
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto p-[20px] border rounded-[6px] min-h-[100px] text-[14px] leading-[1.6] shadow-[0_1px_3px_rgba(0,0,0,0.1)] flex flex-col overflow-hidden ${isDarkMode ? 'bg-[#1a1a1a] border-[#444444] text-gray-50' : 'bg-white border-[#d1d5db] text-[#374151]'}`}>
          {loading && (
            <div className="preview-loading">
              <div className="loading-spinner"></div>
              <p>Generating document preview...</p>
              <small>This may take a few moments</small>
            </div>
          )}

          {error && (
            <div className="preview-error">
              <div className="error-icon">⚠️</div>
              <h4>Failed to Load Preview</h4>
              <p>{error}</p>
              <button className="btn-retry" onClick={handleRefresh}>
                Try Again
              </button>
            </div>
          )}

          {previewUrl && !loading && !error && (
            <object 
              data={previewUrl} 
              type="application/pdf" 
              width="100%" 
              height="100%"
              className="pdf-object"
              onLoad={() => console.log('📄 PDF object loaded successfully')}
            >
              <p className="p-[40px] text-center text-[#666] text-[1rem] leading-[1.6]">
                Unable to display PDF. 
                <a className='underline !text-[#007bff]' href={previewUrl} target="_blank" rel="noopener noreferrer">
                  Click here to open the PDF in a new tab
                </a>
                {' or '}
                <button onClick={handleDownload} className="bg-none border-none !text-[#007bff] underline cursor-pointer p-0 text-inherit font-medium">
                  download it
                </button>
              </p>
            </object>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentPreview;