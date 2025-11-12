import React, { useState } from 'react';
import { formatDate } from '../utils/dateUtils';
import { useTheme } from '../contexts/ThemeContext';

function TemplateList({ templates, onEditTemplate, onDeactivateTemplate, onNavigateToUpload, onUploadNewVersion, loading, displayMode = 'list', searchTerm = '' }) {
  const [previewStates, setPreviewStates] = useState({});
  const [showPreview, setShowPreview] = useState({});
  const { isDarkMode } = useTheme();
  
  // Filter templates based on search term
  const filteredTemplates = templates.filter(template => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      template.name?.toLowerCase().includes(searchLower) ||
      template.description?.toLowerCase().includes(searchLower) ||
      template.category?.toLowerCase().includes(searchLower)
    );
  });
  
  const getStatusColor = (status) => {
    switch (status) {
      case 'analyzed': return 'status-analyzed';
      case 'configured': return 'status-configured';
      case 'active': return 'status-active';
      case 'archived': return 'status-archived';
      default: return 'status-analyzed';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'analyzed': return 'Ready for Setup';
      case 'configured': return 'Configured';
      case 'active': return 'Active';
      case 'archived': return 'Archived';
      default: return 'Unknown';
    }
  };

  const handlePreviewOption = (templateId, option) => {
    if (option === 'preview') {
      setShowPreview(prev => ({ ...prev, [templateId]: !prev[templateId] }));
    } else if (option === 'download') {
      downloadTemplatePDF(templateId);
    }
  };


  const testAPIConnection = async () => {
    try {
      const templateAPI = (await import('../services/templateAPI')).default;
      const result = await templateAPI.testConnection();
      alert('API connection test successful: ' + result.message);
    } catch (error) {
      console.error('API connection test failed:', error);
      alert('API connection test failed: ' + error.message);
    }
  };

  const testPDFInfo = async (templateId) => {
    try {
      const templateAPI = (await import('../services/templateAPI')).default;
      const result = await templateAPI.getPDFInfo(templateId);
      alert(`PDF Info: Size ${result.pdfSize} bytes, Type: ${result.bufferType}, Length: ${result.bufferLength}`);
    } catch (error) {
      console.error('PDF info test failed:', error);
      alert('PDF info test failed: ' + error.message);
    }
  };

  const downloadTemplatePDF = async (templateId) => {
    try {
      const template = templates.find(t => t.id === templateId);
      if (!template) return;

      // Import template API
      const templateAPI = (await import('../services/templateAPI')).default;
      
      console.log('📄 Downloading PDF for template:', templateId);
      
      const pdfBlob = await templateAPI.downloadPDF(templateId);
      
      // Sanitize filename for download
      const sanitizedFilename = (template.name || 'template')
        .replace(/[^a-zA-Z0-9\s\-_]/g, '') // Remove special characters
        .replace(/\s+/g, '_') // Replace spaces with underscores
        .substring(0, 50); // Limit length
      
      // Create download link
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizedFilename}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      console.log('✅ PDF downloaded successfully');
      
    } catch (error) {
      console.error('Error downloading template PDF:', error);
      alert('Failed to download PDF file: ' + error.message);
    }
  };

  const togglePreview = (templateId) => {
    setShowPreview(prev => ({ ...prev, [templateId]: !prev[templateId] }));
  };

  if (loading) {
    return (
      <div className={`rounded-xl shadow-lg overflow-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className={`flex flex-col items-center justify-center p-16 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>
          <div className={`w-10 h-10 border-4 rounded-full animate-spin mb-4 ${isDarkMode ? 'border-[#3a3a3a] border-t-[#e74c3c]' : 'border-[#e9ecef] border-t-[#007bff]'}`}></div>
          <span>Loading templates...</span>
        </div>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className={`rounded-xl shadow-lg overflow-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className={`p-5 border-b ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a]' : 'bg-[#f8f9fa] border-[#dee2e6]'}`}>
          <h2 className={`m-0 text-2xl ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#495057]'}`}>Document Templates</h2>
        </div>
        <div className="flex flex-col items-center justify-center p-16 text-center">
          <div className="text-6xl mb-4">📄</div>
          <h3 className={`text-xl font-semibold mb-3 ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#495057]'}`}>No Templates Yet</h3>
          <p className={`mb-8 max-w-lg ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>
            Get started by uploading your first DOCX template. The system will extract placeholders 
            and save the DOCX for final PDF generation.
          </p>
          <button 
            className={`px-6 py-3 rounded-lg font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 ${isDarkMode ? 'bg-[#3a2020] text-[#e74c3c] border-2 border-[#e74c3c] hover:bg-[#4a2525]' : 'bg-[rgba(255,255,255,0.2)] text-white border-2 border-[rgba(255,255,255,0.3)] hover:bg-[rgba(255,255,255,0.3)]'}`}
            onClick={onNavigateToUpload}
          >
            <span className="text-xl">📤</span>
            Upload Your First Template
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-xl shadow-lg overflow-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
      <div className={`p-5 border-b ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a]' : 'bg-[#f8f9fa] border-[#dee2e6]'}`}>
        <h2 className={`m-0 text-2xl ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#495057]'}`}>
          Document Templates ({filteredTemplates.length}{searchTerm ? ` of ${templates.length}` : ''})
        </h2>
      </div>
      
      {filteredTemplates.length === 0 ? (
        <div className={`flex flex-col items-center justify-center p-16 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>
          <p>No templates found matching "{searchTerm}"</p>
        </div>
      ) : (
        <div className={displayMode === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-5 p-5' : 'flex flex-col gap-4 p-5'}>
          {filteredTemplates.map(template => (
          <div key={template.id} className={`border rounded-xl p-6 transition-all duration-300 flex flex-col min-h-[280px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] hover:border-[#e74c3c]' : 'bg-white border-[#e9ecef] hover:border-[#c62828]'} hover:-translate-y-1 hover:shadow-2xl`}>
            <div className="flex justify-between items-start mb-3">
              <h3 className={`text-xl font-semibold m-0 ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#495057]'}`}>{template.name}</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${
                template.status === 'analyzed' ? (isDarkMode ? 'bg-[#1e40af] text-[#60a5fa]' : 'bg-[#e3f2fd] text-[#1976d2]') :
                template.status === 'configured' ? (isDarkMode ? 'bg-[#854d0e] text-[#fbbf24]' : 'bg-[#fff3e0] text-[#f57c00]') :
                template.status === 'active' ? (isDarkMode ? 'bg-[#065f46] text-[#34d399]' : 'bg-[#e8f5e9] text-[#388e3c]') :
                (isDarkMode ? 'bg-[#3a3a3a] text-[#999]' : 'bg-[#f5f5f5] text-[#757575]')
              }`}>
                {getStatusText(template.status)}
              </span>
            </div>
            
            {template.description && (
              <p className={`text-sm mb-4 ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#6c757d]'}`}>{template.description}</p>
            )}
            
            <div className={`space-y-2 mb-4 text-sm ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#495057]'}`}>
              <div>
                <strong>Created:</strong> {formatDate(template.createdAt)}
              </div>
              <div>
                <strong>Created by:</strong> {template.creatorInfo?.name || 'Unknown User'}
              </div>
              <div>
                <strong>Current Version:</strong> {template.version || 1}
                {template.latestVersion && template.latestVersion > 1 && (
                  <span style={{ marginLeft: '8px', fontSize: '12px', color: '#6c757d' }}>
                    (Latest: v{template.latestVersion})
                  </span>
                )}
              </div>
            </div>
            
            <div className={`space-y-2 mb-4 text-sm ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#495057]'}`}>
              <div>
                <strong>File:</strong> {template.originalFileName}
              </div>
              <div>
                <strong>Size:</strong> {(template.fileSize / 1024 / 1024).toFixed(2)} MB
              </div>
            </div>
            
            {template.placeholders && (
              <div className={`space-y-2 mb-4 text-sm ${isDarkMode ? 'text-[#b0b0b0]' : 'text-[#495057]'}`}>
                <div>
                  <strong>Input Fields:</strong> {
                    typeof template.placeholders === 'object' 
                      ? Object.values(template.placeholders).filter(p => p.type === 'input').length 
                      : (template.placeholders.input?.length || 0)
                  }
                </div>
                <div>
                  <strong>Signatories:</strong> {
                    typeof template.placeholders === 'object' 
                      ? Object.values(template.placeholders).filter(p => p.type === 'signatory').length 
                      : (template.placeholders.signatory?.length || 0)
                  }
                </div>
                <div>
                  <strong>Auto-fill:</strong> {
                    typeof template.placeholders === 'object' 
                      ? Object.values(template.placeholders).filter(p => ['autofill', 'address', 'derived'].includes(p.type)).length 
                      : (template.placeholders.autofill?.length || 0)
                  }
                </div>
              </div>
            )}
            
            <div className="flex gap-2 mt-auto pt-4">
              <button 
                className={`flex-1 px-4 py-2 rounded-lg font-medium bg-[#ff1f1f] text-white hover:bg-[#c71919] cursor-pointer flex items-center justify-center gap-2 transition-all duration-200 ${isDarkMode ? '!bg-[#3a2020] !text-[#e74c3c] border border-[#e74c3c] hover:bg-[#4a2525]' : ''}`}
                onClick={() => onEditTemplate(template)}
                title="Edit template configuration"
              >
                <span>⚙️</span>
                {template.status === 'analyzed' ? 'Configure' : 'Edit'}
              </button>
              
              {/* Preview Options Dropdown */}
              {template.docxUrl && (
                <div className="flex-1">
                  <select 
                    className={`w-full px-4 py-2 rounded-lg bg-[#5c5c5c] text-white outline-none border border-transparent hover:border-[rgba(0,0,0,0.3)] font-medium cursor-pointer transition-all duration-200 ${isDarkMode ? '!bg-[#2a2a2a] text-[#e0e0e0] border border-[#3a3a3a] hover:border-[#e74c3c]' : ''}`}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === 'download-pdf') {
                        downloadTemplatePDF(template.id);
                      } else if (value === 'test-pdf-info') {
                        testPDFInfo(template.id);
                      } else if (value === 'deactivate') {
                        onDeactivateTemplate(template.id);
                      }
                      e.target.value = ''; // Reset dropdown
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#666' } : {}}>Template Options</option>
                    <option value="download-pdf" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>📄 Download PDF</option>
                    <option value="test-pdf-info" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>🧪 Test PDF Info</option>
                    {(template.status === 'active' || template.isActive) && (
                      <option value="deactivate" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>⏸️ Deactivate</option>
                    )}
                  </select>
                </div>
              )}
              
              <button 
                className={`flex-1 px-4 py-2 rounded-lg font-medium cursor-pointer flex items-center justify-center gap-2 transition-all duration-200 ${isDarkMode ? 'bg-[#1e4620] text-[#34d399] border border-[#34d399] hover:bg-[#234d26]' : 'bg-[#28a745] text-white hover:bg-[#218838]'}`}
                onClick={() => onUploadNewVersion(template.id)}
                title="Upload new version"
              >
                <span>📑</span>
                Upload New Version
              </button>
            </div>

            {/* Inline HTML Preview */}
            {showPreview[template.id] && (template.aiGeneratedHTML || template.htmlUrl) && (
              <div className={`mt-4 rounded overflow-hidden border ${isDarkMode ? 'border-[#3a3a3a]' : 'border-[#ddd]'}`}>
                <div className={`px-3 py-2 text-xs flex justify-between items-center border-b ${isDarkMode ? 'bg-[#1e1e1e] border-[#3a3a3a] text-[#b0b0b0]' : 'bg-[#f8f9fa] border-[#ddd] text-[#6c757d]'}`}>
                  <span>📄 HTML Preview</span>
                  <button 
                    onClick={() => togglePreview(template.id)}
                    className={`bg-transparent border-0 cursor-pointer text-sm ${isDarkMode ? 'text-[#b0b0b0] hover:text-[#e0e0e0]' : 'text-[#6c757d] hover:text-[#495057]'}`}
                    title="Close preview"
                  >
                    ✕
                  </button>
                </div>
                <iframe
                  srcDoc={template.aiGeneratedHTML || ''}
                  className="w-full h-[300px] border-0"
                  title={`${template.name} HTML Preview`}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      )}
    </div>
  );
}

export default TemplateList;
