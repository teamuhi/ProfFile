import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import '../css/DynamicTableField.css';

/**
 * DynamicTableField - Component for handling dynamic table rows in forms
 * Allows users to add/remove rows for table-based input fields
 */
function DynamicTableField({ 
  groupName, 
  fields, 
  value = [], 
  onChange, 
  minRows = 1, 
  maxRows = 10,
  isRequired = false 
}) {
  const { isDarkMode } = useTheme();
  const [rows, setRows] = useState(value.length > 0 ? value : [createEmptyRow()]);

  // Create an empty row object based on field definitions
  function createEmptyRow() {
    const row = {};
    fields.forEach(field => {
      row[field.name] = '';
    });
    return row;
  }

  // Update parent component when rows change
  useEffect(() => {
    onChange(rows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // Handle field value change in a specific row
  const handleFieldChange = (rowIndex, fieldName, newValue) => {
    const updatedRows = [...rows];
    updatedRows[rowIndex][fieldName] = newValue;
    setRows(updatedRows);
  };

  // Add a new row
  const handleAddRow = () => {
    if (rows.length < maxRows) {
      setRows([...rows, createEmptyRow()]);
    }
  };

  // Remove a row
  const handleRemoveRow = (rowIndex) => {
    if (rows.length > minRows) {
      const updatedRows = rows.filter((_, index) => index !== rowIndex);
      setRows(updatedRows);
    }
  };

  // Render input field based on data type
  const renderFieldInput = (field, rowIndex, value, isDarkMode) => {
    const fieldValue = value || '';
    const dataType = field.dataType || 'text';
    const fieldLabel = field.label || field.name;
    
    const inputProps = {
      value: fieldValue,
      onChange: (e) => handleFieldChange(rowIndex, field.name, e.target.value),
      className: `table-field-input ${isDarkMode ? 'dark' : 'light'}`,
      placeholder: `Enter ${fieldLabel}`,
      required: field.isRequired
    };

    switch (dataType) {
      case 'number':
        return <input type="number" {...inputProps} />;
      case 'date':
        return <input type="date" {...inputProps} />;
      case 'email':
        return <input type="email" {...inputProps} />;
      case 'textarea':
        return <textarea {...inputProps} rows={2} />;
      case 'dropdown':
        return (
          <select {...inputProps}>
            <option value="">Select...</option>
            {field.options && field.options.map((opt, idx) => (
              <option key={idx} value={opt}>{opt}</option>
            ))}
          </select>
        );
      default:
        return <input type="text" {...inputProps} />;
    }
  };

  return (
    <div className={`dynamic-table-field ${isDarkMode ? 'dark' : 'light'}`}>
      <div className={`table-header ${isDarkMode ? 'dark' : ''}`}>
        <h4 className={`table-title ${isDarkMode ? 'dark' : ''}`}>
          {groupName}
          {isRequired && <span className="required-indicator">*</span>}
        </h4>
        <button
          type="button"
          className={`add-row-btn ${isDarkMode ? 'dark' : ''}`}
          onClick={handleAddRow}
          disabled={rows.length >= maxRows}
          title={rows.length >= maxRows ? `Maximum ${maxRows} rows allowed` : 'Add Row'}
        >
          <span>+</span> Add Row
        </button>
      </div>

      <div className="table-container">
        <div className="table-responsive">
          <table className={`dynamic-table ${isDarkMode ? 'dark' : ''}`}>
            <thead>
              <tr>
                <th className="row-number-header">#</th>
                {fields.map((field, idx) => (
                  <th key={idx}>
                    {field.label || field.name}
                    {field.isRequired && <span className="required">*</span>}
                  </th>
                ))}
                <th className="actions-header">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  <td className="row-number">{rowIndex + 1}</td>
                  {fields.map((field, fieldIndex) => (
                    <td key={fieldIndex}>
                      {renderFieldInput(field, rowIndex, row[field.name], isDarkMode)}
                    </td>
                  ))}
                  <td className="actions-cell">
                    <button
                      type="button"
                      className={`remove-row-btn ${isDarkMode ? 'dark' : ''}`}
                      onClick={() => handleRemoveRow(rowIndex)}
                      disabled={rows.length <= minRows}
                      title={rows.length <= minRows ? `Minimum ${minRows} row(s) required` : 'Remove Row'}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`table-footer ${isDarkMode ? 'dark' : ''}`}>
        <small className={`table-info ${isDarkMode ? 'dark' : ''}`}>
          {rows.length} of {maxRows} rows • 
          {minRows > 0 && ` Minimum ${minRows} required`}
        </small>
      </div>
    </div>
  );
}

export default DynamicTableField;
