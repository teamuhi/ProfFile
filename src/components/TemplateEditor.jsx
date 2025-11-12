import React, { useState, useEffect } from 'react';
import templateAPI from '../services/templateAPI';
import apiService from '../services/apiService';
import TemplateForm from './TemplateForm';
import DocumentPreview from './DocumentPreview';
import { useTheme } from '../contexts/ThemeContext';

function TemplateEditor({ template, autofillKeys, onTemplateUpdated, onTemplateSaved, onCancel }) {
  const { isDarkMode } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Template metadata state
  const [templateName, setTemplateName] = useState(template?.name || '');
  const [templateDescription, setTemplateDescription] = useState(template?.description || '');
  
  // Simplified state - no more configuration wrapper
  const [fieldConfigs, setFieldConfigs] = useState({});
  const [formBuilderCategories, setFormBuilderCategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');

  const steps = [
    { number: 0, title: 'Template Info', description: 'Edit template name and description' },
    { number: 1, title: 'Field Configuration', description: 'Configure input types and restrictions' },
    { number: 2, title: 'Form Builder', description: 'Organize fields into categories' },
    { number: 3, title: 'Preview', description: 'Review form and printable output' },
    { number: 4, title: 'Save Template', description: 'Finalize and activate template' }
  ];

  // Initialize from template
  useEffect(() => {
    if (template) {
      // Initialize field configs from placeholders
      const configs = {};
      if (template.placeholders) {
        Object.keys(template.placeholders).forEach(placeholderName => {
          const placeholder = template.placeholders[placeholderName];
          if (placeholder.type === 'input') {
            configs[placeholderName] = {
              dataType: placeholder.dataType || 'text',
              isRequired: placeholder.isRequired !== undefined ? placeholder.isRequired : true,
              required: placeholder.required !== undefined ? placeholder.required : (placeholder.isRequired !== undefined ? placeholder.isRequired : true), // Load checkbox state
              options: placeholder.options || [],
              label: placeholder.label || '' // Load the display name
            };
          } else if (placeholder.type === 'signatory') {
            configs[placeholderName] = {
              signatoryValue: placeholder.signatoryValue || ''
            };
          }
        });
      }
      setFieldConfigs(configs);
      
      // Initialize form builder categories
      if (template.formBuilder && template.formBuilder.categories) {
        setFormBuilderCategories(template.formBuilder.categories);
      }
      
      // Initialize selected category
      setSelectedCategory(template.category || '');
    }
  }, [template]);

  // Fetch available categories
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

  const handleFieldConfiguration = (fieldName, fieldConfig) => {
    setFieldConfigs(prev => ({
      ...prev,
      [fieldName]: fieldConfig
    }));
  };

  const handleAddCategory = (categoryName) => {
    if (!categoryName.trim()) return;
    
    setFormBuilderCategories(prev => [...prev, {
      id: Date.now().toString(),
      name: categoryName.trim(),
      fields: []
    }]);
  };

  const handleRemoveCategory = (categoryId) => {
    setFormBuilderCategories(prev => prev.filter(cat => cat.id !== categoryId));
  };

  const handleAddFieldToCategory = (categoryId, fieldName) => {
    setFormBuilderCategories(prev => prev.map(cat => 
      cat.id === categoryId 
        ? { ...cat, fields: [...cat.fields, fieldName] }
        : cat
    ));
  };

  const handleRemoveFieldFromCategory = (categoryId, fieldName) => {
    setFormBuilderCategories(prev => prev.map(cat => 
      cat.id === categoryId 
        ? { ...cat, fields: cat.fields.filter(field => field !== fieldName) }
        : cat
    ));
  };

  const handleMoveCategoryUp = (categoryId) => {
    setFormBuilderCategories(prev => {
      const index = prev.findIndex(cat => cat.id === categoryId);
      if (index > 0) {
        const newCategories = [...prev];
        [newCategories[index - 1], newCategories[index]] = [newCategories[index], newCategories[index - 1]];
        return newCategories;
      }
      return prev;
    });
  };

  const handleMoveCategoryDown = (categoryId) => {
    setFormBuilderCategories(prev => {
      const index = prev.findIndex(cat => cat.id === categoryId);
      if (index < prev.length - 1) {
        const newCategories = [...prev];
        [newCategories[index], newCategories[index + 1]] = [newCategories[index + 1], newCategories[index]];
        return newCategories;
      }
      return prev;
    });
  };

  const handleReorderFieldsInCategory = (categoryId, startIndex, endIndex) => {
    setFormBuilderCategories(prev => prev.map(cat => {
      if (cat.id === categoryId) {
        const newFields = [...cat.fields];
        const [movedField] = newFields.splice(startIndex, 1);
        newFields.splice(endIndex, 0, movedField);
        return { ...cat, fields: newFields };
      }
      return cat;
    }));
  };

  const handleSaveConfiguration = async () => {
    try {
      setLoading(true);
      setError('');

      // Helper function to normalize field names (remove "input." prefix)
      const normalizeFieldName = (fieldName) => {
        return fieldName.replace(/^input\./, '');
      };

      // Prepare the data - update placeholders with field configs
      const updatedPlaceholders = {};
      
      // Normalize all placeholder keys and merge with fieldConfigs
      Object.keys(template.placeholders).forEach(fieldName => {
        const normalizedKey = normalizeFieldName(fieldName);
        updatedPlaceholders[normalizedKey] = {
          ...template.placeholders[fieldName],
          ...(fieldConfigs[fieldName] || fieldConfigs[normalizedKey] || {})
        };
      });

      // Normalize field names in form builder categories
      const normalizedCategories = formBuilderCategories.map(category => ({
        ...category,
        fields: category.fields.map(normalizeFieldName)
      }));

      await templateAPI.updateTemplatePlaceholders(template.id, updatedPlaceholders);
      await templateAPI.updateFormBuilderConfig(template.id, normalizedCategories);
      
      const updatedTemplate = {
        ...template,
        placeholders: updatedPlaceholders,
        formBuilder: { categories: normalizedCategories },
        status: 'configured'
      };
      
      onTemplateUpdated(updatedTemplate);
      console.log('✅ Configuration saved successfully');
    } catch (error) {
      console.error('❌ Error saving configuration:', error);
      setError('Failed to save configuration: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTemplate = async () => {
    try {
      setLoading(true);
      setError('');

      // Validate that all signatory fields have values
      const signatoryFields = Object.keys(template.placeholders).filter(
        key => template.placeholders[key].type === 'signatory'
      );

      const missingSignatoryValues = signatoryFields.filter(fieldName => {
        const config = fieldConfigs[fieldName];
        return !config || !config.signatoryValue || config.signatoryValue.trim() === '';
      });

      if (missingSignatoryValues.length > 0) {
        setError(`Please fill in values for all signatory fields: ${missingSignatoryValues.join(', ')}`);
        setLoading(false);
        return;
      }

      // Prepare the data for saving
      const updatedPlaceholders = { ...template.placeholders };
      Object.keys(fieldConfigs).forEach(fieldName => {
        if (updatedPlaceholders[fieldName]) {
          updatedPlaceholders[fieldName] = {
            ...updatedPlaceholders[fieldName],
            ...fieldConfigs[fieldName]
          };
        }
      });

      const finalData = {
        name: templateName || template.name,
        description: templateDescription || template.description,
        category: selectedCategory || null,
        placeholders: updatedPlaceholders,
        formBuilder: { categories: formBuilderCategories }
      };

      const response = await templateAPI.saveTemplate(template.id, finalData);
      
      onTemplateSaved(response.data);
      console.log('✅ Template saved and activated successfully');
      
      // Redirect back to template list after successful save
      onCancel();
    } catch (error) {
      console.error('❌ Error saving template:', error);
      setError('Failed to save template: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <TemplateInfoStep
            templateName={templateName}
            templateDescription={templateDescription}
            onNameChange={setTemplateName}
            onDescriptionChange={setTemplateDescription}
          />
        );
      case 1:
        return (
          <FieldConfigurationStep
            template={template}
            fieldConfigs={fieldConfigs}
            onFieldConfiguration={handleFieldConfiguration}
          />
        );
      case 2:
        return (
          <FormBuilderStep
            template={template}
            categories={formBuilderCategories}
            onAddCategory={handleAddCategory}
            onRemoveCategory={handleRemoveCategory}
            onAddFieldToCategory={handleAddFieldToCategory}
            onRemoveFieldFromCategory={handleRemoveFieldFromCategory}
            onMoveCategoryUp={handleMoveCategoryUp}
            onMoveCategoryDown={handleMoveCategoryDown}
            onReorderFields={handleReorderFieldsInCategory}
          />
        );
      case 3:
        return (
          <PreviewStep
            template={template}
            fieldConfigs={fieldConfigs}
            categories={formBuilderCategories}
          />
        );
      case 4:
        return (
          <SaveStep
            template={template}
            fieldConfigs={fieldConfigs}
            categories={formBuilderCategories}
            documentCategories={categories}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={`rounded-[12px] shadow-[0_0_5px_rgba(0,0,0,0.2)] overflow-hidden mt-[2em] ${isDarkMode ? "bg-[#333333]" : ""}`}>
      <div className={`bg-[#901d1d] p-[20px] border-b border-b-[#252525]`}>
        <h2 className={`m-[0] text-white !text-[1.5rem]`}>Configure Template: {template.name}</h2>
      </div>

      <div className={`flex justify-center m-[20px_0]`}>
        {steps.map(step => (
          <div 
            key={step.number}
            className={`flex items-center gap-[15px] py-[10px] px-[20px] rounded-[25px] text-[#6c757d] font-medium transition-all duration-300 ease-in-out mr-[10px] ${currentStep === step.number ? '!bg-[#e8a32c] text-white' : currentStep > step.number ? 'completed' : ''} ${isDarkMode ? "bg-[#b4b4b4]" : "bg-[#e9ecef]"} clickable`}
            onClick={() => setCurrentStep(step.number)}
            style={{ cursor: 'pointer' }}
            title={`Go to ${step.title}`}
          >
            <span className={`w-[24px] h-[24px] rounded-full bg-[rgba(255,255,255,0.3)] flex items-center justify-center text-[0.8rem] font-semibold`}>{step.number}</span>
            <span className={`text-[#333333]`}>{step.title}</span>
          </div>
        ))}
      </div>

      <div className="p-[30px]">
        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}
        
        {renderStepContent()}
      </div>

      <div className={`bg-[#ffffff] p-[20px] border-t border-t-[rgba(0,0,0,0.1)] flex justify-between items-center ${isDarkMode ? "!bg-[#252525]" : ""}`}>
        <button 
          className={`py-[12px] px-[24px] border-none rounded-[8px] font-semibold cursor-pointer transition-all duration-300 ease-in-out inline-flex items-center gap-[8px] no-underline bg-[linear-gradient(135deg,#f8d7da,#f5c6cb)] text-[#721c24] hover:bg-[linear-gradient(135deg,#f5c6cb,#f1b0b7)]`}
          onClick={onCancel}
        >
          Cancel
        </button>
        
        <div className={`flex gap-[12px] items-center`}>
          {currentStep > 1 && (
            <button 
              className={`block p-[0.9em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out flex-1 shadow-[0_8px_16px_rgba(162,0,33,0.3)] min-w-[100px] hover:bg-[linear-gradient(-35deg,#5a0012,#8a001b)]`}
              onClick={() => setCurrentStep(currentStep - 1)}
            >
              Previous
            </button>
          )}
          
          {currentStep < 4 && (
            <button 
              className={`block p-[0.9em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out flex-1 shadow-[0_8px_16px_rgba(162,0,33,0.3)] min-w-[100px] hover:bg-[linear-gradient(-35deg,#5a0012,#8a001b)]`}
              onClick={() => setCurrentStep(currentStep + 1)}
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Next'}
            </button>
          )}
          
          {currentStep === 2 && (
            <button 
              className={`block py-[0.9em] px-[1.5em] bg-[linear-gradient(-35deg,#710117,#a20021)] text-white border-none rounded-[8px] text-[0.9rem] font-medium cursor-pointer transition-all duration-200 ease-in-out flex-1 shadow-[0_8px_16px_rgba(162,0,33,0.3)] hover:bg-[linear-gradient(-35deg,#5a0012,#8a001b)] whitespace-nowrap`}
              onClick={handleSaveConfiguration}
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Configuration'}
            </button>
          )}
          
          {currentStep === 4 && (
            <button 
              className={`whitespace-nowrap inline-flex items-center justify-center text-center text-[0.9rem] bg-[#ffa600] text-black py-[0.9em] px-[1.5em] border-none rounded-[8px] font-semibold cursor-pointer transition-all duration-300 ease-in-out hover:bg-[#e69806] shadow-[0_5px_10px_rgba(0,0,0,0.2)]`}
              onClick={handleSaveTemplate}
              disabled={loading}
            >
              {loading ? 'Activating...' : 'Save & Activate Template'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Step 0: Template Info
function TemplateInfoStep({ templateName, templateDescription, onNameChange, onDescriptionChange }) {
  const { isDarkMode } = useTheme();
  return (
    <div>
      <div className={`flex justify-between items-center mb-[0.5rem]`}>
        <h3 className={`text-[#222222] font-[500] text-[1.2rem] ${isDarkMode ? "!text-white" : ""}`}>Template Information</h3>
        <p className={`text-[#585858] font-[400] text-[1rem] !mb-[0]`}>Edit the template name and description that will be displayed to user s</p>
      </div>

      <div className={`bg-[#ffffff] rounded-[8px] mt-[20px] ${isDarkMode ? "!bg-[#333333]" : ""}`}>
        <div className="mb-[20px]">
          <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`} htmlFor="template-name">
            Template Name <span className="text-[#d32f2f] ml-[4px] font-bold">*</span>
          </label>
          <input
            id="template-name"
            type="text"
            className={`w-full p-[12px] border-[2px] bg-white border-[rgba(0,0,0,0.2)] rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:!border-[#900707] focus:border-[#900707] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.2)]" : ""}`}
            value={templateName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Enter template name"
            required
          />
          <small className="text-[80%]">This name will be shown in the template list</small>
        </div>

        <div className="mb-[20px]">
          <label className={`block text-[#2c3e50] font-medium mb-[8px] text-[0.9rem] tracking-[0.3px] ${isDarkMode ? "text-white" : ""}`} htmlFor="template-description">
            Description
          </label>
          <textarea
            id="template-description"
            className={`w-full p-[12px] border-[2px] bg-white border-[rgba(0,0,0,0.2)] rounded-[8px] text-[0.9rem] transition-[border-color] duration-200 ease-in-out shadow-[0_2px_4px_rgba(0,0,0,0.02)] outline-none hover:!border-[#900707] focus:border-[#900707] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.2)]" : ""}`}
            value={templateDescription}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Enter a brief description of this template"
            rows="4"
          />
          <small className="text-[80%]">Provide a helpful description for users</small>
        </div>
      </div>
    </div>
  );
}

// Step 1: Field Configuration
function FieldConfigurationStep({ template, fieldConfigs: parentFieldConfigs, onFieldConfiguration }) {
  const { isDarkMode } = useTheme();
  const [localFieldConfigs, setLocalFieldConfigs] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'

  useEffect(() => {
    // Initialize from parent or template placeholders
    if (parentFieldConfigs && Object.keys(parentFieldConfigs).length > 0) {
      setLocalFieldConfigs(parentFieldConfigs);
    } else if (template.placeholders) {
      const configs = {};
      Object.keys(template.placeholders).forEach(placeholderName => {
        const placeholder = template.placeholders[placeholderName];
        if (placeholder.type === 'input') {
          configs[placeholderName] = {
            dataType: placeholder.dataType || 'text',
            isRequired: placeholder.isRequired !== undefined ? placeholder.isRequired : true,
            options: placeholder.options || []
          };
        }
      });
      setLocalFieldConfigs(configs);
    }
  }, [template, parentFieldConfigs]);

  const handleFieldConfigChange = (fieldName, fieldType, value) => {
    const newConfig = {
      ...localFieldConfigs[fieldName],
      [fieldType]: value
    };
    
    setLocalFieldConfigs(prev => ({
      ...prev,
      [fieldName]: newConfig
    }));
    
    onFieldConfiguration(fieldName, newConfig);
  };

  const renderFieldConfig = (placeholderName, placeholder) => {
    if (!placeholder || typeof placeholder !== 'object') {
      console.error('Invalid placeholder object:', placeholder);
      return null;
    }

    const config = localFieldConfigs[placeholderName] || {};
    
    return (
      <div key={placeholderName} className={`bg-white border border-[rgba(0,0,0,0.2)] rounded-lg p-5 shadow-[0_2px_4px_rgba(0,0,0,0.2)] ${isDarkMode ? "!bg-[#333333]" : ""}`}>
        <div className={`flex justify-between items-center mb-4`}>
          <h4 className={`m-[0] text-[#495057] text-[1.1rem] ${isDarkMode ? "text-white" : ""}`}>{placeholderName}</h4>
          <span className={`py-1 px-3 rounded-[20px] text-[0.8rem] font-semibold uppercase tracking-[0.5px] ${placeholder.type === 'input' ? 'bg-[#e3f2fd] text-[#1565c0]' : ''} ${placeholder.type === 'signatory' ? 'bg-[#e8f5e8] text-[#2e7d32]' : ''}`}>
            {placeholder.type || 'unknown'}
          </span>
        </div>
        
        <div className={`flex flex-col gap-[16px]`}>
          {placeholder.type !== 'autofill' && placeholder.type !== 'address' && placeholder.type !== 'derived' && placeholder.type !== 'signatory' && (
            <div className={`flex flex-col gap-[8px]`}>
              <label className={`font-[600] text-[#495057] text-[0.9rem] ${isDarkMode ? "text-white" : ""}`}>Display Name:</label>
              <input
                type="text"
                placeholder={`e.g., ${placeholderName.replace(/([A-Z])/g, ' $1').trim()}`}
                value={config.label || ''}
                onChange={(e) => handleFieldConfigChange(placeholderName, 'label', e.target.value)}
                className={`py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
              />
              <small className={`text-[12px] text-[#6b7280] italic ml-2 ${isDarkMode ? "text-[#dddddd]" : ""}`}>This is how the field will appear in forms</small>
            </div>
          )}
          
          <div className={`flex flex-col gap-[16px]`}>
            <label className={`font-[600] text-[#495057] text-[0.9rem] ${isDarkMode ? "text-white" : ""}`}>Input Type:</label>
            {placeholder.type === 'autofill' || placeholder.type === 'address' || placeholder.type === 'derived' ? (
              <div className="autofill-display">
                <p className="autofill-key">
                  <strong>Expected Output:</strong> {placeholder.autofillKey || placeholderName}
                </p>
                <p className="autofill-description">
                  This field will be automatically filled from user data.
                </p>
              </div>
            ) : placeholder.type === 'signatory' ? (
              <div className={`bg-[#f0fdf4] border border-[#22c55e] rounded-md p-3 mt-1 ${isDarkMode ? "!bg-[rgba(255,255,255,0.1)] border-[rgba(255,255,255,0.5)]" : ""}`}>
                <input
                  type="text"
                  placeholder="Enter signatory name or title"
                  value={config.signatoryValue || ''}
                  onChange={(e) => handleFieldConfigChange(placeholderName, 'signatoryValue', e.target.value)}
                  className={`w-full py-[10px] px-[14px] mb-[1em] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
                />
                <p className={`m-[0] pl-[1em] text-[64748b] text-[12px] italic`}>
                  This value will be filled by super admin during template creation.
                </p>
              </div>
            ) : (
              <select
                className={`bg-[url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23c62828' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e)"] bg-[right_12px_center] bg-no-repeat bg-[length:16px_12px] pr-10 appearance-none py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
                value={config.dataType || 'text'}
                onChange={(e) => handleFieldConfigChange(placeholderName, 'dataType', e.target.value)}
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="daterange">Date Range</option>
                <option value="email">Email</option>
                <option value="dropdown">Dropdown</option>
                <option value="checkbox">Checkbox</option>
                <option value="textarea">Text Area</option>
              </select>
            )}
          </div>
          
          {placeholder.type !== 'autofill' && placeholder.type !== 'address' && placeholder.type !== 'derived' && placeholder.type !== 'signatory' && (
              <div className={`flex flex-col gap-[16px]`}>
              <label>
                <input
                  className={`w-auto mr-2 py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white accent-red-500`}
                  type="checkbox"
                  checked={config.required || false}
                  onChange={(e) => handleFieldConfigChange(placeholderName, 'required', e.target.checked)}
                />
                Required Field
              </label>
            </div>
          )}
          
          {config.dataType === 'dropdown' && (
            <div className={`flex flex-col gap-[16px]`}>
              <label className={`font-[600] text-[#495057] text-[0.9rem] ${isDarkMode ? "text-white" : ""}`}>Dropdown Options:</label>
              <textarea
                className={`py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
                placeholder="Enter options, one per line"
                value={(config.options || []).join('\n')}
                onChange={(e) => handleFieldConfigChange(placeholderName, 'options', e.target.value.split('\n').filter(opt => opt.trim()))}
                rows={4}
              />
            </div>
          )}
          
          {config.dataType === 'number' && (
            <div className={`flex flex-col gap-[16px]`}>
              <label className={`font-[600] text-[#495057] text-[0.9rem] ${isDarkMode ? "text-white" : ""}`}>Min Value:</label>
              <input
                className={`py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
                type="number"
                value={config.restrictions?.min || ''}
                onChange={(e) => handleFieldConfigChange(placeholderName, 'restrictions', { ...config.restrictions, min: e.target.value ? parseInt(e.target.value) : undefined })}
              />
              <label className={`font-[600] text-[#495057] text-[0.9rem] ${isDarkMode ? "text-white" : ""}`}>Max Value:</label>
              <input
                className={`py-[10px] px-[14px] border-2 border-[#dee2e6] rounded-lg text-[0.9rem] transition-all duration-300 ease-in-out bg-white outline-none hover:border-[#b71818] focus:border-[#b71818] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)]" : ""}`}
                type="number"
                value={config.restrictions?.max || ''}
                onChange={(e) => handleFieldConfigChange(placeholderName, 'restrictions', { ...config.restrictions, max: e.target.value ? parseInt(e.target.value) : undefined })}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  // Categorize fields by type from the map structure
  const categorizedFields = {
    input: [],
    signatory: [],
    autofill: [],
    image: []
  };

  if (template.placeholders && typeof template.placeholders === 'object') {
    Object.keys(template.placeholders).forEach(placeholderName => {
      const placeholder = template.placeholders[placeholderName];
      if (placeholder.type === 'input') {
        categorizedFields.input.push({ name: placeholderName, ...placeholder });
      } else if (placeholder.type === 'signatory') {
        categorizedFields.signatory.push({ name: placeholderName, ...placeholder });
      } else if (placeholder.type === 'autofill' || placeholder.type === 'address' || placeholder.type === 'derived') {
        categorizedFields.autofill.push({ name: placeholderName, ...placeholder });
      } else if (placeholder.type === 'image') {
        categorizedFields.image.push({ name: placeholderName, ...placeholder });
      }
    });
  }

  const renderCategory = (categoryName, fields, icon) => {
    const { isDarkMode } = useTheme();
    if (fields.length === 0) return null;

    return (
      <div key={categoryName} className={`bg-white rounded-[12px] overflow-hidden ${isDarkMode ? "!bg-[#262626]" : ""}`}>
        <div className={`flex justify-between items-center bg-gradient-to-br from-[#ffae00] to-[#ff8c00] rounded-md py-4 px-5`}>
          <div className={`flex items-center gap-[8px]`}>
            <span className={`text-[18px]`}>{icon}</span>
            <h4 className={`m-[0] text-[1a1a1a] font-[700] text-[1.2rem] ${isDarkMode ? "text-[#1a1a1a]" : ""}`}>{categoryName}</h4>
            <span className={`bg-[#2a2a2a] text-[#aaaaaa] py-0.5 px-2 rounded-[12px] text-[12px] font-medium`}>({fields.length})</span>
          </div>
        </div>
        <div className={`${viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 p-[1em] bg-[rgba(0,0,0,0.04)]' : '' } ${viewMode === 'list' ? 'flex flex-col gap-6 overflow-y-auto overflow-x-hidden pb-[1.5em] p-[1em] bg-[rgba(0,0,0,0.04)] list-none [border-bottom:none] ' : '' }`}>
          {fields.map(field => renderFieldConfig(field.name, field))}
        </div>
      </div>
    );
  };

  // Filter fields based on search term
  const filterFields = (fields) => {
    if (!searchTerm) return fields;
    return fields.filter(field => 
      field.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (localFieldConfigs[field.name]?.label || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const filteredCategorizedFields = {
    input: filterFields(categorizedFields.input),
    signatory: filterFields(categorizedFields.signatory),
    autofill: filterFields(categorizedFields.autofill),
    image: filterFields(categorizedFields.image)
  };

  return (
    <div className={`max-w-full`}>
      <div className={`flex justify-between items-start mb-6 gap-5`}>
        <div>
          <h3 className={`text-[#222222] font-[600] text-[1.2rem] ${isDarkMode ? "text-white" : ""}`}>Configure Form Fields</h3>
          <p className={`text-[#454545] font-[400] text-[0.9rem] mb-[1em]`}>Set up input types, validation rules, and restrictions for each detected field.</p>
        </div>
        
        <div className={`flex gap-[12px] items-center`}>
          {/* Search Bar */}
          <div className={`relative min-w-[350px]`}>
            <input
              type="text"
              placeholder="Search fields..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full px-4 pr-10 py-3 border-2 border-[rgba(0,0,0,0.3)] rounded-lg text-[14px] transition-all duration-200 bg-white outline-none text-[#262626] hover:border-[#b51616] focus:border-[#b51616] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.2)] text-white" : ""}`}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className={`absolute right-3 top-[10px] bg-none border-none text-base cursor-pointer py-1 px-2 transition-colors duration-200 flex items-center justify-center`}
              >
                ×
              </button>
            )}
          </div>
          
          {/* View Toggle */}
          <div className={`flex gap-1 p-1 rounded-lg border-[2px] border-solid border-[rgba(0,0,0,0.4)] ${isDarkMode ? "border-[rgba(255,255,255,0.2)]" : ""}`}>
            <button 
              className={`bg-transparent border-none py-2 px-3 rounded-md cursor-pointer transition-all duration-200 flex items-center justify-center text-[#6e6e6e] hover:bg-[rgba(0,0,0,0.08)] ${viewMode === 'grid' ? '!bg-[#710117] !text-white' : ''} ${isDarkMode ? "hover:bg-[rgba(255,255,255,0.05)]" : ""}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
            >
              <ion-icon name="grid-outline"></ion-icon>
            </button>
            <button 
              className={`bg-transparent border-none py-2 px-3 rounded-md cursor-pointer transition-all duration-200 flex items-center justify-center text-[#6e6e6e] hover:bg-[rgba(0,0,0,0.08)] ${viewMode === 'list' ? '!bg-[#710117] !text-white' : ''} ${isDarkMode ? "hover:bg-[rgba(255,255,255,0.05)]" : ""}`}
              onClick={() => setViewMode('list')}
              title="List View"
            >
              <ion-icon name="list-outline"></ion-icon>
            </button>
          </div>
        </div>
      </div>
      
      <div className={`flex flex-col gap-6 overflow-y-auto overflow-x-hidden list-none ${viewMode === 'list' ? '' : ''}`} > 
        {Object.keys(filteredCategorizedFields).every(key => filteredCategorizedFields[key].length === 0) ? (
          <div className="no-fields-message">
            {searchTerm ? (
              <p>No fields found matching "{searchTerm}"</p>
            ) : (
              <p>No fields detected in this template. Please ensure your DOCX file contains placeholders in the format {'{{'} fieldName {'}}'}.</p>
            )}
          </div>
        ) : (
          <>
            {renderCategory('Input Fields', filteredCategorizedFields.input, '📝')}
            {renderCategory('Signatory Fields', filteredCategorizedFields.signatory, '✍️')}
            {renderCategory('Autofill Fields', filteredCategorizedFields.autofill, '🔄')}
            {renderCategory('Image Fields', filteredCategorizedFields.image, '🖼️')}
          </>
        )}
      </div>
    </div>
  );
}

// Step 2: Form Builder
function FormBuilderStep({ template, categories, onAddCategory, onRemoveCategory, onAddFieldToCategory, onRemoveFieldFromCategory, onMoveCategoryUp, onMoveCategoryDown, onReorderFields }) {
  const { isDarkMode } = useTheme();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [draggedField, setDraggedField] = useState(null);
  const [draggedFromCategory, setDraggedFromCategory] = useState(null);

  const handleAddCategory = () => {
    if (newCategoryName.trim()) {
      onAddCategory(newCategoryName);
      setNewCategoryName('');
    }
  };

  // Get available fields from map structure (only input fields for form builder)
  const availableFields = [];
  if (template.placeholders && typeof template.placeholders === 'object') {
    Object.keys(template.placeholders).forEach(placeholderName => {
      const placeholder = template.placeholders[placeholderName];
      if (placeholder.type === 'input') {
        availableFields.push({ name: placeholderName, ...placeholder });
      }
    });
  }

  const getUnusedFields = () => {
    const usedFields = new Set();
    categories.forEach(category => {
      category.fields.forEach(field => usedFields.add(field));
    });
    return availableFields.filter(field => !usedFields.has(field.name));
  };

  const handleAddAllFieldsToCategory = (categoryId) => {
    const unusedFields = getUnusedFields();
    unusedFields.forEach(field => {
      onAddFieldToCategory(categoryId, field.name);
    });
  };

  const handleUnusedFieldClick = (fieldName) => {
    // Add to the most recent category (last category in the list)
    if (categories.length > 0) {
      const mostRecentCategory = categories[categories.length - 1];
      onAddFieldToCategory(mostRecentCategory.id, fieldName);
    }
  };

  const handleDragStart = (e, fieldName, categoryId, fieldIndex) => {
    setDraggedField({ fieldName, fieldIndex });
    setDraggedFromCategory(categoryId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, targetCategoryId, targetIndex) => {
    e.preventDefault();
    
    if (!draggedField) return;

    if (draggedFromCategory === targetCategoryId) {
      // Reordering within the same category
      onReorderFields(targetCategoryId, draggedField.fieldIndex, targetIndex);
    } else {
      // Moving to a different category
      onRemoveFieldFromCategory(draggedFromCategory, draggedField.fieldName);
      
      // Add to target category at specific position
      const targetCategory = categories.find(cat => cat.id === targetCategoryId);
      if (targetCategory) {
        // Insert at the drop position
        const newFields = [...targetCategory.fields];
        newFields.splice(targetIndex, 0, draggedField.fieldName);
        
        // Update the category with new fields order
        onReorderFields(targetCategoryId, -1, -1); // This will be overridden
        // We need to update the entire fields array
        setTimeout(() => {
          onRemoveFieldFromCategory(targetCategoryId, draggedField.fieldName);
          onAddFieldToCategory(targetCategoryId, draggedField.fieldName);
        }, 0);
      }
    }
    
    setDraggedField(null);
    setDraggedFromCategory(null);
  };

  const handleDragEnd = () => {
    setDraggedField(null);
    setDraggedFromCategory(null);
  };

  return (
    <div className={`max-w-full`}>
      <h3 className={`text-[1.2rem] font-[500] text-[#1a1a1a] ${isDarkMode ? "text-white" : ""}`}>Organize Fields into Categories</h3>
      <p className={`text-[0.9rem] font-[400] text-[#4a4a4a] mb-[1em]`}>Create logical groups for your form fields to improve user experience.</p>
      
      
      <div className={`mb-[30px]`}>
        <div className={`flex gap-[12px] items-end`}>
          <input
            className={`outline-none flex-1 py-3 px-4 border-2 border-[#e9ecef] rounded-lg text-base transition-all duration-300 ease-in-out bg-white hover:border-[#bc1616] focus:border-[#bc1616] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.3)]" : ""}`}
            type="text"
            placeholder="Category name (e.g., Personal Information, Contact Details)"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleAddCategory()}
          />
          <button className={`py-3 px-6 border-none rounded-lg font-semibold transition-all duration-300 ease-in-out bg-gradient-to-br from-[#c62828] to-[#d32f2f] text-white shadow-[0_3px_8px_rgba(198,40,40,0.2)] disabled:bg-gradient-to-br disabled:from-[#6c757d] disabled:to-[#868e96] disabled:cursor-not-allowed disabled:shadow-none disabled:transform-none hover:from-[#b71c1c] hover:to-[#c62828]`} onClick={handleAddCategory} disabled={!newCategoryName.trim()}>
            Add Category
          </button>
        </div>
      </div>
      
      <div className={`flex flex-col gap-5 mt-4`}>
        {categories.map((category, categoryIndex) => (
          <div key={category.id} className={`bg-[#fffffff] border border-[rgba(255,183,77,0.2)] rounded-lg w-full p-5 shadow-[0_2px_4px_rgba(0,0,0,0.5)] ${isDarkMode ? "!bg-[#444444] border-[rgba(255,255,255,0.2)]" : ""}`}>
            <div className={`flex justify-between items-center mb-2 bg-gradient-to-br from-[#ffae00] to-[#ff8c00] rounded-md py-4 px-5`}>
              <h4 className={`m-0 text-[#1a1a1a] font-bold text-[1.2rem]`}>{category.name}</h4>
              <div className={`flex items-center gap-[8px]`}>
                <button 
                  className={`w-7 h-7 bg-[#dc3545] text-white border-none rounded-sm flex items-center justify-center font-bold text-base cursor-pointer transition-all duration-200 ease-in-out hover:bg-[#b71c1c] disabled:bg-[#6c757d] disabled:cursor-not-allowed disabled:opacity-50"`}
                  onClick={() => onMoveCategoryUp(category.id)}
                  disabled={categoryIndex === 0}
                  title="Move category up"
                >
                  ▲
                </button>
                <button 
                  className={`w-7 h-7 bg-[#dc3545] text-white border-none rounded-sm flex items-center justify-center font-bold text-base cursor-pointer transition-all duration-200 ease-in-out hover:bg-[#b71c1c] disabled:bg-[#6c757d] disabled:cursor-not-allowed disabled:opacity-50"`}
                  onClick={() => onMoveCategoryDown(category.id)}
                  disabled={categoryIndex === categories.length - 1}
                  title="Move category down"
                >
                  ▼
                </button>
                <button 
                  className={`w-7 h-7 bg-[#dc3545] text-white border-none rounded-sm flex items-center justify-center font-bold text-base cursor-pointer transition-all duration-200 ease-in-out hover:bg-[#b71c1c] disabled:bg-[#6c757d] disabled:cursor-not-allowed disabled:opacity-50"`}
                  onClick={() => onRemoveCategory(category.id)}
                  title="Remove category"
                >
                  ×
                </button>
              </div>
            </div>
            
            <div 
              className={`grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-2 mb-4`}
              onDragOver={handleDragOver}
            >
              {category.fields.map((fieldName, fieldIndex) => (
                <div 
                  key={fieldName} 
                  className={`flex items-center gap-2 bg-[rgba(0,0,0,0.08)] py-1.5 px-3 rounded-[20px] text-[0.9rem] text-[#1f1f1f] border border-[rgb(171,171,171)] transition-all duration-200 ease-in-out relative ${isDarkMode ? "!bg-[#2a2a2a] text-white" : ""}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, fieldName, category.id, fieldIndex)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, category.id, fieldIndex)}
                  onDragEnd={handleDragEnd}
                  style={{
                    cursor: 'move',
                    opacity: draggedField?.fieldName === fieldName ? 0.5 : 1
                  }}
                  title="Drag to reorder or move to another category"
                >
                  <span className={`cursor-grab text-[#5f5f5f] text-[0.9rem] select-none px-1  ${isDarkMode ? "text-[#ffffff]" : ""}`}>⋮⋮</span>
                  {fieldName}
                  <button 
                    className={`bg-[#dc3545] text-white border-none rounded-full w-5 h-5 cursor-pointer text-[0.8rem] flex items-center justify-center transition-all duration-200 ease-in-out ml-auto hover:bg-[#b71c1c]`}
                    onClick={() => onRemoveFieldFromCategory(category.id, fieldName)}
                  >
                    ×
                  </button>
                </div>
              ))}
              {/* Drop zone at the end of the list */}
              {category.fields.length > 0 && (
                <div
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, category.id, category.fields.length)}
                  style={{
                    minHeight: '10px',
                    borderRadius: '4px',
                    transition: 'all 0.2s ease'
                  }}
                />
              )}
            </div>
            
            <div>
              <select 
                className={`outline-none w-full py-[10px] px-[14px] pr-10 border-2 border-[#dee2e6] rounded-lg text-[0.9rem] bg-white bg-[url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23c62828' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")] bg-[right_12px_center] bg-no-repeat bg-[length:16px_12px] appearance-none transition-all duration-300 ease-in-out ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.3)]" : ""}`}
                onChange={(e) => {
                  if (e.target.value === '__SELECT_ALL__') {
                    handleAddAllFieldsToCategory(category.id);
                    e.target.value = '';
                  } else if (e.target.value) {
                    onAddFieldToCategory(category.id, e.target.value);
                    e.target.value = '';
                  }
                }}
              >
                <option value="">Add field to this category...</option>
                {getUnusedFields().length > 1 && (
                  <option value="__SELECT_ALL__" style={{ fontWeight: 'bold', color: '#0d6efd' }}>
                    ➕ Add All Unused Fields ({getUnusedFields().length})
                  </option>
                )}
                {getUnusedFields().map(field => (
                  <option key={field.name} value={field.name}>
                    {field.name} ({field.type})
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
      
      {getUnusedFields().length > 0 && (
        <div className={`mt-7 p-5 bg-[rgba(0,0,0,0.05)] rounded-lg ${isDarkMode ? "!bg-[rgba(0,0,0,0.1)] border border-[rgba(255,255,255,0.2)]" : ""}`}>
          <h4 className={`text-[#495057] m-[0_0_16px_0] font-[500] ${isDarkMode ? "text-white" : ""}`}>Unused Fields</h4>
          {categories.length === 0 ? (
            <p className={`text-[rgb(108,117,125)] text-[14px] italic`}>
              💡 Create a category above to add these fields
            </p>
          ) : (
            <p className={`text-[rgb(108,117,125)] text-[14px] italic`} >
              💡 Click on a field below to add it to the most recent category
            </p>
          )}
          <div className={`flex flex-wrap gap-[8px]`}>
            {getUnusedFields().map(field => (
              <span 
                key={field.name} 
                className={`bg-[#fff3cd] text-[#856404] [border:1px_solid_transparent] py-1.5 px-3 rounded-[20px] text-[0.9rem] hover:[border:1px_solid_rgba(0,0,0,0.2)] ${isDarkMode ? " hover:[transform:translateY(-2px)]" : ""}`}
                onClick={() => categories.length > 0 && handleUnusedFieldClick(field.name)}
                style={{
                  cursor: categories.length > 0 ? 'pointer' : 'not-allowed',
                  opacity: categories.length > 0 ? 1 : 0.6,
                  transition: 'all 0.2s ease'
                }}
                title={categories.length > 0 ? `Click to add to "${categories[categories.length - 1].name}"` : 'Create a category first'}
              >
                {field.name} ({field.type})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Step 3: Preview
function PreviewStep({ template, fieldConfigs, categories }) {
  const { isDarkMode } = useTheme();
  const [activeTab, setActiveTab] = useState('form'); // 'form' or 'document'
  const [showDocumentPreview, setShowDocumentPreview] = useState(false);
  
  // Create a preview template object with current configurations
  const previewTemplate = {
    ...template,
    placeholders: { ...template.placeholders },
    formBuilder: {
      categories: categories || []
    }
  };
  
  // Apply field configurations to preview template
  if (fieldConfigs) {
    Object.keys(fieldConfigs).forEach(fieldName => {
      if (previewTemplate.placeholders[fieldName]) {
        previewTemplate.placeholders[fieldName] = {
          ...previewTemplate.placeholders[fieldName],
          ...fieldConfigs[fieldName]
        };
      }
    });
  }
  
  return (
    <div className={`max-w-full`}>
      <h3 className={`text-[1.2rem] text-[#1a1a1a] font-[500] ${isDarkMode ? "text-white" : ""}`}>Preview Your Template</h3>
      <p className={`text-[0.9rem] text-[#626262] font-[400] mb-[1em]`}>Review how your form will look to users and how the final document will appear.</p>
      
      <div className={`mt-5 bg-[rgba(0,0,0,0.06)] border border-[rgba(0,0,0,0.2)] rounded-lg overflow-hidden ${isDarkMode ? "!bg-[#242424]" : ""}`}>
        <div className={`flex border-b-2 bg-[#f8f9fa] ${isDarkMode ? "!bg-[#282828]" : ""}`}>
          <button 
            className={`flex-1 py-4 px-5 border-b-[3px] bg-transparent border-b-transparent cursor-pointer text-[15px] font-medium text-[#6c757d] transition-all duration-200 relative top-[2px] ${activeTab === 'form' ? 'text-[#ef0c0c] !border-b-[#fd0d0d] !bg-[#df6c6c21]' : ''} ${isDarkMode ? "!bg-[#282828] text-[#eeeeee]" : ""}`}
            onClick={() => setActiveTab('form')}
          >
            📝 Form Preview
          </button>
          <button 
            className={`flex-1 py-4 px-5 border-b-[3px] bg-transparent border-b-transparent cursor-pointer text-[15px] font-medium text-[#6c757d] transition-all duration-200 relative top-[2px] ${activeTab === 'document' ? 'text-[#ef0c0c] !border-b-[#fd0d0d] !bg-[#df6c6c21]' : ''} ${isDarkMode ? "!bg-[#282828] text-[#eeeeee]" : ""}`}
            onClick={() => setActiveTab('document')}
          >
            📄 Document Preview
          </button>
        </div>
        
        <div className={`min-h-[400px]`}>
          {activeTab === 'form' && (
            <div className={`p-5 animate-[fadeIn_0.3s_ease]`}>
              <div className={`mb-[20px] p-[15px] bg-[#fff3e0] rounded-[8px] border border-[#ff9800]`}>
                <p className={`m-[0] text-[#e65100] ${isDarkMode ? "!text-[#e65100]" : ""}`}>
                  <strong>Form Preview:</strong> This is how users will see the form when filling it out. All fields are shown with their configured types and labels.
                </p>
              </div>
              <TemplateForm template={previewTemplate} />
            </div>
          )}
          
          {activeTab === 'document' && (
            <div className={`p-5 animate-[fadeIn_0.3s_ease]`}>
              <div className={`mb-[20px] p-[15px] bg-[#fff3e0] rounded-[8px] border border-[#ff9800]`}>
                <p className={`m-[0] text-[#e65100] ${isDarkMode ? "!text-[#e65100]" : ""}`}>
                  <strong>Document Preview:</strong> This shows the DOCX template converted to PDF. The placeholders will be replaced with actual data when users fill out the form.
                </p>
              </div>
              
              {showDocumentPreview ? (
                <TemplateDocumentPreview 
                  templateId={template.id}
                  templateName={template.name}
                  onClose={() => setShowDocumentPreview(false)}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '40px' }}>
                  <button 
                    className={`bg-gradient-to-tr from-[#710117] to-[#a20021] text-white border-none py-[15px] px-[20px] rounded-lg text-[0.9rem] font-medium cursor-pointer transition-all duration-200 shadow-[0_8px_16px_rgba(162,0,33,0.3)] hover:from-[#5a0112] hover:to-[#85001b] hover:shadow-[0_10px_20px_rgba(162,0,33,0.4)] hover:-translate-y-[2px]`}
                    onClick={() => setShowDocumentPreview(true)}
                  >
                    📄 Load Document Preview
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Template Document Preview Component (similar to DocumentPreview but for templates)
function TemplateDocumentPreview({ templateId, templateName, onClose }) {
  const { isDarkMode } = useTheme();
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (templateId) {
      loadPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  const loadPreview = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log(`📄 Loading PDF preview for template: ${templateId}`);
      
      const response = await templateAPI.getTemplatePreview(templateId);
      
      if (response.previewUrl) {
        setPreviewUrl(response.previewUrl);
        console.log(`✅ Preview URL generated: ${response.previewUrl}`);
      } else {
        throw new Error('No preview URL received');
      }
      
    } catch (error) {
      console.error('❌ Error loading template preview:', error);
      setError(error.message || 'Failed to load template preview');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    loadPreview();
  };

  if (!templateId) {
    return null;
  }

  return (
    <div style={{ 
      position: 'relative',
      backgroundColor: 'white',
      borderRadius: '8px',
      border: '1px solid #e9ecef',
      overflow: 'hidden',
      minHeight: '600px'
    }}>
      <div style={{
        padding: '16px 20px',
        backgroundColor: '#f8f9fa',
        borderBottom: '1px solid #e9ecef',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '16px', color: '#495057' }}>
            📄 {templateName} Preview
          </h4>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {previewUrl && (
            <button 
              onClick={handleRefresh}
              style={{
                padding: '6px 12px',
                backgroundColor: '#6c757d',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
              title="Refresh Preview"
            >
              🔄 Refresh
            </button>
          )}
          <button 
            onClick={onClose}
            style={{
              padding: '6px 12px',
              backgroundColor: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px'
            }}
            title="Close Preview"
          >
            ✕ Close
          </button>
        </div>
      </div>

      <div style={{ minHeight: '550px', position: 'relative' }}>
        {loading && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center'
          }}>
            <div className="loading-spinner" style={{ marginBottom: '16px' }}></div>
            <p style={{ margin: 0, color: '#6c757d' }}>Converting DOCX to PDF...</p>
            <small style={{ color: '#adb5bd' }}>This may take a few moments</small>
          </div>
        )}

        {error && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            maxWidth: '400px'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
            <h4 style={{ margin: '0 0 8px 0', color: '#dc3545' }}>Failed to Load Preview</h4>
            <p style={{ margin: '0 0 16px 0', color: '#6c757d' }}>{error}</p>
            <button 
              onClick={handleRefresh}
              style={{
                padding: '8px 16px',
                backgroundColor: '#0d6efd',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Try Again
            </button>
          </div>
        )}

        {previewUrl && !loading && !error && (
          <object 
            data={previewUrl} 
            type="application/pdf" 
            width="100%" 
            height="550px"
            style={{ border: 'none' }}
            onLoad={() => console.log('📄 PDF preview loaded successfully')}
          >
            <p style={{ padding: '20px', textAlign: 'center', color: '#6c757d' }}>
              Unable to display PDF preview. 
              <a 
                href={previewUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ color: '#0d6efd', marginLeft: '4px' }}
              >
                Click here to open in a new tab
              </a>
            </p>
          </object>
        )}
      </div>
    </div>
  );
}

// Step 4: Save
function SaveStep({ template, fieldConfigs, categories, documentCategories, selectedCategory, onCategoryChange }) {
  const { isDarkMode } = useTheme();
  // Calculate total fields from map structure
  let totalFields = 0;
  if (template.placeholders && typeof template.placeholders === 'object') {
    totalFields = Object.keys(template.placeholders).length;
  }

  // Check for signatory fields without values
  const signatoryFields = Object.keys(template.placeholders || {}).filter(
    key => template.placeholders[key].type === 'signatory'
  );

  const missingSignatoryValues = signatoryFields.filter(fieldName => {
    const config = fieldConfigs[fieldName];
    return !config || !config.signatoryValue || config.signatoryValue.trim() === '';
  });

  return (
    <div className={`max-w-full`}>
      <h3 className={`text-[1.2rem] font-[500] text-[#1a1a1a] ${isDarkMode ? "text-white" : ""}`}>Save and Activate Template</h3>
      <p className={`text-[0.9rem] font-[400] text-[#4a4a4a] mb-[1em]`}>Review your template configuration before making it active.</p>
      
      {missingSignatoryValues.length > 0 && (
        <div className={`bg-[#f8d7da] text-[#721c24] p-[15px] rounded-lg mb-[20px] border border-[#f5c6cb]
          `}>
          ⚠️ <strong>Missing Signatory Values:</strong> Please go back to Step 1 and fill in values for the following signatory fields: {missingSignatoryValues.join(', ')}
        </div>
      )}
      
      <div className={`bg-[rgba(0,0,0,0.03)] border border-[rgba(0,0,0,0.15)] rounded-lg p-[20px] mb-[20px] ${isDarkMode ? "!border-[rgba(255,255,255,0.2)] !bg-[#252525]" : ""}`}>
        <h4 className={`text-[#373a3d] text-[1.2rem] font-[600] m-[0_0_16px_0] ${isDarkMode ? "!text-white !font-[500]" : ""}`}>Template Summary</h4>
        <div className={`grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-4`}>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Name:</strong> {template.name}
          </div>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Description:</strong> {template.description || 'No description'}
          </div>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Category:</strong>
            <select
              className={`w-full py-3.5 px-4 border-[2px] border-[rgba(0,0,0,0.3)] rounded-[10px] text-[0.8rem] cursor-pointer transition-all duration-300 ease-in-out bg-white shadow-[0_2px_4px_rgba(0,0,0,0.02)] mt-[10px] inline-block outline-none hover:border-[#c61616] focus:border-[#c61616] ${isDarkMode ? "!bg-[#333333] border-[rgba(255,255,255,0.3)]" : ""}`}
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              
            >
              <option className='text-[0.8rem]' value="">No category</option>
              {documentCategories.map(cat => (
                <option className='text-[0.8rem]' key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Total Fields:</strong> {totalFields}
          </div>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Categories:</strong> {categories ? categories.length : 0}
          </div>
          <div className={`p-[12px] bg-[#f8f9fa] rounded-[6px] border border-[rgba(0,0,0,0.3)] ${isDarkMode ? "!bg-[#333333] !border-[rgba(255,255,255,0.15)]" : ""}`}>
            <strong className={`text-[#495057] ${isDarkMode ? "text-white font-[500]" : ""}`}>Signatory Fields:</strong> {signatoryFields.length} {missingSignatoryValues.length > 0 ? '(⚠️ Incomplete)' : '(✅ Complete)'}
          </div>
        </div>
      </div>
      
      <div className={`bg-[#fff3cd] border border-[#e9c756] rounded-lg p-5`}>
        <h4 className={`m-[0_0_12px_0] text-[1.1rem] font-[600] text-[#856404]`}>⚠️ Important</h4>
        <p className={`ml-2 !text-[#856404] leading-[1.5]`}>Once activated, this template will be available to users. Make sure all configurations are correct before proceeding.</p>
      </div>
    </div>
  );
}

export default TemplateEditor;
