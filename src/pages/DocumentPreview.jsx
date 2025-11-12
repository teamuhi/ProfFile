import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
// import { useAuth } from '../contexts/AuthContext'; // Keep for potential future use
import documentAPI from '../services/documentAPI';
import pdfGenerationService from '../services/pdfGenerationService';
import TopNavBar from '../components/TopNavBar'
import SideBar from '../components/SideBar';
import '../App.css';
import '../css/DocumentPreview.css';

// Helper function for date formatting
const formatDateRange = (startDate, endDate) => {
  if (!startDate) return '';
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : null;
  
  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };
  
  if (!end || start.getTime() === end.getTime()) {
    return formatDate(start);
  }
  
  return `${formatDate(start)} to ${formatDate(end)}`;
};

// Mock HTML generator (fallback when API fails)
const generateMockTRFHTML = (data) => {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Training Request Form</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 20px; background: white; }
            .form-container { max-width: 800px; margin: 0 auto; }
            .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 15px; }
            .header h1 { margin: 5px 0; font-size: 18px; color: #000000; }
            .header h2 { margin: 5px 0; font-size: 16px; color: #000000; }
            .section { margin-bottom: 25px; }
            .section-title { background: #f0f0f0; padding: 10px; font-weight: bold; border: 1px solid #333; }
            .form-row { display: flex; margin-bottom: 10px; }
            .form-field { flex: 1; margin-right: 20px; }
            .form-field:last-child { margin-right: 0; }
            .field-label { font-weight: bold; margin-right: 10px; }
            .field-value { border-bottom: 1px solid #333; min-height: 20px; padding: 2px; }
            .full-width { flex: 2; }
            .signature-section { display: flex; justify-content: space-between; margin-top: 40px; }
            .signature-box { text-align: center; width: 200px; }
            .signature-line { border-bottom: 1px solid #333; margin-bottom: 5px; height: 30px; }
        </style>
    </head>
    <body>
        <div class="form-container">
            <div class="header">
                <h1>BULACAN STATE UNIVERSITY</h1>
                <h2>TRAINING REQUEST FORM</h2>
            </div>
            
            <div class="section">
                <div class="section-title">TRAINING REQUEST DETAILS</div>
                
                <div class="form-row">
                    <div class="form-field full-width">
                        <span class="field-label">Name of Training Course:</span>
                        <span class="field-value">${data.trainingTitle || data.trainingCourse || ''}</span>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-field">
                        <span class="field-label">Training Provider:</span>
                        <span class="field-value">${data.trainingProvider || ''}</span>
                    </div>
                    <div class="form-field">
                        <span class="field-label">Training Location:</span>
                        <span class="field-value">${data.trainingVenue || data.venue || data.trainingLocation || ''}</span>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-field">
                        <span class="field-label">Date/s of Training/Course:</span>
                        <span class="field-value">${formatDateRange(data.startDate, data.endDate)}</span>
                    </div>
                    <div class="form-field">
                        <span class="field-label">Training Cost:</span>
                        <span class="field-value">₱${data.trainingCost || data.trainingFee || '0'}</span>
                    </div>
                </div>
                
                <div class="form-row">
                    <div class="form-field full-width">
                        <span class="field-label">Details of the Training/Course:</span>
                        <div class="field-value" style="min-height: 60px; padding: 10px;">
                            ${data.trainingDetail1 ? `<div>• ${data.trainingDetail1}</div>` : ''}
                            ${data.trainingDetail2 ? `<div>• ${data.trainingDetail2}</div>` : ''}
                            ${data.trainingDetail3 ? `<div>• ${data.trainingDetail3}</div>` : ''}
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="signature-section">
                <div style="margin-bottom: 20px;">
                    <div style="font-weight: bold;">Requested by: <span style="font-style: italic;">Dean/Director/Head/Division Chief</span></div>
                    <br/>
                    <div style="font-weight: bold;">${data.ds?.requestingParty || 'Dean/Director Name'}</div>
                    <div>${data.ds?.requestingTitle || 'Dean/Director Title'}</div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <div style="font-weight: bold;">Verified:</div>
                    <br/>
                    <div style="font-weight: bold;">${data.ds?.verifyingParty || 'OFSD Personnel Name'}</div>
                    <div>${data.ds?.verifyingTitle || 'OFSD Personnel Title'}</div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <div style="font-weight: bold;">Recommending Approval:</div>
                    <br/>
                    <div style="font-weight: bold;">${data.ds?.recommendingParty || 'Vice President Name'}</div>
                    <div>${data.ds?.recommendingTitle || 'Vice President Title'}</div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <div style="font-weight: bold;">Approved:</div>
                    <br/>
                    <div style="font-weight: bold;">${data.ds?.approvingParty || 'President/Chancellor Name'}</div>
                    <div>${data.ds?.approvingTitle || 'President/Chancellor Title'}</div>
                </div>
            </div>
            
            <div style="margin-top: 40px; display: flex; justify-content: space-between; font-size: 11px;">
                <div><strong>BulSU-OP-OFSD-02F4</strong></div>
                <div>Revision: <strong>5</strong></div>
            </div>
        </div>
    </body>
    </html>
  `;
};

function DocumentPreview() {
  const { documentId } = useParams();
  const navigate = useNavigate();
  // const { user } = useAuth(); // Keep for potential future use
  
  // State management
  const [originalDocument, setOriginalDocument] = useState(null);
  const [documentData, setDocumentData] = useState({});
  const [htmlContent, setHtmlContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  // Initialize document data
  useEffect(() => {
    const initializeDocument = async () => {
      // Only fetch if we don't already have the document
      if (originalDocument) {
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        let document = null;
        
        // Fetch document from API
        if (documentId) {
          try {
            document = await documentAPI.getDocument(documentId);
            setOriginalDocument(document);
            
            // Set initial form data
            const initialData = document.data || {};
            setDocumentData(initialData);
          } catch {
            setError('Document not found. Please return to SavedDocs page.');
            return;
          }
        } else {
          setError('No document ID provided');
          return;
        }
        
      } catch {
        setError('Failed to load document');
      } finally {
        setLoading(false);
      }
    };

    initializeDocument();
  }, [documentId, originalDocument]);

  // Generate HTML preview from document data
  const generateHTMLPreview = useCallback(async (data) => {
    try {
      // Use backend API to generate HTML
      const documentType = originalDocument?.documentType || 'TRF';
      
      const html = await pdfGenerationService.generateHTML(documentType, data);
      setHtmlContent(html);
    } catch {
      // Fallback to mock HTML if API fails
      const html = generateMockTRFHTML(data);
      setHtmlContent(html);
    }
  }, [originalDocument]);

  // Generate initial HTML when document data is available
  useEffect(() => {
    if (originalDocument && Object.keys(documentData).length > 0) {
      generateHTMLPreview(documentData);
    }
  }, [originalDocument, documentData, generateHTMLPreview]);

  // Handle field changes and update document data
  const handleFieldChange = (field, value) => {
    const newData = { ...documentData, [field]: value };
    setDocumentData(newData);
    // HTML preview will update automatically via useEffect
  };

  // Handle save changes
  const handleSaveChanges = async () => {
    try {
      // Update document in Firestore
      await documentAPI.updateDocument(originalDocument.id, documentData);
      alert('Document updated successfully!');
    } catch {
      alert('Failed to save changes. Please try again.');
    }
  };

  // Handle PDF download
  const handleDownloadPDF = async () => {
    try {
      setIsGeneratingPDF(true);
      await pdfGenerationService.downloadPDF(
        originalDocument.documentType,
        documentData,
        originalDocument.name
      );
    } catch {
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  if (loading) {
    return (
      <div className="document-preview-loading">
        <p>Loading document preview...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className='main-page-horizontal-container'>
          <SideBar />
          <div className="document-not-found-container">
            <div className="document-not-found-content">
              <div className="error-illustration">
                <div className="error-icon">📄</div>
                <div className="error-number">404</div>
              </div>
              
              <div className="error-message">
                <h1>Document Not Found</h1>
                <p className="error-description">
                  {error.includes('not found') 
                    ? 'The document you\'re looking for doesn\'t exist or may have been deleted.'
                    : error.includes('No document ID') 
                    ? 'No document ID was provided in the URL.'
                    : 'Something went wrong while loading the document.'
                  }
                </p>
                <div className="error-details">
                  <p><strong>Document ID:</strong> {documentId || 'undefined'}</p>
                  <p><strong>Error:</strong> {error}</p>
                </div>
              </div>
              
              <div className="error-actions">
                <button 
                  className="primary-action-btn"
                  onClick={() => navigate('/savedDocs')}
                >
                  <span className="btn-icon">📚</span>
                  Go to Saved Documents
                </button>
                <button 
                  className="secondary-action-btn"
                  onClick={() => navigate('/generation')}
                >
                  <span className="btn-icon">➕</span>
                  Create New Document
                </button>
                <button 
                  className="tertiary-action-btn"
                  onClick={() => navigate('/')}
                >
                  <span className="btn-icon">🏠</span>
                  Back to Home
                </button>
              </div>
              
              <div className="help-section">
                <h3>Need Help?</h3>
                <ul>
                  <li>Check if the document ID is correct</li>
                  <li>Make sure you have access to this document</li>
                  <li>Try refreshing the page</li>
                  <li>Contact support if the problem persists</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className='main-page-horizontal-container'>
          <SideBar />
          <div className="document-preview-container">
            
            {/* Edit Panel */}
            <div className="edit-panel">
              <div className="edit-panel-header">
                <h2>Edit Document</h2>
                <button onClick={() => navigate('/savedDocs')} className="back-button">
                  ← Back to Documents
                </button>
              </div>

              <div className="edit-form">
                {/* Render form fields based on document type */}
                {originalDocument?.documentType === 'TRF' && (
                  <div className="form-section">
                    <h3>Training Request Form</h3>
                    
                    <div className="form-group">
                      <label>Name of Training Course:</label>
                      <input
                        type="text"
                        value={documentData.trainingTitle || documentData.trainingCourse || ''}
                        onChange={(e) => handleFieldChange('trainingTitle', e.target.value)}
                        placeholder="Enter the name of the training course"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Training Provider:</label>
                      <input
                        type="text"
                        value={documentData.trainingProvider || ''}
                        onChange={(e) => handleFieldChange('trainingProvider', e.target.value)}
                        placeholder="Enter the training provider/organization"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Date/s of Training/Course:</label>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexDirection: 'column' }}>
                        <input
                          type="date"
                          value={documentData.startDate || ''}
                          onChange={(e) => handleFieldChange('startDate', e.target.value)}
                          placeholder="Start date"
                        />
                        <span>to</span>
                        <input
                          type="date"
                          value={documentData.endDate || ''}
                          onChange={(e) => handleFieldChange('endDate', e.target.value)}
                          placeholder="End date"
                        />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Training Location:</label>
                      <input
                        type="text"
                        value={documentData.trainingVenue || documentData.venue || documentData.trainingLocation || ''}
                        onChange={(e) => handleFieldChange('trainingVenue', e.target.value)}
                        placeholder="Enter the training location/venue"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Training Cost:</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={documentData.trainingCost || documentData.trainingFee || ''}
                        onChange={(e) => handleFieldChange('trainingCost', e.target.value)}
                        placeholder="Enter the training cost (₱)"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Details of the Training/Course:</label>
                      <div className="training-details">
                        <div className="detail-input">
                          <span>•</span>
                          <input
                            type="text"
                            value={documentData.trainingDetail1 || ''}
                            onChange={(e) => handleFieldChange('trainingDetail1', e.target.value)}
                            placeholder="First detail about the training"
                          />
                        </div>
                        <div className="detail-input">
                          <span>•</span>
                          <input
                            type="text"
                            value={documentData.trainingDetail2 || ''}
                            onChange={(e) => handleFieldChange('trainingDetail2', e.target.value)}
                            placeholder="Second detail about the training"
                          />
                        </div>
                        <div className="detail-input">
                          <span>•</span>
                          <input
                            type="text"
                            value={documentData.trainingDetail3 || ''}
                            onChange={(e) => handleFieldChange('trainingDetail3', e.target.value)}
                            placeholder="Third detail about the training"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* LF Form Fields */}
                {originalDocument?.documentType === 'LF' && (
                  <div className="form-section">
                    <h3>Leave Form</h3>
                    
                    <div className="form-group">
                      <label>Position:</label>
                      <input
                        type="text"
                        value={documentData.position || ''}
                        onChange={(e) => handleFieldChange('position', e.target.value)}
                        placeholder="Enter your position"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Salary:</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={documentData.salary || ''}
                        onChange={(e) => handleFieldChange('salary', e.target.value)}
                        placeholder="Enter your salary"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Type of Leave:</label>
                      <select
                        value={documentData.typeOfLeave || ''}
                        onChange={(e) => handleFieldChange('typeOfLeave', e.target.value)}
                      >
                        <option value="">Select leave type</option>
                        <option value="vacation">Vacation Leave</option>
                        <option value="sick">Sick Leave</option>
                        <option value="maternity">Maternity Leave</option>
                        <option value="paternity">Paternity Leave</option>
                        <option value="special-privilege">Special Privilege Leave</option>
                        <option value="solo-parent">Solo Parent Leave</option>
                        <option value="study">Study Leave</option>
                        <option value="vawc">VAWC Leave</option>
                        <option value="rehabilitation">Rehabilitation Privilege</option>
                        <option value="special-leave-women">Special Leave Benefits for Women</option>
                        <option value="special-emergency">Special Emergency (Calamity) Leave</option>
                        <option value="adoption">Adoption Leave</option>
                        <option value="other">Other Purpose</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>Number of Working Days Applied For:</label>
                      <input
                        type="number"
                        min="1"
                        value={documentData.numberOfDays || ''}
                        onChange={(e) => handleFieldChange('numberOfDays', e.target.value)}
                        placeholder="Enter number of days"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Date From:</label>
                      <input
                        type="date"
                        value={documentData.startDate || ''}
                        onChange={(e) => handleFieldChange('startDate', e.target.value)}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Date To:</label>
                      <input
                        type="date"
                        value={documentData.endDate || ''}
                        onChange={(e) => handleFieldChange('endDate', e.target.value)}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Commutation:</label>
                      <select
                        value={documentData.commutation || ''}
                        onChange={(e) => handleFieldChange('commutation', e.target.value)}
                      >
                        <option value="">Select commutation option</option>
                        <option value="not-requested">Not Requested</option>
                        <option value="requested">Requested</option>
                      </select>
                    </div>
                    
                    {documentData.typeOfLeave === 'vacation' && (
                      <>
                        <div className="form-group">
                          <label>Vacation Location:</label>
                          <input
                            type="text"
                            value={documentData.vacationLocation || ''}
                            onChange={(e) => handleFieldChange('vacationLocation', e.target.value)}
                            placeholder="Where will you spend your vacation leave?"
                          />
                        </div>
                        <div className="form-group">
                          <label>Abroad Location (if applicable):</label>
                          <input
                            type="text"
                            value={documentData.abroadLocation || ''}
                            onChange={(e) => handleFieldChange('abroadLocation', e.target.value)}
                            placeholder="Specify country/location if going abroad"
                          />
                        </div>
                      </>
                    )}
                    
                    {documentData.typeOfLeave === 'sick' && (
                      <>
                        <div className="form-group">
                          <label>Sick Leave Type:</label>
                          <div>
                            <label>
                              <input
                                type="radio"
                                name="sickLeaveType"
                                checked={documentData.sickInHospital}
                                onChange={(e) => {
                                  handleFieldChange('sickInHospital', e.target.checked);
                                  if (e.target.checked) handleFieldChange('sickOutpatient', false);
                                }}
                              />
                              In Hospital
                            </label>
                            <label>
                              <input
                                type="radio"
                                name="sickLeaveType"
                                checked={documentData.sickOutpatient}
                                onChange={(e) => {
                                  handleFieldChange('sickOutpatient', e.target.checked);
                                  if (e.target.checked) handleFieldChange('sickInHospital', false);
                                }}
                              />
                              Outpatient
                            </label>
                          </div>
                        </div>
                        {documentData.sickInHospital && (
                          <div className="form-group">
                            <label>Illness (In Hospital):</label>
                            <input
                              type="text"
                              value={documentData.sickIllness || ''}
                              onChange={(e) => handleFieldChange('sickIllness', e.target.value)}
                              placeholder="Specify illness"
                            />
                          </div>
                        )}
                        {documentData.sickOutpatient && (
                          <div className="form-group">
                            <label>Illness (Outpatient):</label>
                            <input
                              type="text"
                              value={documentData.outpatientIllness || ''}
                              onChange={(e) => handleFieldChange('outpatientIllness', e.target.value)}
                              placeholder="Specify illness"
                            />
                          </div>
                        )}
                      </>
                    )}
                    
                    {documentData.typeOfLeave === 'study' && (
                      <>
                        <div className="form-group">
                          <label>Study Leave Type:</label>
                          <select
                            value={documentData.studyLeaveType || ''}
                            onChange={(e) => handleFieldChange('studyLeaveType', e.target.value)}
                          >
                            <option value="">Select study leave type</option>
                            <option value="masters">Completion of Master's Degree</option>
                            <option value="bar-board">BAR/Board Examination Review</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Study Leave Details:</label>
                          <input
                            type="text"
                            value={documentData.studyLeaveDetails || ''}
                            onChange={(e) => handleFieldChange('studyLeaveDetails', e.target.value)}
                            placeholder="Specify course, degree, or examination"
                          />
                        </div>
                      </>
                    )}
                    
                    {documentData.typeOfLeave === 'special-leave-women' && (
                      <div className="form-group">
                        <label>Special Leave Benefits for Women Details:</label>
                        <input
                          type="text"
                          value={documentData.specialLeaveWomenDetails || ''}
                          onChange={(e) => handleFieldChange('specialLeaveWomenDetails', e.target.value)}
                          placeholder="Specify illness or medical condition"
                        />
                      </div>
                    )}
                    
                    <div className="form-group">
                      <label>Other Purpose (if applicable):</label>
                      <select
                        value={documentData.otherPurpose || ''}
                        onChange={(e) => handleFieldChange('otherPurpose', e.target.value)}
                      >
                        <option value="">Select other purpose</option>
                        <option value="monetization">Monetization of Leave Credits</option>
                        <option value="terminal">Terminal Leave</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>Date of Filing:</label>
                      <input
                        type="date"
                        value={documentData.dateOfFiling || ''}
                        onChange={(e) => handleFieldChange('dateOfFiling', e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {/* Default form for unsupported document types */}
                {originalDocument?.documentType && !['TRF', 'LF'].includes(originalDocument.documentType) && (
                  <div className="form-section">
                    <h3>{originalDocument.documentType} Document</h3>
                    <p>Editing is not yet available for {originalDocument.documentType} documents. You can view and download the document below.</p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="action-buttons">
                  <button 
                    onClick={handleSaveChanges} 
                    className="save-button"
                  >
                    Save Changes
                  </button>
                  <button 
                    onClick={handleDownloadPDF} 
                    className="pdf-button"
                    disabled={isGeneratingPDF}
                  >
                    {isGeneratingPDF ? 'Generating PDF...' : 'Download PDF'}
                  </button>
                </div>
              </div>
            </div>

            {/* Preview Panel */}
            <div className="preview-panel">
              <div className="preview-panel-header">
                <h2>Document Preview</h2>
              </div>
              <div className="preview-content">
                {htmlContent ? (
                  <div 
                    className="html-preview" 
                    dangerouslySetInnerHTML={{ __html: htmlContent }} 
                  />
                ) : (
                  <div className="preview-loading">
                    <p>Generating preview...</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}

export default DocumentPreview;