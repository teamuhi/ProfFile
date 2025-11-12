import React, { useState, useRef, useEffect } from 'react';
import templateAPI from '../services/templateAPI';
import apiService from '../services/apiService';
import { useTheme } from '../contexts/ThemeContext';

function TemplateUploadWizard({ onTemplateUploaded, onCancel, autofillKeys }) {
  const [currentStep, setCurrentStep] = useState(1);
  const { isDarkMode } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [uploadData, setUploadData] = useState({
    file: null,
    name: '',
    description: '',
    category: ''
  });
  const [analysisResults, setAnalysisResults] = useState(null);
  const [categories, setCategories] = useState([]);
  const fileInputRef = useRef(null);

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await apiService.getCategories();
        if (response.success) {
          setCategories(response.data || []);
        }
      } catch (error) {
        console.error('Error fetching categories:', error);
      }
    };
    fetchCategories();
  }, []);

  const steps = [
    { number: 1, title: 'Upload DOCX', description: 'Select and upload your DOCX template' },
    { number: 2, title: 'Analysis', description: 'Review detected placeholders' },
    { number: 3, title: 'Complete', description: 'Template ready for configuration' }
  ];

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (file.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        setError('Please select a DOCX file.');
        return;
      }
      
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        setError('File size must be less than 10MB.');
        return;
      }

      setUploadData(prev => ({
        ...prev,
        file,
        name: prev.name || file.name.replace('.docx', '')
      }));
      setError('');
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      const fakeEvent = { target: { files: [file] } };
      handleFileSelect(fakeEvent);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
  };

  const handleInputChange = (field, value) => {
    setUploadData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleUpload = async () => {
    if (!uploadData.file) {
      setError('Please select a DOCX file.');
      return;
    }

    if (!uploadData.name.trim()) {
      setError('Please enter a template name.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setCurrentStep(2);

      console.log('📤 Starting template upload...');
      
      const response = await templateAPI.uploadTemplate(uploadData.file, {
        name: uploadData.name.trim(),
        description: uploadData.description.trim(),
        category: uploadData.category || null
      });

      console.log('✅ Upload successful:', response);
      
      setAnalysisResults(response.data);
      setCurrentStep(3);
      
      // Don't auto-redirect - let user review results and manually proceed
      
    } catch (error) {
      console.error('❌ Upload failed:', error);
      setError('Upload failed: ' + error.message);
      setCurrentStep(1);
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="upload-step">
            <div className="mb-[20px]">
              <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`}>Template Name *</label>
              <input
                type="text"
                className={`w-full p-[12px] border-[2px] bg-[#ffffff] border-[rgba(0,0,0,0.2)] rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:border-[#900707] focus:border-[#900707] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : "" }`}
                value={uploadData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="Enter template name"
                maxLength={100}
              />
            </div>

            <div className="mb-[20px]">
              <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`}>Description (Optional)</label>
              <textarea
                className={`w-full p-[12px] border-[2px] bg-white border-[rgba(0,0,0,0.2)] rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:border-[#900707] focus:border-[#900707] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : "" }`}
                value={uploadData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Describe what this template is for..."
                rows={3}
              />
            </div>

            <div className="mb-[20px]">
              <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`}>Category (Optional)</label>
              <select
                className={`w-full p-[12px] border-[2px] bg-white border-[rgba(0,0,0,0.2)] rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:!border-[#900707] focus:border-[#900707] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : "" }`}
                value={uploadData.category}
                onChange={(e) => handleInputChange('category', e.target.value)}
              >
                <option className={`text-[#1a1a1a] ${isDarkMode ? "!text-white" : ""}`} value="">Select a category</option>
                {categories.map(cat => (
                  <option className={`text-[#1a1a1a] ${isDarkMode ? "!text-white" : ""}`} key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              {categories.length === 0 && (
                <small style={{color: '#666', display: 'block', marginTop: '5px'}}>
                  No categories available. Create categories in Document Settings.
                </small>
              )}
            </div>

            <div className="mb-[20px]">
              <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`} >DOCX File *</label>
              <div 
                className={`w-full p-[12px] border-[2px] border-[rgba(0,0,0,0.2)] border-dashed rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:border-[#900707] focus:border-[#900707] flex flex-col items-center justify-center cursor-pointer ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : "" } ${uploadData.file ? 'has-file' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                {uploadData.file ? (
                  <div>
                    <div className={`text-[3rem] text-[#6c757d] mb-[16px] block text-center w-full bg-transparent h-[48px] rounded-[12px]`}>📄</div>
                    <div className={`text-[1.1rem] text-center text-[#495057] mb-[8px] ${isDarkMode ? "text-[#dddddd]" : ""}`}>{uploadData.file.name}</div>
                    <div className={`text-[#6c757d] text-center text-[0.9rem] ${isDarkMode ? "text-[#dddddd]" : ""}`}>
                      {(uploadData.file.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>  
                ) : (
                  <div>
                    <div className={`text-[3rem] text-[#6c757d] mb-[16px] block text-center w-full bg-transparent h-[48px] rounded-[12px]`}>📤</div>
                    <div className={`text-[1.1rem] text-[#495057] mb-[8px] ${isDarkMode ? "text-[#dddddd]" : ""}`}>Click to select DOCX file</div>
                    <div className={`text-[#6c757d] text-center text-[0.9rem] ${isDarkMode ? "text-[#dddddd]" : ""}`}>or drag and drop here</div>
                    <div className={`text-[#6c757d] text-center text-[0.9rem] ${isDarkMode ? "text-[#dddddd]" : ""}`}>Maximum file size: 10MB</div>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx"
                onChange={handleFileSelect}
                className="[display:none]"
              />
            </div>

            {error && (
              <div className="bg-[#d32f2f] text-white p-[15px] rounded-[8px] mb-[20px] border border-[#b71c1c] transition-all duration-200 ease hover:bg-[#b71c1c]">
                ⚠️ {error}
              </div>
            )}
          </div>
        );

      case 2:
        return (
          <div className="analysis-step">
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <h3>Analyzing Template...</h3>
              <p>Please wait while we analyze your DOCX template and detect form fields.</p>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="complete-step">
            <div className="success-state">
              <div className="success-icon">✅</div>
              <h3>Template Analysis Complete!</h3>
              <p>Your template has been successfully uploaded and analyzed.</p>
            </div>

            {analysisResults && (
              <div className="analysis-results">
                <h4 className="analysis-title">Detected Fields</h4>
                
                {analysisResults.analysis.placeholders && analysisResults.analysis.placeholders.input && analysisResults.analysis.placeholders.input.length > 0 && (
                  <div className="placeholder-section">
                    <h4>Input Fields ({analysisResults.analysis.placeholders.input.length})</h4>
                    <div className="placeholder-list">
                      {analysisResults.analysis.placeholders.input.map((placeholder, index) => (
                        <div key={index} className="placeholder-item" style={{ marginBottom: '8px', padding: '8px', backgroundColor: '#fff', border: '1px solid #ddd', borderRadius: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="placeholder-tag input" style={{ margin: 0 }}>
                              {placeholder.name}
                            </span>
                            {placeholder.dataType && (
                              <span style={{ fontSize: '12px', color: '#666', backgroundColor: '#f0f0f0', padding: '2px 6px', borderRadius: '3px' }}>
                                {placeholder.dataType}
                              </span>
                            )}
                            {placeholder.required && (
                              <span style={{ fontSize: '12px', color: '#d32f2f', fontWeight: 'bold' }}>
                                Required
                              </span>
                            )}
                          </div>
                          {placeholder.context && (
                            <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                              {placeholder.context}
                            </div>
                          )}
                          {placeholder.suggestions && placeholder.suggestions.length > 0 && (
                            <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
                              Options: {placeholder.suggestions.join(', ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysisResults.analysis.placeholders && analysisResults.analysis.placeholders.signatory && analysisResults.analysis.placeholders.signatory.length > 0 && (
                  <div className="placeholder-section">
                    <h4>Signatories ({analysisResults.analysis.placeholders.signatory.length})</h4>
                    <div className="placeholder-list">
                      {analysisResults.analysis.placeholders.signatory.map((placeholder, index) => (
                        <div key={index} className="placeholder-item" style={{ marginBottom: '8px', padding: '8px', backgroundColor: '#fff', border: '1px solid #ddd', borderRadius: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="placeholder-tag signatory" style={{ margin: 0 }}>
                              {placeholder.name}
                            </span>
                            {placeholder.level && (
                              <span style={{ fontSize: '12px', color: '#666', backgroundColor: '#f0f0f0', padding: '2px 6px', borderRadius: '3px' }}>
                                {placeholder.level}
                              </span>
                            )}
                          </div>
                          {placeholder.context && (
                            <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                              {placeholder.context}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysisResults.analysis.placeholders && analysisResults.analysis.placeholders.autofill && analysisResults.analysis.placeholders.autofill.length > 0 && (
                  <div className="placeholder-section">
                    <h4>Auto-fill Fields ({analysisResults.analysis.placeholders.autofill.length})</h4>
                    <div className="placeholder-list">
                      {analysisResults.analysis.placeholders.autofill.map((placeholder, index) => (
                        <div key={index} className="placeholder-item" style={{ marginBottom: '8px', padding: '8px', backgroundColor: '#fff', border: '1px solid #ddd', borderRadius: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="placeholder-tag autofill" style={{ margin: 0 }}>
                              {placeholder.name}
                            </span>
                            {placeholder.source && (
                              <span style={{ fontSize: '12px', color: '#666', backgroundColor: '#f0f0f0', padding: '2px 6px', borderRadius: '3px' }}>
                                {placeholder.source}
                              </span>
                            )}
                          </div>
                          {placeholder.context && (
                            <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                              {placeholder.context}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {analysisResults.analysis && analysisResults.analysis.placeholders && 
                 (!analysisResults.analysis.placeholders.input || analysisResults.analysis.placeholders.input.length === 0) &&
                 (!analysisResults.analysis.placeholders.signatory || analysisResults.analysis.placeholders.signatory.length === 0) &&
                 (!analysisResults.analysis.placeholders.autofill || analysisResults.analysis.placeholders.autofill.length === 0) && (
                  <div className="no-placeholders">
                    <p>No placeholders were detected in this DOCX template.</p>
                    <p>Make sure your DOCX template contains placeholders in the format:</p>
                    <ul>
                      <li><code>{'{{input.fieldName}}'}</code> for user input fields</li>
                      <li><code>{'{{sign.signatoryName}}'}</code> for admin signatories</li>
                      <li><code>{'{{af.autofillKey}}'}</code> for auto-filled data</li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="next-steps">
              <p>Template validated successfully! You can now provide values for the placeholders and generate a PDF.</p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={`rounded-[12px] shadow-[0_0_5px_rgba(0,0,0,0.2)] overflow-hidden mt-[2em] bg-[#ffffff] ${isDarkMode ? "!bg-[#333333]" : ""}`}>
      <div className={`bg-[#901d1d] p-[20px] border-b border-b-[#252525]`}>
        <h2 className={`m-[0] text-white !text-[1.5rem]`}>Upload DOCX Template</h2>
      </div>

      <div className={`flex justify-center m-[20px_0]`}>
        {steps.map(step => (
          <div 
            key={step.number}
            className={`flex items-center gap-[15px] py-[10px] px-[20px] rounded-[25px] text-[#6c757d] font-medium transition-all duration-300 ease-in-out mr-[10px] ${currentStep === step.number ? '!bg-[#e8a32c]' : currentStep > step.number ? 'completed' : ''} ${isDarkMode ? "bg-[#9a9a9a]" : "bg-[#e9ecef]"}`}
          >
            <span className={`w-[24px] h-[24px] rounded-full bg-[rgba(255,255,255,0.3)] flex items-center justify-center text-[0.8rem] font-semibold`}>{step.number}</span>
            <span className={`text-[#333333]`}>{step.title}</span>
          </div>
        ))}
      </div>

      <div className="p-[30px]">
        {renderStepContent()}
      </div>

      <div className={`bg-[#ffffff] p-[20px] border-t border-t-[rgba(0,0,0,0.1)] flex justify-between items-center ${isDarkMode ? "!bg-[#272727]" : ""}`}>
        <button 
          className={`py-[12px] px-[24px] border-none rounded-[8px] font-semibold cursor-pointer transition-all duration-300 ease-in-out inline-flex items-center gap-[8px] no-underline bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] hover:bg-[linear-gradient(135deg,#f5c6cb,#f1b0b7)]`}
          onClick={onCancel}
        >
          Cancel
        </button>
        
        {currentStep === 1 && (
          <button 
            className={`block p-[0.9em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out flex-1 shadow-[0_8px_16px_rgba(162,0,33,0.3)] min-w-[160px] max-w-[200px] hover:bg-[linear-gradient(-35deg,#5a0012,#8a001b)]`}
            onClick={handleUpload}
            disabled={!uploadData.file || !uploadData.name.trim() || loading}
            style={{ minWidth: '160px', maxWidth: '200px' }}
          >
            {loading ? 'Uploading...' : 'Upload & Analyze'}
          </button>
        )}
        
        {currentStep === 3 && (
          <button 
            className={`block p-[0.9em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out flex-1 shadow-[0_8px_16px_rgba(162,0,33,0.3)] min-w-[160px] max-w-[200px]`}
            onClick={() => onTemplateUploaded(analysisResults.template)}
            style={{ minWidth: '160px', maxWidth: '180px' }}
          >
            Configure Template
          </button>
        )}
      </div>
    </div>
  );
}

export default TemplateUploadWizard;
