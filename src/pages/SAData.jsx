import '../App.css';
import '../css/DataPage.css'
import '../css/TemplateForm.css'
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import { useState, useEffect } from "react";

import TemplateForm from '../components/TemplateForm'
import TemplateFilters from '../components/TemplateFilters'
import templateAPI from '../services/templateAPI'
import apiService from '../services/apiService'
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { FaBars } from 'react-icons/fa';
import { SORT_OPTIONS, applyFiltersAndSort } from '../utils/templateFilters';

function SAData(){
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [sidebarVisible, setSidebarVisible] = useState(window.innerWidth > 767);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [activeTemplates, setActiveTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templatesError, setTemplatesError] = useState('');
  const [activeInner, setActiveInner] = useState(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const [documentCategories, setDocumentCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true); 
  const [sortOption, setSortOption] = useState(SORT_OPTIONS.NAME_ASC);
  const [filters, setFilters] = useState({
    searchTerm: '',
    category: '',
    status: 'all',
    hasTableGroups: null,
    minPlaceholders: undefined,
    maxPlaceholders: undefined
  });

  // Responsive sidebar: show/hide on < 767px
  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
      if (window.innerWidth <= 767) {
        setSidebarVisible(false);
      } else {
        setSidebarVisible(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load document categories
  useEffect(() => {
    const loadCategories = async () => {
      try {
        setLoadingCategories(true);
        const response = await apiService.getCategories();
        if (response.data && Array.isArray(response.data)) {
          setDocumentCategories(response.data);
        }
      } catch (error) {
        console.error('Error loading categories:', error);
      } finally {
        setLoadingCategories(false);
      }
    };
    loadCategories();
  }, []);

  // Load active templates when user is available
  useEffect(() => {
    if (user) {
      loadActiveTemplates();
    }
  }, [user]);

  

  const loadActiveTemplates = async () => {
    try {
      console.log('🚀 DataPage: Starting loadActiveTemplates()');
      setLoadingTemplates(true);
      setTemplatesError('');
      
      console.log('📡 DataPage: Calling templateAPI.getActiveTemplates()');
      const response = await templateAPI.getActiveTemplates();
      console.log('📡 DataPage: API response received');
      console.log('📊 DataPage: Response success:', response.success);
      console.log('📊 DataPage: Response data length:', response.data ? response.data.length : 'NO DATA');
      console.log('📋 DataPage: Active templates from API:', response.data);
      
      if (!response.data || !Array.isArray(response.data)) {
        console.error('❌ DataPage: Invalid response data structure');
        throw new Error('Invalid response from server');
      }
      
      // Filter templates that have input placeholders
      console.log('🔍 DataPage: Starting configuration filtering...');
      const configuredTemplates = response.data.filter(template => {
        console.log(`\n📄 DataPage: Checking template "${template.name}" (ID: ${template.id}):`);
        console.log(`   hasPlaceholders: ${!!template.placeholders}`);
        console.log(`   placeholdersType: ${typeof template.placeholders}`);
        
        // NEW STRUCTURE: Check if placeholders is an object (map)
        if (template.placeholders && typeof template.placeholders === 'object') {
          // Count input placeholders
          const inputPlaceholders = Object.keys(template.placeholders).filter(
            key => template.placeholders[key].type === 'input'
          );
          
          console.log(`   inputPlaceholderCount: ${inputPlaceholders.length}`);
          console.log(`   Result: ${inputPlaceholders.length > 0 ? 'PASS' : 'FAIL'}`);
          
          return inputPlaceholders.length > 0;
        }
        
        console.log(`   Result: FAIL (no valid placeholders)`);
        return false;
      });
      
      console.log(`✅ DataPage: Configuration filtering complete. ${configuredTemplates.length} templates passed`);
      
      setActiveTemplates(configuredTemplates);
      if (configuredTemplates.length > 0) {
        console.log('🎯 DataPage: Setting first template as selected:', configuredTemplates[0].name);
        // Set the first active template as selected by default
        setSelectedTemplate(configuredTemplates[0]);
        setActiveInner(configuredTemplates[0].id);
      } else {
        console.log('⚠️ DataPage: No configured templates found, setting no-templates state');
        setActiveInner('no-templates'); // A special state for no templates
      }
    } catch (error) {
      console.error('❌ DataPage: Error loading active templates:', error);
      console.error('❌ DataPage: Error name:', error.name);
      console.error('❌ DataPage: Error message:', error.message);
      console.error('❌ DataPage: Error stack:', error.stack);
      setTemplatesError('Failed to load templates: ' + error.message);
      setActiveInner('error-loading-templates'); // Special state for error
    } finally {
      console.log('🏁 DataPage: loadActiveTemplates() completed');
      setLoadingTemplates(false);
    }
  };


  // Handle template selection from sidebar
  const handleTemplateSelect = (template) => {
    setSelectedTemplate(template);
    setActiveInner(template.id);
  };

  // Handle filters change
  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  // Handle sort change
  const handleSortChange = (newSortOption) => {
    setSortOption(newSortOption);
  };

  // Get filtered and sorted templates
  const getFilteredAndSortedTemplates = () => {
    return applyFiltersAndSort(activeTemplates, filters, sortOption);
  };

  // Render right-side content based on activeInner
  const renderContent = () => {
    if (loadingTemplates) {
      return <div className="loading-message">Loading templates...</div>;
    }
    if (templatesError) {
      return <div className="error-message">{templatesError}</div>;
    }
    if (activeInner === 'no-templates') {
      return <div className="info-message datapage">No active templates available. Please contact your administrator.</div>;
    }
    if (selectedTemplate && activeInner === selectedTemplate.id) {
      return <TemplateForm template={selectedTemplate} />;
    }
    // Fallback if activeInner is not a template ID or selectedTemplate is null
    return <div className="info-message datapage">Select a template from the sidebar to begin filling out a document.</div>;
  };

  return(
    <>
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className="data-main-content">
            {/* Show/hide sidebar button for <=767px */}
            <button
              className="sidebar-toggle-btn"
              aria-label={sidebarVisible ? "Hide sidebar" : "Show sidebar"}
              onClick={() => setSidebarVisible(v => !v)}
              style={{
                display: 'block',
                position: 'absolute',
                left: sidebarVisible ? (windowWidth <= 767 ? 270 : 280) : 10,
                top: 10,
                zIndex: 1001,
                background: isDarkMode ? 'rgba(20,20,20,0.85)' : 'rgba(255, 255, 255, 0.9)',
                border: isDarkMode ? '1px solid #333' : '1px solid #ddd',
                borderRadius: '6px',
                fontSize: 18,
                cursor: 'pointer',
                color: isDarkMode ? '#fff' : '#333',
                padding: '8px 10px',
                boxShadow: isDarkMode ? '0 2px 6px rgba(0,0,0,0.6)' : '0 2px 4px rgba(0,0,0,0.1)',
                transition: 'all 0.3s ease'
              }}
            >
              <FaBars />
            </button>
            {/* Sidebar: show/hide based on sidebarVisible */}
            <div
              className={`data-sidebar ${sidebarVisible ? 'block' : 'hidden'} ${
                windowWidth <= 767
                  ? 'absolute z-[1000] h-screen left-0 top-0'
                  : 'relative h-auto'
              } ${sidebarVisible && windowWidth <= 767 ? 'shadow-[2px_0_8px_rgba(0,0,0,0.15)]' : ''} min-w-0 ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'} overflow-y-auto`}
            >
              <div className="flex p-[1em] shadow-[0_3px_5px_rgba(0,0,0,0.1)] rounded-t-[10px] border-b-2 border-b-black/10 bg-[linear-gradient(-35deg,_#710117,_#a20021)]">
                <h1 className='text-[#fff] text-[1.2rem] font-[450]'>Templates</h1>
              </div>  
              <div className={`rounded-t-[10px] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#f8f9fa]'}`}>
                {/* Template Filters Component */}
                <div style={{ padding: '1rem' }}>
                  <TemplateFilters
                    onFilterChange={handleFilterChange}
                    onSortChange={handleSortChange}
                    sortOption={sortOption}
                    documentCategories={documentCategories}
                    loadingCategories={loadingCategories}
                  />
                </div>
                {/* Active templates list */}
                <ul className={`flex flex-col gap-[0.4em] list-none p-0 m-0 overflow-y-auto max-h-[400px] mt-[1.5rem] shadow-[0_0_5px_rgba(0,0,0,0.2)] ${isDarkMode ? 'bg-[#1a1a1a] border border-[#333]' : 'bg-white border border-gray-200'}`}>
                  
                  {loadingTemplates ? (
                    <li className="loading-item">Loading templates...</li>
                  ) : templatesError ? (
                    <li className="error-item">Error: {templatesError}</li>
                  ) : getFilteredAndSortedTemplates().length === 0 ? (
                    <li className="info-item datapage">No templates found</li>
                  ) : (
                    getFilteredAndSortedTemplates().map(template => (
                      <li
                        key={template.id}
                        className={`flex items-center justify-start py-[1em] px-[1.2em] text-[0.95rem] font-[500] cursor-pointer transition-all duration-200 ease-in-out ${isDarkMode ? 'text-gray-200 bg-[#282828]' : 'text-[#495057] bg-white'} ${
                          activeInner === template.id
                            ? (isDarkMode ? 'bg-[#333] text-white border-l-8 border-solid border-[#5b1010]' : 'bg-[#ddc3c3] text-[rgb(117,4,4)] border-l-8 border-solid border-[rgb(112,14,14)]')
                            : ''
                        } ${isDarkMode ? 'hover:bg-[#333]' : 'hover:bg-[#f5f5f5]'}`}
                        onClick={() => handleTemplateSelect(template)}
                      >
                        📄 {template.name}
                      </li>
                    ))
                  )}
                </ul>
              </div> 
            </div>
            <div 
              className={`${isDarkMode ? 'bg-[#0d0d0d] text-gray-100' : 'bg-white text-gray-800'} flex-1 rounded-t-[10px]`}>
              {renderContent()}
            </div>  
          </div>
        </div>
      </div>
    </>
  )
}

export default SAData