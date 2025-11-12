import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import documentAPI from '../services/documentAPI';
import DocumentSubmissionModal from './DocumentSubmissionModal';
import DynamicTableField from './DynamicTableField'
import { getApiBaseUrl } from '../utils/apiConfig';;
import '../css/TemplateForm.css';

function TemplateForm({ template, onSubmissionModalChange }) {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Notify parent component when submission modal opens/closes
  useEffect(() => {
    if (onSubmissionModalChange) {
      onSubmissionModalChange(showSubmissionModal);
    }
  }, [showSubmissionModal, onSubmissionModalChange]);

  // Initialize form data based on template configuration or placeholders
  useEffect(() => {
    if (!template) return;

    const initialData = {};

    console.log('🔧 Initializing form data from template:', template);
    console.log('📋 Template placeholders:', template.placeholders);
    console.log('📊 Template tableGroups:', template.tableGroups);

    // Build a set of all field names that are part of table groups
    const tableGroupFieldNames = new Set();
    if (template.tableGroups && typeof template.tableGroups === 'object') {
      Object.values(template.tableGroups).forEach(group => {
        group.fields.forEach(field => {
          tableGroupFieldNames.add(field.name);
        });
      });
    }
    console.log('🔴 Fields that are part of table groups:', Array.from(tableGroupFieldNames));

    // NEW STRUCTURE: Placeholders is now a MAP (object) instead of nested arrays
    if (template.placeholders && typeof template.placeholders === 'object') {
      
      // Iterate through all placeholders
      Object.keys(template.placeholders).forEach(placeholderName => {
        const placeholder = template.placeholders[placeholderName];
        console.log(`  Field: ${placeholderName}`, placeholder);
        
        // Check if this field is part of a table group
        if (tableGroupFieldNames.has(placeholderName)) {
          console.log(`    ⏭️ Skipped (part of table group)`);
          return;
        }
        
        // Only initialize input type placeholders
        if (placeholder.type === 'input') {
          initialData[placeholderName] = '';
          console.log(`    ✅ Added to form data (type: ${placeholder.dataType}, required: ${placeholder.isRequired})`);
        } else {
          console.log(`    ⏭️ Skipped (type: ${placeholder.type})`);
        }
      });
      
      // Initialize table group fields as empty arrays
      if (template.tableGroups && typeof template.tableGroups === 'object') {
        Object.keys(template.tableGroups).forEach(groupName => {
          initialData[groupName] = [];
          console.log(`    ✅ Added table group to form data: ${groupName}`);
        });
      }
      
      console.log('📋 Final form data structure:', JSON.stringify(initialData, null, 2));
    } else {
      console.warn('⚠️ Template placeholders not found or invalid structure');
    }

    setFormData(initialData);
  }, [template]);

  const handleInputChange = (fieldName, value) => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setError('You must be logged in to submit this form');
      return;
    }

    // Store form data and show submission modal
    setPendingSubmission({
      templateId: template.id,
      templateName: template.name,
      templateVersion: template.version || 1,
      formData: formData,
      submittedAt: new Date().toISOString(),
      submittedBy: user.uid,
      title: `${template.name} - ${new Date().toLocaleDateString()}`,
      description: `Document generated from template "${template.name}" on ${new Date().toLocaleDateString()}`,
      templatePlaceholders: template.placeholders,
      templateFormBuilder: template.formBuilder
    });
    
    setShowSubmissionModal(true);
  };

  const handleModalSubmit = async (options) => {
    try {
      setLoading(true);
      setError('');
      setSuccess('');
      setShowSubmissionModal(false);

      // Create comprehensive document data
      const documentData = {
        ...pendingSubmission,
        taggedUsers: options.taggedUsers || []
      };

      // Save document using template-specific document type
      const documentType = `TEMPLATE_${template.id}`;
      const savedDoc = await documentAPI.saveDocument(documentType, documentData);
      
      console.log('✅ Document saved:', savedDoc);
      console.log('📋 Document ID:', savedDoc.document.id);
      console.log('🔧 Options:', options);

      // If tracking or journey will be started, set status to 'finalized' first
      if (options.startTracking || options.startJourney) {
        console.log('🔄 Setting document status to finalized before starting tracking/journey...');
        
        try {
          const token = await user.getIdToken();
          const updateResponse = await fetch(`${getApiBaseUrl()}/api/documents/${savedDoc.document.id}`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              status: 'finalized'
            })
          });

          if (updateResponse.ok) {
            console.log('✅ Document status updated to finalized');
          } else {
            const errorData = await updateResponse.json();
            console.error('❌ Failed to update document status:', errorData);
          }
        } catch (statusError) {
          console.error('❌ Error updating document status:', statusError);
          // Continue anyway - don't fail the whole process
        }

        // Add a delay to ensure document is fully saved before starting tracking/journey
        console.log('⏳ Waiting 500ms before starting tracking/journey...');
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // If user wants to tag users, do that now
      if (options.taggedUsers && options.taggedUsers.length > 0) {
        try {
          await documentAPI.tagUsers(savedDoc.document.id, options.taggedUsers);
          console.log('✅ Users tagged successfully');
        } catch (tagError) {
          console.error('❌ Error tagging users:', tagError);
          // Don't fail the whole submission if tagging fails
        }
      }

      // Start tracking if requested
      if (options.startTracking) {
        console.log('🚀 Starting tracking for document:', savedDoc.document.id);
        try {
          const token = await user.getIdToken();
          const response = await fetch(`${getApiBaseUrl()}/api/documents/${savedDoc.document.id}/start-tracking`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              trackingData: {
                status: 'pending',
                startedAt: new Date().toISOString()
              }
            })
          });

          if (response.ok) {
            console.log('✅ Tracking started successfully');
          } else {
            const errorData = await response.json();
            console.error('❌ Tracking failed:', errorData);
          }
        } catch (trackError) {
          console.error('❌ Error starting tracking:', trackError);
        }
      }

      // Start journey if requested
      if (options.startJourney) {
        console.log('🚀 Starting journey for document:', savedDoc.document.id);
        try {
          const token = await user.getIdToken();
          const response = await fetch(`${getApiBaseUrl()}/api/journey/start`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              documentId: savedDoc.document.id
            })
          });

          if (response.ok) {
            console.log('✅ Journey started successfully');
          } else {
            const errorData = await response.json();
            console.error('❌ Journey failed:', errorData);
          }
        } catch (journeyError) {
          console.error('❌ Error starting journey:', journeyError);
        }
      }

      let successMessage = '✅ Form submitted successfully! Your document has been saved.';
      if (options.taggedUsers && options.taggedUsers.length > 0) {
        successMessage += ` ${options.taggedUsers.length} user(s) tagged.`;
      }
      if (options.startTracking) {
        successMessage += ' Tracking started.';
      }
      if (options.startJourney) {
        successMessage += ' Journey started.';
      }

      // Show toast notification
      setToastMessage(successMessage);
      setShowToast(true);
      
      // Hide toast after 4 seconds
      setTimeout(() => {
        setShowToast(false);
      }, 4000);

      console.log('✅ Template form submitted successfully with options:', options);
      
      // Clear form data after successful submission
      setTimeout(() => {
        setPendingSubmission(null);
        // Reset form to initial state
        const initialData = {};
        
        // Build a set of table group field names
        const tableGroupFieldNames = new Set();
        if (template.tableGroups && typeof template.tableGroups === 'object') {
          Object.values(template.tableGroups).forEach(group => {
            group.fields.forEach(field => {
              tableGroupFieldNames.add(field.name);
            });
          });
        }
        
        if (template.placeholders && typeof template.placeholders === 'object') {
          Object.keys(template.placeholders).forEach(placeholderName => {
            const placeholder = template.placeholders[placeholderName];
            
            // Skip table group fields
            if (tableGroupFieldNames.has(placeholderName)) {
              return;
            }
            
            if (placeholder.type === 'input') {
              initialData[placeholderName] = '';
            }
          });
          
          // Initialize table group fields as empty arrays
          if (template.tableGroups && typeof template.tableGroups === 'object') {
            Object.keys(template.tableGroups).forEach(groupName => {
              initialData[groupName] = [];
            });
          }
        }
        setFormData(initialData);
      }, 1000);
      
    } catch (error) {
      console.error('❌ Error submitting template form:', error);
      setError('Failed to submit form: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = () => {
    setShowSubmissionModal(false);
    setPendingSubmission(null);
  };

  const handleReset = () => {
    // Reset form to initial state
    const initialData = {};
    
    // Build a set of all field names that are part of table groups
    const tableGroupFieldNames = new Set();
    if (template.tableGroups && typeof template.tableGroups === 'object') {
      Object.values(template.tableGroups).forEach(group => {
        group.fields.forEach(field => {
          tableGroupFieldNames.add(field.name);
        });
      });
    }
    
    if (template.placeholders && typeof template.placeholders === 'object') {
      Object.keys(template.placeholders).forEach(placeholderName => {
        const placeholder = template.placeholders[placeholderName];
        
        // Skip table group fields
        if (tableGroupFieldNames.has(placeholderName)) {
          return;
        }
        
        if (placeholder.type === 'input') {
          initialData[placeholderName] = '';
        }
      });
      
      // Reset table group fields to empty arrays
      if (template.tableGroups && typeof template.tableGroups === 'object') {
        Object.keys(template.tableGroups).forEach(groupName => {
          initialData[groupName] = [];
        });
      }
    }
    setFormData(initialData);
    setError('');
    
    // Show toast notification
    setToastMessage('🔄 Form reset successfully');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
    
    console.log('✅ Form reset to initial state');
  };

  const handleDownload = async () => {
    if (!user || !template) {
      setError('Cannot download template');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      console.log('📥 Downloading filled document with form data...');
      console.log('📊 Full form data structure:');
      console.table(formData);
      
      // Detailed logging of table group data
      if (template.tableGroups) {
        Object.keys(template.tableGroups).forEach(groupName => {
          const tableData = formData[groupName];
          console.log(`\n📋 Table group "${groupName}":`, {
            type: typeof tableData,
            isArray: Array.isArray(tableData),
            length: Array.isArray(tableData) ? tableData.length : 'N/A',
            data: tableData,
            structured: JSON.stringify(tableData, null, 2)
          });
        });
      }
      
      const token = await user.getIdToken();
      const response = await fetch(
        `${getApiBaseUrl()}/api/templates/${template.id}/generate-filled-docx`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ formData })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to download filled template');
      }

      // Get the blob from response
      const blob = await response.blob();
      
      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${template.name}_filled.docx`;
      document.body.appendChild(a);
      a.click();
      
      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      console.log('✅ Filled template downloaded successfully');
      
      // Show toast notification
      setToastMessage('✅ Filled template downloaded successfully!');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
      
    } catch (error) {
      console.error('❌ Error downloading filled template:', error);
      setError('Failed to download filled template: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderField = (placeholderName, placeholderConfig) => {
    const value = formData[placeholderName] || '';
    
    // Get the data type from the placeholder configuration
    const dataType = placeholderConfig.dataType || 'text';
    const isRequired = placeholderConfig.isRequired !== undefined ? placeholderConfig.isRequired : true;
    const options = placeholderConfig.options || [];
    const label = placeholderConfig.label || placeholderName;

    switch (dataType) {
      case 'text':
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black/20 text-black'}`}
            placeholder={`Enter ${label}`}
            required={isRequired}
          />
        );
      
      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black/20 text-black'}`}
            placeholder={`Enter ${label}`}
            required={isRequired}
            rows={4}
          />
        );
      
      case 'number':
        return (
          <input
            type="number"
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black/20 text-black'}`}
            placeholder={`Enter ${label}`}
            required={isRequired}
          />
        );
      
      case 'email':
        return (
          <input
            type="email"
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black/20 text-black'}`}
            placeholder={`Enter ${label}`}
            required={isRequired}
          />
        );
      
      case 'date':
        return (
          <input
            type="date"
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white [color-scheme:dark]' : 'bg-white border-black/20 text-black'}`}
            required={isRequired}
            style={isDarkMode ? { colorScheme: 'dark' } : {}}
          />
        );
      
      case 'daterange':
        const dateRangeValue = value || { start: '', end: '' };
        const startDate = typeof dateRangeValue === 'object' ? dateRangeValue.start : '';
        const endDate = typeof dateRangeValue === 'object' ? dateRangeValue.end : '';
        return (
          <div className="date-range-inputs">
            <div className="date-range-field">
              <label className={`date-range-label ${isDarkMode ? 'text-gray-300' : ''}`}>From:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleInputChange(placeholderName, { start: e.target.value, end: endDate })}
                className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white [color-scheme:dark]' : 'bg-white border-black/20 text-black'}`}
                required={isRequired}
                style={isDarkMode ? { colorScheme: 'dark' } : {}}
              />
            </div>
            <div className="date-range-field">
              <label className={`date-range-label ${isDarkMode ? 'text-gray-300' : ''}`}>To:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => handleInputChange(placeholderName, { start: startDate, end: e.target.value })}
                className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white [color-scheme:dark]' : 'bg-white border-black/20 text-black'}`}
                required={isRequired}
                style={isDarkMode ? { colorScheme: 'dark' } : {}}
              />
            </div>
          </div>
        );
      
      case 'dropdown':
        return (
          <select
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white [color-scheme:dark]' : 'bg-white border-black/20 text-black'}`}
            required={isRequired}
            style={isDarkMode ? { colorScheme: 'dark' } : {}}
          >
            <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e', color: 'white' } : {}}>Select an option</option>
            {options && options.map((option, index) => (
              <option key={index} value={option} style={isDarkMode ? { backgroundColor: '#1e1e1e', color: 'white' } : {}}>
                {option}
              </option>
            ))}
          </select>
        );
      
      default:
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => handleInputChange(placeholderName, e.target.value)}
            className={`py-[0.9em] px-[1em] outline-none border border-solid rounded-[6px] text-[14px] transition-all duration-200 ease w-full hover:!border-[#d08e00] focus:!border-[#d08e00] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black/20 text-black'}`}
            placeholder={`Enter ${label}`}
            required={isRequired}
          />
        );
    }
  };

  const renderFormBuilderCategories = () => {
    if (!template.formBuilder || !template.formBuilder.categories || template.formBuilder.categories.length === 0) {
      return null;
    }

    return template.formBuilder.categories.map((category, categoryIndex) => (
      <div key={categoryIndex} className={`mb-[30px] rounded-[8px] p-[1.5em] border border-solid ${isDarkMode ? 'border-gray-600 bg-[#1a1a1a]' : 'border-[#b14141] bg-[#ebc5c53c]'}`}>
        <h3 className={`text-[1.3rem] font-[600] flex rounded-[10px] p-[1em] pl-[1.3em] bg-[#ffae00] border-b-[1px] border-b-[#d1d5db] border-solid ${isDarkMode ? 'text-[#111]' : 'text-[#222]'}`}>{category.name}</h3>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-[1em] p-[20px]">
          {category.fields && category.fields.map((placeholderName, fieldIndex) => {
            // Normalize field name (remove "input." prefix if present)
            const normalizedFieldName = placeholderName.replace(/^input\./, '');
            
            // Check if this field is part of a table group
            const tableGroup = template.tableGroups && Object.values(template.tableGroups).find(group => 
              group.fields.some(f => f.name === normalizedFieldName || f.name === placeholderName)
            );
            
            // If part of a table group, skip (will be rendered as table later)
            if (tableGroup) {
              return null;
            }
            
            // Try to find placeholder config with normalized name, fallback to original
            let placeholderConfig = template.placeholders[normalizedFieldName] || template.placeholders[placeholderName];
            
            // Skip if placeholder config doesn't exist
            if (!placeholderConfig) {
              console.warn(`Placeholder config not found for: ${placeholderName} (normalized: ${normalizedFieldName})`);
              return null;
            }
            
            // Only render input type placeholders
            if (placeholderConfig.type !== 'input') {
              console.log(`Skipping non-input placeholder: ${placeholderName} (type: ${placeholderConfig.type})`);
              return null;
            }

            const label = placeholderConfig.label || normalizedFieldName;

            return (
              <div key={fieldIndex} className="flex flex-col gap-[8px] mt-[1em]">
                <label className={`text-[0.9rem] font-[600] flex pl-[0.5em] items-center gap-[4px] transition-all duration-0.2s ease ${isDarkMode ? 'text-gray-300' : 'text-[#374151]'}`}>
                  {label}
                  {placeholderConfig.isRequired && <span className="required">*</span>}
                </label>
                {renderField(normalizedFieldName, placeholderConfig)}
              </div>
            );
          })}
        </div>
        
        {/* Render table groups for this category */}
        {template.tableGroups && Object.values(template.tableGroups).map((tableGroup, tblIdx) => {
          // Check if any field from this table group is in this category
          const hasTableInCategory = category.fields && category.fields.some(fieldName => {
            const normalized = fieldName.replace(/^input\./, '');
            return tableGroup.fields.some(f => f.name === normalized || f.name === fieldName);
          });
          
          if (!hasTableInCategory) {
            return null;
          }
          
          return (
            <div key={`table-${tblIdx}`} className="p-[20px]">
              <DynamicTableField
                groupName={tableGroup.groupName}
                fields={tableGroup.fields}
                value={formData[tableGroup.groupName] || []}
                onChange={(rows) => handleInputChange(tableGroup.groupName, rows)}
                minRows={tableGroup.minRows || 1}
                maxRows={tableGroup.maxRows || 10}
                isRequired={false}
              />
            </div>
          );
        })}
      </div>
    ));
  };

  // Auto-generate fields from placeholders when no categories are configured
  const renderAutoGeneratedFields = () => {
    if (!template.placeholders) {
      return (
        <div className="info-message">
          No input fields found in this template.
        </div>
      );
    }

    // Build a set of all field names that are part of table groups
    const tableGroupFieldNames = new Set();
    if (template.tableGroups && typeof template.tableGroups === 'object') {
      Object.values(template.tableGroups).forEach(group => {
        group.fields.forEach(field => {
          tableGroupFieldNames.add(field.name);
        });
      });
    }

    // Get all input placeholders from the map
    const inputPlaceholders = Object.keys(template.placeholders).filter(
      key => template.placeholders[key].type === 'input'
    );

    // Filter out fields that are part of table groups
    const regularInputFields = inputPlaceholders.filter(key => {
      return !tableGroupFieldNames.has(key);
    });

    if (regularInputFields.length === 0 && (!template.tableGroups || Object.keys(template.tableGroups).length === 0)) {
      return (
        <div className="info-message">
          No input fields found in this template.
        </div>
      );
    }

    // Format field name for display (camelCase or snake_case to Title Case)
    const formatFieldName = (fieldName) => {
      return fieldName
        .replace(/([A-Z])/g, ' $1') // camelCase
        .replace(/_/g, ' ') // snake_case
        .replace(/\b\w/g, char => char.toUpperCase()) // Title Case
        .trim();
    };

    return (
      <div className={`mb-[30px] rounded-[8px] p-[1.5em] border border-solid ${isDarkMode ? 'border-gray-600 bg-[#1a1a1a]' : 'border-[#b14141] bg-[#ebc5c53c]'}`}>
        <h3 className={`text-[1.3rem] font-[600] flex rounded-[10px] p-[1em] pl-[1.3em] bg-[#ffae00] border-b-[1px] border-b-[#d1d5db] border-solid ${isDarkMode ? 'text-[#111]' : 'text-[#222]'}`}>Fill Out the Form</h3>
        
        {/* Regular input fields */}
        {regularInputFields.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-[1em] p-[20px]">
            {regularInputFields.map((placeholderName, index) => {
              const placeholderConfig = template.placeholders[placeholderName];
              const displayName = placeholderConfig.label || formatFieldName(placeholderName);

              return (
                <div key={index} className="flex flex-col gap-[8px] mt-[1em]">
                  <label className={`text-[0.9rem] font-[600] flex pl-[0.5em] items-center gap-[4px] transition-all duration-0.2s ease ${isDarkMode ? 'text-gray-300' : 'text-[#374151]'}`}>
                    {displayName}
                    {placeholderConfig.isRequired && <span className="required">*</span>}
                  </label>
                  {renderField(placeholderName, placeholderConfig)}
                </div>
              );
            })}
          </div>
        )}
        
        {/* Table groups */}
        {template.tableGroups && Object.values(template.tableGroups).map((tableGroup, tblIdx) => (
          <div key={`table-${tblIdx}`} className="p-[20px]">
            <DynamicTableField
              groupName={tableGroup.groupName}
              fields={tableGroup.fields}
              value={formData[tableGroup.groupName] || []}
              onChange={(rows) => handleInputChange(tableGroup.groupName, rows)}
              minRows={tableGroup.minRows || 1}
              maxRows={tableGroup.maxRows || 10}
              isRequired={false}
            />
          </div>
        ))}
      </div>
    );
  };

  if (!template) {
    return (
      <div className="template-form-container">
        <div className="form-error">No template selected</div>
      </div>
    );
  }

  return (
    <div className={`p-[2em] pb-[10em] max-h-screen flex flex-col overflow-y-auto rounded-t-[10px] ${isDarkMode ? 'bg-[#0d0d0d]' : 'bg-white'}`}>
      <div className="mt-[1.5em] text-center p-[2em] bg-[#9c1616] rounded-[10px]">
        <h2 className="text-[2rem] drop-shadow-[0_0_20px_rgba(255,255,255,0.6)] font-[700] text-white">{template.name}</h2>
        {template.description && (
          <p className="text-[#ddd] text-[0.8rem]">{template.description}</p>
        )}
      </div>

      {error && (
        <div className="form-error-banner">
          <span className="error-icon">⚠️</span>
          <span className="error-message">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className={`p-[2em] shadow-[0_1px_5px_rgba(0,0,0,0.5)] mt-[1em] rounded-[12px] w-full ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
        {/* Use configured categories if available, otherwise auto-generate from placeholders */}
        {template.formBuilder && 
         template.formBuilder.categories && 
         template.formBuilder.categories.length > 0 
          ? renderFormBuilderCategories() 
          : renderAutoGeneratedFields()}
        
        <div className="flex justify-end gap-[12px]">
        <button
            type="submit"
            className="border-0 py-[0.7em] px-[1.5em] rounded-[6px] text-base font-medium cursor-pointer transition-all duration-200 transform min-w-[150px] bg-[#b91133] text-white hover:!bg-[#ffae00] hover:-translate-y-[2px] hover:!text-black"
            disabled={loading}
          >
            {loading ? 'Submitting...' : 'Submit Form'}
          </button>
          <button
            type="button"
            className="border-0 py-[0.7em] px-[1.5em] rounded-[6px] text-base font-medium cursor-pointer transition-all duration-200 transform min-w-[150px] bg-[#b91133] text-white hover:!bg-[#ffae00] hover:-translate-y-[2px] hover:!text-black"
            onClick={handleReset}
            disabled={loading}
          >
            Reset Form
          </button>
          <button
            type="button"
            className="border-0 py-[0.7em] px-[1.5em] rounded-[6px] text-base font-medium cursor-pointer transition-all duration-200 transform min-w-[150px] bg-[#b91133] text-white hover:!bg-[#ffae00] hover:-translate-y-[2px] hover:!text-black"
            onClick={handleDownload}
            disabled={loading}
          >
            {loading ? 'Downloading...' : 'Download Template'}
          </button>
        </div>
      </form>

      {/* Submission Modal */}
      <DocumentSubmissionModal
        isOpen={showSubmissionModal}
        onClose={handleModalClose}
        onSubmit={handleModalSubmit}
      />

      {/* Toast Notification */}
      <div className={`toast-notification ${showToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        {toastMessage}
      </div>
    </div>
  );
}

export default TemplateForm;
