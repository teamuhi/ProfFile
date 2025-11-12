import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import JourneyDetail from './JourneyDetail';
import templateAPI from '../services/templateAPI'
import { getApiBaseUrl } from '../utils/apiConfig';;

function JourneyList() {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [journeys, setJourneys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedJourney, setSelectedJourney] = useState(null);
  const [filter, setFilter] = useState('all'); // all, in-progress, completed
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isListView, setIsListView] = useState(false); // false = card view (default), true = list view

  // Fetch templates for filtering
  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await templateAPI.getTemplates();
      if (response.success && response.data) {
        // Filter only active templates
        const activeTemplates = response.data.filter(t => t.isActive === true && t.status === 'active');
        setTemplates(activeTemplates);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
    }
  };

  // Helper function to get journey display name
  const getJourneyName = (journey) => {
    console.log('🔍 JourneyList - getJourneyName called for journey:', journey.journeyId);
    console.log('🔍 JourneyList - journey.data:', journey.data);
    console.log('🔍 JourneyList - journey.data?.title:', journey.data?.title);
    console.log('🔍 JourneyList - journey.data?.templateName:', journey.data?.templateName);
    console.log('🔍 JourneyList - journey.documentType:', journey.documentType);
    
    // Priority: data.title > data.templateName > documentType
    if (journey.data?.title) {
      console.log('🔍 JourneyList - Using data.title:', journey.data.title);
      return journey.data.title;
    }
    if (journey.data?.templateName) {
      console.log('🔍 JourneyList - Using data.templateName:', journey.data.templateName);
      return journey.data.templateName;
    }
    console.log('🔍 JourneyList - Using documentType:', journey.documentType);
    return journey.documentType || 'Document Journey';
  };

  useEffect(() => {
    if (user) {
      loadJourneys();
    }
  }, [user]);

  const loadJourneys = async () => {
    try {
      setLoading(true);
      setError('');

      const API_BASE_URL = `${getApiBaseUrl()}/api`;
      const response = await fetch(`${API_BASE_URL}/journey/user`, {
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        console.log('🔍 JourneyList - Raw journeys from API:', result.data);
        
        // Log each journey's data structure
        result.data.forEach((journey, index) => {
          console.log(`🔍 JourneyList - Journey ${index}:`, {
            journeyId: journey.journeyId,
            documentType: journey.documentType,
            hasData: !!journey.data,
            dataKeys: journey.data ? Object.keys(journey.data) : [],
            dataTitle: journey.data?.title,
            dataTemplateName: journey.data?.templateName
          });
        });
        
        setJourneys(result.data || []);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to load journeys');
      }
    } catch (error) {
      console.error('Error loading journeys:', error);
      setError('Failed to load journeys');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Unknown date';
    
    try {
      // Handle Firestore timestamp objects
      if (dateValue.seconds) {
        return new Date(dateValue.seconds * 1000).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      }
      // Handle Date objects
      if (dateValue instanceof Date) {
        return dateValue.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      }
      // Handle string dates
      if (typeof dateValue === 'string') {
        const parsedDate = new Date(dateValue);
        if (!isNaN(parsedDate.getTime())) {
          return parsedDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
        }
        return dateValue;
      }
      return 'Unknown date';
    } catch {
      return 'Unknown date';
    }
  };

  const handleJourneyClick = (journey) => {
    setSelectedJourney(journey);
  };

  const handleBack = () => {
    setSelectedJourney(null);
  };

  const handleUpdate = async () => {
    // Reload journeys to update the list
    await loadJourneys();
    // DON'T set selectedJourney to null - stay on detail page
  };

  const filteredJourneys = journeys.filter(journey => {
    // Apply status filter
    if (filter === 'in-progress' && journey.journey.isCompleted) return false;
    if (filter === 'completed' && !journey.journey.isCompleted) return false;
    
    // Apply template filter
    if (selectedTemplate && journey.data?.templateId !== selectedTemplate) return false;
    
    // Apply search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const displayName = getJourneyName(journey);
      return (
        displayName.toLowerCase().includes(searchLower) ||
        journey.journeyId?.toLowerCase().includes(searchLower) ||
        journey.journey?.currentStatus?.toLowerCase().includes(searchLower)
      );
    }
    
    return true;
  });

  if (selectedJourney) {
    return (
      <JourneyDetail 
        document={selectedJourney} 
        onBack={handleBack} 
        onUpdate={handleUpdate} 
      />
    );
  }

  return (
    <div className={`p-8 min-w-full mx-auto min-h-[calc(100vh-80px)] rounded-t-[10px] overflow-auto ${
      isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#ffeded]'
    }`}>
      <div className="mb-8">
        <h1 className={`text-center rounded-[9px] text-5xl ${
          isDarkMode 
            ? 'text-white mb-2' 
            : 'text-[#222]'
        }`}>
          Self Trace
        </h1>
        <p className={`text-center text-base ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
          Trace your document's progress through your organization
        </p>
      </div>

      {error && (
        <div className={`rounded border p-4 mb-4 ${
          isDarkMode 
            ? 'bg-[rgba(244,67,54,0.2)] border-[#ef5350]' 
            : 'bg-[#ffebee] border-[#ef5350]'
        }`}>
          <p className={`m-0 ${isDarkMode ? 'text-[#ef5350]' : 'text-[#c62828]'}`}>{error}</p>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative mb-5 max-w-[600px] mx-auto">
        <input
          type="text"
          placeholder="Search journeys..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`w-full py-3 pr-10 pl-4 rounded-[10px] text-base transition-all duration-300 border-2 shadow-[0_2px_4px_rgba(0,0,0,0.05)] ${
            isDarkMode
              ? 'bg-[#2a2a2a] text-white border-[rgba(255,255,255,0.2)] placeholder:text-[#888] focus:border-[#a20021] focus:shadow-[0_0_0_4px_rgba(162,0,33,0.2),0_2px_8px_rgba(0,0,0,0.3)]'
              : 'bg-white text-[#333] border-[#e0e0e0] placeholder:text-[#999] focus:border-[#a20021] focus:shadow-[0_0_0_4px_rgba(162,0,33,0.1),0_2px_8px_rgba(0,0,0,0.1)]'
          } focus:outline-none`}
        />
        {searchTerm && (
          <button 
            onClick={() => setSearchTerm('')}
            className={`absolute right-3 top-1/2 -translate-y-1/2 bg-none border-none text-[1.3rem] cursor-pointer py-1 px-2 transition-all duration-200 rounded ${
              isDarkMode
                ? 'text-[#888] hover:text-[#a20021] hover:bg-[rgba(162,0,33,0.1)]'
                : 'text-[#999] hover:text-[#a20021] hover:bg-[rgba(162,0,33,0.05)]'
            }`}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className={`flex mb-8 border-b-2 ${
        isDarkMode ? 'gap-4 border-[rgba(255,255,255,0.2)]' : 'border-[#e0e0e0]'
      }`}>
        <button
          className={`py-3 px-6 bg-none border-none border-b-[3px] cursor-pointer text-base transition-all duration-300 ${
            filter === 'all'
              ? isDarkMode
                ? 'text-[#ef5350] border-b-[#ef5350] font-medium'
                : 'text-[#c62828] border-b-[#c62828] font-medium'
              : isDarkMode
                ? 'text-[#d1d1d1] border-b-transparent hover:text-white hover:bg-[rgba(255,255,255,0.1)]'
                : 'text-[#666] border-b-transparent hover:text-[#333] hover:bg-[#f5f5f5]'
          }`}
          onClick={() => setFilter('all')}
        >
          All Journeys ({journeys.length})
        </button>
        <button
          className={`py-3 px-6 bg-none border-none border-b-[3px] cursor-pointer text-base transition-all duration-300 ${
            filter === 'in-progress'
              ? isDarkMode
                ? 'text-[#ef5350] border-b-[#ef5350] font-medium'
                : 'text-[#c62828] border-b-[#c62828] font-medium'
              : isDarkMode
                ? 'text-[#d1d1d1] border-b-transparent hover:text-white hover:bg-[rgba(255,255,255,0.1)]'
                : 'text-[#666] border-b-transparent hover:text-[#333] hover:bg-[#f5f5f5]'
          }`}
          onClick={() => setFilter('in-progress')}
        >
          In Progress ({journeys.filter(j => !j.journey.isCompleted).length})
        </button>
        <button
          className={`py-3 px-6 bg-none border-none border-b-[3px] cursor-pointer text-base transition-all duration-300 ${
            filter === 'completed'
              ? isDarkMode
                ? 'text-[#ef5350] border-b-[#ef5350] font-medium'
                : 'text-[#c62828] border-b-[#c62828] font-medium'
              : isDarkMode
                ? 'text-[#d1d1d1] border-b-transparent hover:text-white hover:bg-[rgba(255,255,255,0.1)]'
                : 'text-[#666] border-b-transparent hover:text-[#333] hover:bg-[#f5f5f5]'
          }`}
          onClick={() => setFilter('completed')}
        >
          Completed ({journeys.filter(j => j.journey.isCompleted).length})
        </button>
      </div>

      {/* Template Filter and View Toggle */}
      <div className="flex justify-between items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <label 
            htmlFor="template-filter" 
            className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}
          >
            Filter By:
          </label>
          <select 
            id="template-filter"
            className={`py-2 px-4 rounded-lg border-2 text-base transition-all duration-300 cursor-pointer ${
              isDarkMode
                ? 'bg-[#2a2a2a] text-white border-[rgba(255,255,255,0.2)] hover:border-[#ef5350] focus:border-[#ef5350] focus:shadow-[0_0_0_3px_rgba(239,83,80,0.2)]'
                : 'bg-white text-[#333] border-[#e0e0e0] hover:border-[#c62828] focus:border-[#c62828] focus:shadow-[0_0_0_3px_rgba(198,40,40,0.1)]'
            } focus:outline-none`}
            value={selectedTemplate} 
            onChange={(e) => setSelectedTemplate(e.target.value)}
          >
            <option value="">All Templates</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center">
          <button 
            type="button" 
            className={`py-[0.6rem] px-5 text-white border-none rounded-lg text-[0.9rem] font-medium cursor-pointer transition-all duration-300 ${
              isDarkMode
                ? 'bg-gradient-to-br from-[#ef5350] to-[#c62828] shadow-[0_2px_4px_rgba(239,83,80,0.2)] hover:bg-gradient-to-br hover:from-[#f44336] hover:to-[#b71c1c] hover:-translate-y-[1px] hover:shadow-[0_4px_8px_rgba(239,83,80,0.3)] active:scale-[0.98]'
                : 'bg-gradient-to-br from-[#a20021] to-[#710117] shadow-[0_2px_4px_rgba(162,0,33,0.2)] hover:bg-gradient-to-br hover:from-[#8a001c] hover:to-[#5f0114] hover:-translate-y-[1px] hover:shadow-[0_4px_8px_rgba(162,0,33,0.3)] active:scale-[0.98]'
            }`}
            onClick={() => setIsListView(v => !v)}
          >
            {isListView ? "Card View" : "List View"}
          </button>
        </div>
      </div>

      {/* Journey List */}
      <div>
        {loading ? (
          <div className="text-center py-16 px-8">
            <p className={isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}>Loading journeys...</p>
          </div>
        ) : filteredJourneys.length === 0 ? (
          <div className="text-center py-16 px-8">
            <h3 className={`text-2xl mb-2 ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
              No trace found
            </h3>
            <p className={isDarkMode ? 'text-[#888]' : 'text-[#999]'}>
              Start tracking your documents by clicking "Start Trace" in the Saved Documents page.
            </p>
          </div>
        ) : isListView ? (
          <div className={`mt-6 overflow-x-auto rounded-[10px] ${
            isDarkMode 
              ? 'shadow-[0_2px_8px_rgba(0,0,0,0.3)]' 
              : 'shadow-[0_2px_8px_rgba(0,0,0,0.1)]'
          }`}>
            <table className={`w-full border-collapse ${isDarkMode ? 'bg-[#2a2a2a]' : 'bg-white'}`}>
              <thead className={`text-white ${
                isDarkMode 
                  ? 'bg-gradient-to-br from-[#ef5350] to-[#c62828]' 
                  : 'bg-gradient-to-br from-[#a20021] to-[#710117]'
              }`}>
                <tr>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Document Name
                  </th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Status
                  </th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Started
                  </th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Last Updated
                  </th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Steps
                  </th>
                  <th className={`p-4 text-left font-semibold text-[0.95rem] ${
                    isDarkMode ? 'border-b-2 border-[#b71c1c]' : 'border-b-2 border-[#8a001c]'
                  }`}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredJourneys.map((journey) => {
                  const displayName = getJourneyName(journey);
                  return (
                    <tr 
                      key={journey.journeyId}
                      className={`transition-colors duration-200 ${
                        isDarkMode
                          ? 'border-b border-[rgba(255,255,255,0.1)] hover:bg-[rgba(255,255,255,0.05)]'
                          : 'border-b border-[#e0e0e0] hover:bg-[#fff5f5]'
                      }`}
                    >
                      <td className={`p-4 text-[0.9rem] font-medium ${
                        isDarkMode ? 'text-white' : 'text-[#222]'
                      }`}>
                        {displayName}
                      </td>
                      <td className="p-4 text-[0.9rem]">
                        <span className={`py-1 px-3 rounded-[20px] text-[0.875rem] font-medium ${
                          journey.journey.isCompleted
                            ? isDarkMode
                              ? 'bg-[rgba(244,67,54,0.2)] text-[#6bef50]'
                              : 'bg-[#ffebee] text-[#91ff00]'
                            : isDarkMode
                              ? 'bg-[rgba(198,40,40,0.2)] text-[#ef5350]'
                              : 'bg-[#ffebee] text-[#c62828]'
                        }`}>
                          {journey.journey.isCompleted ? '✅ Completed' : '🚀 In Progress'}
                        </span>
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {formatDate(journey.journey.dateStarted)}
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {formatDate(journey.journey.lastUpdated)}
                      </td>
                      <td className={`p-4 text-[0.9rem] ${isDarkMode ? 'text-[#e0e0e0]' : 'text-[#333]'}`}>
                        {journey.journey.steps?.length || 0}
                      </td>
                      <td className="p-4">
                        <button 
                          className={`py-2 px-4 text-white border-none rounded-md text-[0.85rem] cursor-pointer transition-all duration-200 ${
                            isDarkMode
                              ? 'bg-gradient-to-br from-[#ef5350] to-[#c62828] hover:bg-gradient-to-br hover:from-[#f44336] hover:to-[#b71c1c] hover:-translate-y-[1px]'
                              : 'bg-gradient-to-br from-[#a20021] to-[#710117] hover:bg-gradient-to-br hover:from-[#8a001c] hover:to-[#5f0114] hover:-translate-y-[1px]'
                          }`}
                          onClick={() => handleJourneyClick(journey)}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(400px,1fr))] gap-6 mt-5">
            {filteredJourneys.map((journey) => {
              const displayName = getJourneyName(journey);
              console.log(`🎨 JourneyList RENDERING - journeyId: ${journey.journeyId}, displayName: "${displayName}", journey.data:`, journey.data);
              return (
              <div 
                key={journey.journeyId} 
                className={`rounded-lg cursor-pointer py-5 px-6 border transition-all duration-300 flex flex-col justify-between ${
                  isDarkMode
                    ? 'bg-[#333] border-[rgba(255,255,255,0.2)] shadow-[0_2px_4px_rgba(0,0,0,0.3)] hover:shadow-[0_4px_12px_rgba(239,83,80,0.3)] hover:-translate-y-[2px] hover:border-[#ef5350]'
                    : 'bg-white border-[#f77272] shadow-[0_2px_4px_rgba(0,0,0,0.05)] hover:-translate-y-[2px] hover:border-[#c62828]'
                }`}
                onClick={() => handleJourneyClick(journey)}
              >
                <div className={`flex justify-between items-center flex-wrap gap-4 mb-6 pb-4 border-b ${
                  isDarkMode ? 'border-[rgba(255,255,255,0.2)]' : 'border-[#e0e0e0]'
                }`}>
                  <h3 className={`text-xl m-0 overflow-hidden text-ellipsis whitespace-nowrap ${
                    isDarkMode ? 'text-white' : 'text-[#333]'
                  }`}>
                    {displayName}
                  </h3>
                  <span className={`py-1 px-3 rounded-[20px] text-[0.875rem] font-medium ${
                    journey.journey.isCompleted
                      ? isDarkMode
                        ? 'bg-[rgba(244,67,54,0.2)] text-[#6bef50]'
                        : 'bg-[#ffebee] text-[#91ff00]'
                      : isDarkMode
                        ? 'bg-[rgba(198,40,40,0.2)] text-[#ef5350]'
                        : 'bg-[#ffebee] text-[#c62828]'
                  }`}>
                    {journey.journey.isCompleted ? '✅ Completed' : '🚀 In Progress'}
                  </span>
                </div>
                <div className="mb-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center text-[0.875rem]">
                      <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                        Started:
                      </span>
                      <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                        {formatDate(journey.journey.dateStarted)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[0.875rem]">
                      <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                        Last Updated:
                      </span>
                      <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                        {formatDate(journey.journey.lastUpdated)}
                      </span>
                    </div>
                    {journey.journey.dateCompleted && (
                      <div className="flex justify-between items-center text-[0.875rem]">
                        <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                          Completed:
                        </span>
                        <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                          {formatDate(journey.journey.dateCompleted)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-[0.875rem]">
                      <span className={`font-medium ${isDarkMode ? 'text-[#d1d1d1]' : 'text-[#666]'}`}>
                        Steps:
                      </span>
                      <span className={isDarkMode ? 'text-white' : 'text-[#333]'}>
                        {journey.journey.steps?.length || 0}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <button className={`bg-none border-none font-medium cursor-pointer py-2 px-0 transition-colors duration-300 ${
                    isDarkMode
                      ? 'text-[#ef5350] hover:text-[#e57373]'
                      : 'text-[#c62828] hover:text-[#b71c1c]'
                  }`}>
                    View Details →
                  </button>
                </div>
              </div>
            );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default JourneyList;
