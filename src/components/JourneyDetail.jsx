import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/Journey.css';
import { useTheme } from '../contexts/ThemeContext';

function JourneyDetail({ document, onBack, onUpdate }) {
  const { isDarkMode } = useTheme();
  const { user } = useAuth();
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Form states
  const [showStepForm, setShowStepForm] = useState(false);
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  
  // Form data
  const [stepTitle, setStepTitle] = useState('');
  const [stepDescription, setStepDescription] = useState('');
  const [stepImage, setStepImage] = useState(null);
  const [stepImagePreview, setStepImagePreview] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [completionFile, setCompletionFile] = useState(null);
  const [completionFilePreview, setCompletionFilePreview] = useState('');

  // Helper function to get document name
  const getDocumentName = () => {
    console.log('🔍 JourneyDetail - getDocumentName called');
    console.log('🔍 JourneyDetail - document.data:', document.data);
    console.log('🔍 JourneyDetail - document.data?.title:', document.data?.title);
    console.log('🔍 JourneyDetail - document.data?.templateName:', document.data?.templateName);
    console.log('🔍 JourneyDetail - document.documentType:', document.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (document.data?.title) {
      console.log('🔍 JourneyDetail - Using data.title:', document.data.title);
      return document.data.title;
    }
    if (document.data?.templateName) {
      console.log('🔍 JourneyDetail - Using data.templateName:', document.data.templateName);
      return document.data.templateName;
    }
    console.log('🔍 JourneyDetail - Using documentType:', document.documentType);
    return document.documentType || 'Document';
  };

  // Fetch journey data when component mounts
  useEffect(() => {
    const fetchJourneyData = async () => {
      if (!document.journeyId) {
        setError('No journey ID found for this document');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        
        const API_BASE_URL = `${getApiBaseUrl()}/api`;
        const response = await fetch(`${API_BASE_URL}/journey/${document.journeyId}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${await user.getIdToken()}`
          }
        });

        if (response.ok) {
          const result = await response.json();
          setJourney(result.data);
        } else {
          const errorData = await response.json();
          setError(errorData.error || 'Failed to load journey data');
        }
      } catch (error) {
        console.error('Error fetching journey:', error);
        setError('Failed to load journey data');
      } finally {
        setLoading(false);
      }
    };

    fetchJourneyData();
  }, [document.journeyId, user]);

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
      // Handle string dates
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
        return dateValue;
      }
      return 'Unknown date';
    } catch {
      return 'Unknown date';
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        e.target.value = '';
        return;
      }
      
      // Check file type (image or PDF)
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
        setError('Please select a valid image or PDF file');
        e.target.value = '';
        return;
      }

      setStepImage(file);
      
      // Create preview for images only
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setStepImagePreview(reader.result);
        };
        reader.readAsDataURL(file);
      } else {
        // For PDFs, just show the filename
        setStepImagePreview('pdf');
      }
      
      setError('');
    }
  };

  const handleAddStep = async (e) => {
    e.preventDefault();
    if (!stepTitle.trim()) {
      setError('Step title is required');
      return;
    }

    // Check if this is the first step and file is required
    const isFirstStep = !journey.steps || journey.steps.length === 0;
    if (isFirstStep && !stepImage) {
      setError('File upload is required for the first step (image or PDF, max 10MB)');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const formData = new FormData();
      formData.append('title', stepTitle);
      formData.append('description', stepDescription);
      if (stepImage) {
        formData.append('image', stepImage);
      }

      const response = await fetch(`${API_BASE_URL}/journey/${document.journeyId}/steps`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        // Update local journey state with the new data
        setJourney(result.data);
        // Close the modal
        setShowStepForm(false);
        // Clear form fields
        setStepTitle('');
        setStepDescription('');
        setStepImage(null);
        setStepImagePreview('');
        // Notify parent to refresh (but don't navigate back)
        if (onUpdate) {
          onUpdate();
        }
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to add step');
      }
    } catch (error) {
      console.error('Error adding step:', error);
      setError('Failed to add step');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteJourney = async (e) => {
    e.preventDefault();

    if (!completionFile) {
      setError('Completion proof file is required (image or PDF, max 10MB)');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const formData = new FormData();
      formData.append('notes', completionNotes);
      formData.append('completionProof', completionFile);

      const response = await fetch(`${API_BASE_URL}/journey/${document.journeyId}/complete`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setJourney(result.data);
        setShowCompleteForm(false);
        setCompletionNotes('');
        setCompletionFile(null);
        setCompletionFilePreview('');
        onUpdate();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to complete journey');
      }
    } catch (error) {
      console.error('Error completing journey:', error);
      setError('Failed to complete journey');
    } finally {
      setLoading(false);
    }
  };

  // Show loading state
  if (loading && !journey) {
    return (
      <div className={`p-[1.5em_2em] min-w-full mx-auto rounded-t-[10px] overflow-y-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className="mb-[2rem]">
          <button className="bg-[#c82e2e] text-white px-[1rem] py-[0.5rem] rounded-[6px] cursor-pointer text-[0.875rem] mb-[1rem] transition-all duration-150 ease hover:bg-[#9e2424]" onClick={onBack}>
            &larr; Back to List
          </button>
          <h1>My Journey - {getDocumentName()}</h1>
        </div>
        <div className="loading-state">
          <p>Loading journey data...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error && !journey) {
    return (
      <div className={`p-[1.5em_2em] min-w-full mx-auto rounded-t-[10px] overflow-y-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className="mb-[2rem]">
          <button className="bg-[#c82e2e] text-white px-[1rem] py-[0.5rem] rounded-[6px] cursor-pointer text-[0.875rem] mb-[1rem] transition-all duration-150 ease hover:bg-[#9e2424]" onClick={onBack}>
            &larr; Back to List
          </button>
          <h1>My Journey - {getDocumentName()}</h1>
        </div>
        <div className="error-message">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  // Show no journey state
  if (!journey) {
    return (
      <div className={`p-[1.5em_2em] min-w-full mx-auto rounded-t-[10px] overflow-y-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
        <div className="mb-[2rem]">
          <button className="bg-[#c82e2e] text-white px-[1rem] py-[0.5rem] rounded-[6px] cursor-pointer text-[0.875rem] mb-[1rem] transition-all duration-150 ease hover:bg-[#9e2424]" onClick={onBack}>
            &larr; Back to List
          </button>
          <h1>My Journey - {getDocumentName()}</h1>
        </div>
        <div className="empty-state">
          <p>No journey data found for this document.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`p-[1.5em_2em] min-w-full mx-auto rounded-t-[10px] overflow-y-hidden ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
      <div className="mb-[2rem]">
        <button className="bg-[#c82e2e] text-white px-[1rem] py-[0.5rem] rounded-[6px] cursor-pointer text-[0.875rem] mb-[1rem] transition-all duration-150 ease hover:bg-[#9e2424]" onClick={onBack}>
          &larr; Back to List
        </button>
        <h1 className='text-[1.5rem] text-white p-[0.7em] pl-[1.2em] rounded-[8px] m-0 bg-[#a62424]'>My Journey - {getDocumentName()}</h1>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="flex gap-[2em]">
        {/* Journey Overview */}
        <div className="grid gap-[15px]">
          <div className={`flex flex-col gap-[1.5em] rounded-[8px] p-[1.5rem] transition-all duration-300 ease ${isDarkMode ? 'bg-[#1f1f1f] border border-[#3d3d3d]' : 'bg-[#f5b8b846] border border-[#f77272]'}`}>
            <div className={`rounded-[8px] cursor-pointer p-[1.2em] w-[300px] transition-all duration-300 ease ${isDarkMode ? 'bg-[#2b2b2b] border border-[#454545]' : 'bg-white border border-[rgba(0,0,0,0.3)]'}`}>
              <h3 className={`text-[1.125rem] font-[600] mb-[0.5rem] text-center p-[0.5em] rounded-[6px] ${isDarkMode ? 'bg-[#8f1b1b] text-[#ffe6e6]' : 'bg-[#ffa600] text-[#333]'}`}>Self Tracing Status</h3>
              <div className="flex flex-col gap-[15px] flex-wrap items-center">
                <span className={`inline-block text-[0.8rem] font-medium uppercase tracking-[0.5px] px-[12px] py-[4px] rounded-[20px] ${journey.isCompleted ? (isDarkMode ? 'bg-[#2f7d4d] text-white' : 'bg-[#28a745] text-white') : (isDarkMode ? 'bg-[#4a1c1c] text-[#ffb4b4]' : 'bg-[#ffebee] text-[#c62828]')}`}>
                  {journey.isCompleted ? '✅ Completed' : '🚀 In Progress'}
                </span>
              </div>
            </div>

            <div className={`rounded-[8px] cursor-pointer p-[1.2em] w-[300px] transition-all duration-300 ease ${isDarkMode ? 'bg-[#2b2b2b] border border-[#454545]' : 'bg-white border border-[rgba(0,0,0,0.3)]'}`}>
              <h3 className={`text-[1.125rem] font-[600] mb-[0.5rem] text-center p-[0.5em] rounded-[6px] ${isDarkMode ? 'bg-[#8f1b1b] text-[#ffe6e6]' : 'bg-[#ffa600] text-[#333]'}`}>Trace Information</h3>
              <div className="grid grid-cols-[1fr] gap-[0.4em]">
                <div className={`flex justify-between flex-col text-[0.9rem] gap-[0.5rem] items-center p-[8px_0] border-b border-b-solid ${isDarkMode ? 'border-[#4d4d4d]' : 'border-b-[#6e6e6e]'}`}>
                  <span className={`font-[500] text-[0.875rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#6c757d]'}`}>Started:</span>
                  <span className={`${isDarkMode ? 'text-[#f5f5f5]' : 'text-[#2c3e50]'} font-[400] text-[1rem]`}>{formatDate(journey.dateStarted)}</span>
                </div>
                <div className={`flex justify-between flex-col text-[0.9rem] gap-[0.5rem] items-center p-[8px_0] border-b border-b-solid ${isDarkMode ? 'border-[#4d4d4d]' : 'border-b-[#6e6e6e]'}`}>
                  <span className={`font-[500] text-[0.875rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#6c757d]'}`}>Last Updated:</span>
                  <span className={`${isDarkMode ? 'text-[#f5f5f5]' : 'text-[#2c3e50]'} font-[400] text-[1rem]`}>{formatDate(journey.lastUpdated)}</span>
                </div>
                {journey.dateCompleted && (
                  <div className={`flex justify-between flex-col text-[0.9rem] gap-[0.5rem] items-center p-[8px_0] border-b border-b-solid ${isDarkMode ? 'border-[#4d4d4d]' : 'border-b-[#6e6e6e]'}`}>
                    <span className={`font-[500] text-[0.875rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#6c757d]'}`}>Completed:</span>
                    <span className={`${isDarkMode ? 'text-[#f5f5f5]' : 'text-[#2c3e50]'} font-[400] text-[1rem]`}>{formatDate(journey.dateCompleted)}</span>
                  </div>
                )}
                <div className={`flex justify-between flex-col text-[0.9rem] gap-[0.5rem] items-center p-[8px_0] border-b border-b-solid ${isDarkMode ? 'border-[#4d4d4d]' : 'border-b-[#6e6e6e]'}`}>
                  <span className={`font-[500] text-[0.875rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#6c757d]'}`}>Total Steps:</span>
                  <span className={`${isDarkMode ? 'text-[#f5f5f5]' : 'text-[#2c3e50]'} font-[400] text-[1rem]`}>{journey.steps?.length || 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* User Actions */}
        {/* {canAddSteps && (
          <div className="journey-actions">
            <h3>My Actions</h3>
            
          </div>
        )} */}

        {/* Add Step Form */}
        {showStepForm && (
          <div className="fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000]">
            <div className={`rounded-[12px] w-[90%] max-w-[650px] max-h-[90vh] overflow-y-auto shadow-[0_12px_40px_rgba(198,40,40,0.15),0_4px_16px_rgba(0,0,0,0.1)] animate-[modalFadeIn_0.3s_ease-out] ${isDarkMode ? 'bg-[#333333]' : 'bg-[linear-gradient(135deg,#ffffff_0%,#fef5f5_100%)]'}`}>
              <div className={`flex justify-between items-center px-[2rem] py-[1.8rem] border-b-2 rounded-t-[12px] ${isDarkMode ? 'border-[#555555] bg-[#2a2a2a]' : 'border-[rgba(198,40,40,0.1)] bg-[rgb(175,45,45)]'}`}>
                <h3 className={`m-0 text-[1.4rem] font-semibold text-white flex items-center gap-[0.5rem] ${isDarkMode ? 'text-gray-50' : ''}`}>Add Self Tracing Step</h3>
                <button 
                  className={`border text-[2rem] font-light leading-[1] w-[38px] h-[38px] flex items-center justify-center rounded-[8px] cursor-pointer transition-all duration-150 ease ${isDarkMode ? 'bg-[rgba(255,255,255,0.1)] border-[rgba(255,255,255,0.2)] text-gray-50 hover:text-gray-300' : 'bg-[rgba(198,40,40,0.05)] border-[rgba(198,40,40,0.1)] text-white hover:text-[#dbdbdb6d]'}`}
                  onClick={() => {
                    setShowStepForm(false);
                    setStepTitle('');
                    setStepDescription('');
                    setStepImage(null);
                    setStepImagePreview('');
                  }}
                >
                  ×
                </button>
              </div>
              <form onSubmit={handleAddStep} className='p-[2em]'>
                <div className="mb-[20px]">
                  <labe className={`block font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>Step Title *</labe>
                  <input
                    type="text"
                    value={stepTitle}
                    onChange={(e) => setStepTitle(e.target.value)}
                    placeholder="e.g., Submitted to Office, Approved by Manager"
                    className={`w-full p-[12px] border-2 rounded-[8px] text-[0.9rem] outline-none transition-all duration-200 ease ${isDarkMode ? 'bg-[#444444] border-[#666666] text-white hover:border-[#888888] focus:border-[#ff6b6b]' : 'border-[#e9ecef] hover:border-[red] focus:border-[#c70101]'}`}
                    required
                  />
                </div>
                <div className="mb-[20px]">
                  <label className={`${isDarkMode ? 'text-gray-50' : ''}`}>Description (Optional)</label>
                  <textarea
                    value={stepDescription}
                    onChange={(e) => setStepDescription(e.target.value)}
                    placeholder="Add more details about this step..."
                    className={`w-full p-[12px] border-2 rounded-[8px] text-[0.9rem] outline-none transition-all duration-200 ease ${isDarkMode ? 'bg-[#444444] border-[#666666] text-white hover:border-[#888888] focus:border-[#ff6b6b]' : 'border-[#e9ecef] hover:border-[red] focus:border-[#c70101]'}`}
                    rows={4}
                  />
                </div>
                <div className="mb-[20px]">
                  <label className={`${isDarkMode ? 'text-gray-50' : ''}`}>
                    {journey.steps && journey.steps.length === 0 
                      ? 'Attachment (Receiving copy if first step, required) *' 
                      : 'Attachment (Optional)'}
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleImageChange}
                    className={`w-full p-[12px] border-2 rounded-[8px] text-[0.9rem] outline-none transition-all duration-200 ease ${isDarkMode ? 'bg-[#444444] border-[#666666] text-white hover:border-[#888888] focus:border-[#ff6b6b]' : 'border-[#e9ecef] hover:border-[red] focus:border-[#c70101]'}`}
                    required={journey.steps && journey.steps.length === 0}
                  />
                  {stepImagePreview && (
                    <div className={`mt-[1rem] border-2 rounded-[8px] overflow-hidden max-w-full max-h-[250px] flex justify-center p-[0.5rem] ${isDarkMode ? 'border-[rgba(255,107,107,0.4)] bg-[rgba(255,107,107,0.1)]' : 'border-[rgba(198,40,40,0.2)] bg-[rgba(198,40,40,0.02)]'}`}>
                      {stepImage?.type === 'application/pdf' ? (
                        <div className="pdf-preview">
                          <span>📄 {stepImage.name}</span>
                        </div>
                      ) : (
                        <img src={stepImagePreview} alt="Preview" className='w-auto h-auto max-w-full max-h-[250px] object-contain rounded-[6px]' />
                      )}
                    </div>
                  )}
                  <small style={{color: isDarkMode ? '#a1a1a1' : '#666', display: 'block', marginTop: '5px'}}>
                    {journey.steps && journey.steps.length === 0 
                      ? 'Image or PDF file required for first step (max 10MB)' 
                      : 'Image or PDF file, max 10MB'}
                  </small>
                </div>
                <div className="flex gap-[0.5em] justify-end">
                  <button type="submit" className="px-[24px] py-[10px] rounded-[6px] text-[14px] font-medium cursor-pointer transition-all duration-200 border-none bg-[#bb2e2e] text-white hover:bg-[#ac2121]" disabled={loading}>
                    {loading ? 'Adding...' : 'Add Step'}
                  </button>
                  <button 
                    type="button" 
                    className="px-[24px] py-[10px] rounded-[6px] text-[14px] font-medium cursor-pointer transition-all duration-200 border-none bg-[#bb2e2e] text-white hover:bg-[#ac2121]"
                    onClick={() => {
                      setShowStepForm(false);
                      setStepTitle('');
                      setStepDescription('');
                      setStepImage(null);
                      setStepImagePreview('');
                    }}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Complete Self Tracing Form */}
        {showCompleteForm && (
          <div className="fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-[1000]">
            <div className={`rounded-[12px] w-[90%] max-w-[650px] max-h-[90vh] overflow-y-auto shadow-[0_12px_40px_rgba(198,40,40,0.15),0_4px_16px_rgba(0,0,0,0.1)] animate-[modalFadeIn_0.3s_ease-out] ${isDarkMode ? 'bg-[#333333]' : 'bg-[linear-gradient(135deg,#ffffff_0%,#fef5f5_100%)]'}`}>
              <div className={`flex justify-between items-center px-[2rem] py-[1.8rem] border-b-2 rounded-t-[12px] ${isDarkMode ? 'border-[#555555] bg-[#2a2a2a]' : 'border-[rgba(198,40,40,0.1)] bg-[rgb(175,45,45)]'}`}>
                <h3 className={`m-0 text-[1.4rem] font-semibold text-white flex items-center gap-[0.5rem] ${isDarkMode ? 'text-gray-50' : ''}`}>Complete Self Tracing</h3>
                <button 
                  className={`border text-[2rem] font-light leading-[1] w-[38px] h-[38px] flex items-center justify-center rounded-[8px] cursor-pointer transition-all duration-150 ease ${isDarkMode ? 'bg-[rgba(255,255,255,0.1)] border-[rgba(255,255,255,0.2)] text-gray-50 hover:text-gray-300' : 'bg-[rgba(198,40,40,0.05)] border-[rgba(198,40,40,0.1)] text-white hover:text-[#dbdbdb6d]'}`}
                  onClick={() => {
                    setShowCompleteForm(false);
                    setCompletionNotes('');
                  }}
                >
                  ×
                </button>
              </div>
              <form onSubmit={handleCompleteJourney} className='p-[2em]'>
                <div className="mb-[20px]">
                  <label className={`block font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>Description (Optional)</label>
                  <textarea
                    value={completionNotes}
                    onChange={(e) => setCompletionNotes(e.target.value)}
                    placeholder="Add any final notes about your journey..."
                    className={`w-full p-[12px] border-2 rounded-[8px] text-[0.9rem] outline-none transition-all duration-200 ease ${isDarkMode ? 'bg-[#444444] border-[#666666] text-white hover:border-[#888888] focus:border-[#ff6b6b]' : 'border-[#e9ecef] hover:border-[red] focus:border-[#c70101]'}`}
                    rows={4}
                  />
                </div>
                <div className="mb-[20px]">
                  <label className={`block font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? 'text-gray-50' : 'text-[#2c3e50]'}`}>Receiving Copy (Required) *</label>
                  <input
                    className={`w-full p-[12px] border-2 rounded-[8px] text-[0.9rem] outline-none transition-all duration-200 ease ${isDarkMode ? 'bg-[#444444] border-[#666666] text-white hover:border-[#888888] focus:border-[#ff6b6b]' : 'border-[#e9ecef] hover:border-[red] focus:border-[#c70101]'}`}
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        if (file.size > 10 * 1024 * 1024) {
                          setError('File size must be less than 10MB');
                          e.target.value = '';
                          return;
                        }
                        if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
                          setError('Please select a valid image or PDF file');
                          e.target.value = '';
                          return;
                        }
                        setCompletionFile(file);
                        if (file.type.startsWith('image/')) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setCompletionFilePreview(reader.result);
                          };
                          reader.readAsDataURL(file);
                        } else {
                          setCompletionFilePreview('pdf');
                        }
                        setError('');
                      }
                    }}
                    required
                  />
                  {completionFilePreview && (
                    <div className={`mt-[1rem] border-2 rounded-[8px] overflow-hidden max-w-full max-h-[250px] flex justify-center p-[0.5rem] ${isDarkMode ? 'border-[rgba(255,107,107,0.4)] bg-[rgba(255,107,107,0.1)]' : 'border-[rgba(198,40,40,0.2)] bg-[rgba(198,40,40,0.02)]'}`}>
                      {completionFile?.type === 'application/pdf' ? (
                        <div className="pdf-preview">
                          <span>📄 {completionFile.name}</span>
                        </div>
                      ) : (
                        <img src={completionFilePreview} alt="Completion Preview" className='w-auto h-auto max-w-full max-h-[250px] object-contain rounded-[6px]' />
                      )}
                    </div>
                  )}
                  <small style={{color: '#666', display: 'block', marginTop: '5px'}}>
                    Image or PDF file required (max 10MB)
                  </small>
                </div>
                <div className="flex gap-[0.5em] justify-end">
                  <button type="submit" className="px-[24px] py-[10px] rounded-[6px] text-[14px] font-medium cursor-pointer transition-all duration-200 border-none bg-[#bb2e2e] text-white hover:bg-[#ac2121]" disabled={loading}>
                    {loading ? 'Completing...' : 'Complete Journey'}
                  </button>
                  <button 
                    type="button" 
                    className="px-[24px] py-[10px] rounded-[6px] text-[14px] font-medium cursor-pointer transition-all duration-200 border-none bg-[#bb2e2e] text-white hover:bg-[#ac2121]"
                    onClick={() => {
                      setShowCompleteForm(false);
                      setCompletionNotes('');
                      setCompletionFile(null);
                      setCompletionFilePreview('');
                    }}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Self Tracing Timeline */}
        <div className={`rounded-[8px] p-[1.5rem] flex-1 overflow-y-auto h-[70vh] ${isDarkMode ? 'bg-[#1f1f1f] border border-[#3d3d3d]' : 'bg-[#f5b8b846] border border-[#f77272]'}`}>
          <h3 className={`flex items-center justify-between text-[1.4rem] mb-[1.5rem] py-[1em] px-[1.5em] font-[600] rounded-[8px] ${isDarkMode ? 'bg-[#8f1b1b] text-[#ffe6e6]' : 'bg-[#ffa600] text-[#222]'}`}>Self Tracing Timeline
            <div className="flex flex-wrap justify-center gap-[0.4em]">
              <button 
                className="bg-[#c62828] text-white border-none px-[24px] py-[12px] rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all transform-gpu duration-180ms ease hover:bg-[#ae2222] hover:-translate-y-[2px] hover:scale-[1.01]"
                onClick={() => setShowStepForm(true)}
                disabled={loading}
              >
                📝 Add Step
              </button>
              {journey.steps && journey.steps.length > 0 && (
                <button 
                  className="bg-[#c62828] text-white border-none px-[24px] py-[12px] rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all transform-gpu duration-180ms ease hover:bg-[#ae2222] hover:-translate-y-[2px] hover:scale-[1.01]"
                  onClick={() => setShowCompleteForm(true)}
                  disabled={loading}
                >
                  ✅ Complete Self Tracing
                </button>
              )}
            </div>
          </h3>
          {journey.steps && journey.steps.length > 0 ? (
            <div className={`relative pl-[40px] before:content-[''] before:absolute before:left-[15px] before:top-0 before:bottom-0 before:w-[2px] ${isDarkMode ? 'before:bg-[#ff6b6b]/70' : 'before:bg-[#444]'}`}>
              {[...journey.steps].reverse().map((step, index) => (
                <div key={index} className="relative mb-[1rem] flex items-start gap-[20px] pb-[15px]">
                  <div className={`text-white font-semibold text-[0.875rem] shadow-[0_2px_4px_rgba(0,0,0,0.1)] absolute left-[-37px] top-0 w-[30px] h-[30px] rounded-full flex items-center justify-center z-[1] border-2 ${isDarkMode ? 'bg-[#2d2d2d] border-[#ff6b6b]' : 'bg-white border-[#b71c1c]'}`}>
                    <span className={`w-[24px] h-[24px] rounded-full flex items-center justify-center text-[0.8rem] font-semibold ${isDarkMode ? 'bg-[#ff6b6b1a] text-[#ffe6e6]' : 'bg-[rgba(255,255,255,0.3)] text-[#333]'}`}>{journey.steps.length - index}</span>
                  </div>
                  <div className={`max-w-[600px] w-full flex-1 p-[25px] mt-[1em] rounded-[8px] border-l-4 border-l-[#b71c1c] ${isDarkMode ? 'bg-[#2b2b2b] border border-[#444444]' : 'bg-white border border-[rgba(0,0,0,0.3)]'}`}>
                    <div className={`flex justify-between items-center mb-[0.5rem] pb-[0.7em] border-b-[1px] border-b-[#bfbfbf] ${isDarkMode ? "border-b-[#676767]" : ""}`}>
                      <h4 className={`font-[600] ${isDarkMode ? "!text-white" : "text-[#151515]" }`}>{step.title}</h4>
                      <span className={`step-date ${isDarkMode ? 'text-[#cfcfcf]' : ''}`}>{formatDate(step.date)}</span>
                    </div>
                    {step.description && (
                      <p className={`m-[0.5em_0] tracking-[1.5] ${isDarkMode ? "!text-[#e0e0e0]" : "text-[#300]" }`}>{step.description}</p>
                    )}
                    {step.imageUrl && (
                      <div className={`mt-[12px] pt-[12px] border-t border-[#c1c1c1] ${isDarkMode ? "border-[#616161]" : ""}`}>
                        {step.imageUrl.toLowerCase().endsWith('.pdf') ? (
                          <div className="journey-pdf-link">
                            <span className="attachment-icon">📄</span>
                            <a href={step.imageUrl} target="_blank" rel="noopener noreferrer">
                              View PDF Attachment
                            </a>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start justify-center mt-[1rem] rounded-[4px] gap-[0.5em] max-w-full max-h-[320px]">
                            <img className='w-auto h-auto max-w-full max-h-[300px] object-contain block rounded-[4px]' src={step.imageUrl} alt={step.title} />
                            <a href={step.imageUrl} target="_blank" rel="noopener noreferrer" className={`text-[0.9rem] hover:underline hover:opacity-[0.8] pl-[0.8em] pt-[0.5em] ${isDarkMode ? "text-[#ffb4b4]" : "text-[#151515]"}`}>
                              View Full Image
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {journey.isCompleted && (
                <div className="relative mb-0 flex items-start gap-[20px] pb-[15px]">
                  <div className={`absolute left-[-37px] top-0 w-[30px] h-[30px] [border-width:3px] rounded-full flex items-center justify-center z-[1] font-semibold text-[0.875rem] shadow-[0_2px_4px_rgba(0,0,0,0.1)] ${isDarkMode ? 'bg-[#ff6b6b] border-[#ff6b6b] text-[#1f1f1f]' : 'bg-[#b71c1c] border-[#b71c1c] text-white'}`}>
                    <span className="text-[1rem]">✅</span>
                  </div>
                  <div className={`flex-1 p-[20px] mt-[1em] rounded-[8px] border-l-4 max-w-[600px] w-full ${isDarkMode ? 'bg-[#2b2b2b] border border-[#444444] border-l-[#ff6b6b]' : 'bg-white border border-[rgba(0,0,0,0.3)] border-l-[#b71c1c]'}`}>
                    <div className="flex justify-between items-center mb-[0.5rem]">
                      <h4 className={`m-[0] text-[1.125rem] ${isDarkMode ? 'text-white' : 'text-[#333]'}`}>Self Tracing Completed</h4>
                      <span className={`text-[0.875rem] ${isDarkMode ? 'text-[#cfcfcf]' : 'text-[#666]'}`}>{formatDate(journey.dateCompleted)}</span>
                    </div>
                    {journey.completionNotes && (
                      <p className={`m-[0.5em_0] tracking-[1.5] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#666]'}`}>{journey.completionNotes}</p>
                    )}
                    {journey.completionProof && journey.completionProof.url && (
                      <div className={`mt-[12px] pt-[12px] border border-solid ${isDarkMode ? 'border-[#555555]' : 'border-[#dee2e6]'}`}>
                        <strong className={isDarkMode ? 'text-[#ffe6e6]' : ''}>Completion Proof:</strong>
                        {journey.completionProof.mimetype === 'application/pdf' ? (
                          <div className="journey-pdf-link">
                            <span className="attachment-icon">📄</span>
                            <a href={journey.completionProof.url} target="_blank" rel="noopener noreferrer" className={isDarkMode ? 'text-[#ffb4b4]' : ''}>
                              View PDF Proof ({(journey.completionProof.size / 1024 / 1024).toFixed(2)}MB)
                            </a>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start justify-center mt-[1rem] rounded-[4px] gap-[0.5em] max-w-full max-h-[320px]">
                            <img className='w-auto h-auto max-w-full max-h-[300px] object-contain block rounded-[4px]' src={journey.completionProof.url} alt="Completion Proof" />
                            <a href={journey.completionProof.url} target="_blank" rel="noopener noreferrer" className={`image-view-link ${isDarkMode ? '!text-[#ffb4b4]' : ''}`}>
                              View Full Image
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={`text-center p-[40px_20px] italic ${isDarkMode ? 'text-gray-300' : 'text-[#6c757d]'}`}>
              <p>No steps added yet. Click "Add Step" to start documenting your traces!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default JourneyDetail;
