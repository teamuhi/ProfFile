import React, { useState, useEffect } from 'react';
import './DynamicTableInput.css';

/**
 * Component for users to input data into dynamic looping tables
 * Displays as a table with ability to add/remove rows
 */
function DynamicTableInput({ loopingGroup, value = [], onChange, errors = [] }) {
  const [rows, setRows] = useState(value || []);
  const [rowErrors, setRowErrors] = useState({});

  useEffect(() => {
    setRows(value || []);
  }, [value]);

  // Handle row data change
  const handleRowChange = (rowIndex, fieldName, fieldValue) => {
    const updatedRows = [...rows];
    updatedRows[rowIndex] = {
      ...updatedRows[rowIndex],
      [fieldName]: fieldValue
    };
    setRows(updatedRows);
    onChange(updatedRows);

    // Clear error for this field
    const errorKey = `${rowIndex}-${fieldName}`;
    if (rowErrors[errorKey]) {
      const newErrors = { ...rowErrors };
      delete newErrors[errorKey];
      setRowErrors(newErrors);
    }
  };

  // Add new row
  const handleAddRow = () => {
    // Check if max rows limit reached
    if (loopingGroup.maxRows > 0 && rows.length >= loopingGroup.maxRows) {
      alert(`Maximum ${loopingGroup.maxRows} rows allowed`);
      return;
    }

    const newRow = {};
    loopingGroup.fields.forEach(field => {
      newRow[field.name] = '';
    });
    const updatedRows = [...rows, newRow];
    setRows(updatedRows);
    onChange(updatedRows);
  };

  // Remove row
  const handleRemoveRow = (rowIndex) => {
    const updatedRows = rows.filter((_, index) => index !== rowIndex);
    setRows(updatedRows);
    onChange(updatedRows);

    // Clear errors for removed row
    const newErrors = { ...rowErrors };
    Object.keys(newErrors).forEach(key => {
      if (key.startsWith(`${rowIndex}-`)) {
        delete newErrors[key];
      }
    });
    setRowErrors(newErrors);
  };

  // Check if can add more rows
  const canAddMore = loopingGroup.maxRows === 0 || rows.length < loopingGroup.maxRows;

  // Get field input type
  const getInputType = (dataType) => {
    switch (dataType) {
      case 'email':
        return 'email';
      case 'tel':
      case 'phone':
        return 'tel';
      case 'number':
        return 'number';
      case 'date':
        return 'date';
      case 'url':
        return 'url';
      default:
        return 'text';
    }
  };

  // Get group-level errors
  const groupErrors = errors.filter(err => err.includes(loopingGroup.displayName));

  return (
    <div className="dynamic-table-input">
      <div className="table-header">
        <h3>{loopingGroup.displayName}</h3>
        {loopingGroup.maxRows > 0 && (
          <span className="row-count">
            {rows.length} / {loopingGroup.maxRows} rows
          </span>
        )}
      </div>

      {/* Group-level errors */}
      {groupErrors.length > 0 && (
        <div className="group-errors">
          {groupErrors.map((error, idx) => (
            <div key={idx} className="error-message">
              ⚠️ {error}
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="table-wrapper">
        <table className="dynamic-table">
          <thead>
            <tr>
              <th className="col-number">#</th>
              {loopingGroup.fields.map(field => (
                <th key={field.name} className={`col-${field.name}`}>
                  {field.displayName}
                  {field.isRequired && <span className="required-star">*</span>}
                </th>
              ))}
              <th className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="empty-row">
                <td colSpan={loopingGroup.fields.length + 2}>
                  No rows added yet. Click "Add Row" to start.
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="data-row">
                  <td className="col-number">{rowIndex + 1}</td>
                  {loopingGroup.fields.map(field => {
                    const errorKey = `${rowIndex}-${field.name}`;
                    const hasError = rowErrors[errorKey];

                    return (
                      <td key={field.name} className={`col-${field.name} ${hasError ? 'has-error' : ''}`}>
                        <div className="field-wrapper">
                          {field.dataType === 'textarea' ? (
                            <textarea
                              value={row[field.name] || ''}
                              onChange={(e) =>
                                handleRowChange(rowIndex, field.name, e.target.value)
                              }
                              placeholder={`Enter ${field.displayName.toLowerCase()}`}
                              rows="2"
                            />
                          ) : (
                            <input
                              type={getInputType(field.dataType)}
                              value={row[field.name] || ''}
                              onChange={(e) =>
                                handleRowChange(rowIndex, field.name, e.target.value)
                              }
                              placeholder={`Enter ${field.displayName.toLowerCase()}`}
                              required={field.isRequired}
                            />
                          )}
                          {hasError && (
                            <span className="field-error">{rowErrors[errorKey]}</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="col-actions">
                    <button
                      className="btn-remove-row"
                      onClick={() => handleRemoveRow(rowIndex)}
                      title="Remove this row"
                    >
                      🗑️ Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Row Button */}
      <div className="table-footer">
        <button
          className={`btn-add-row ${!canAddMore ? 'disabled' : ''}`}
          onClick={handleAddRow}
          disabled={!canAddMore}
        >
          + Add Row
        </button>
        {!canAddMore && (
          <span className="limit-reached">
            Maximum {loopingGroup.maxRows} rows reached
          </span>
        )}
      </div>

      {/* Info */}
      {rows.length > 0 && (
        <div className="table-info">
          <p>
            {rows.length} row{rows.length !== 1 ? 's' : ''} added
            {loopingGroup.maxRows > 0 && ` (max ${loopingGroup.maxRows})`}
          </p>
        </div>
      )}
    </div>
  );
}

export default DynamicTableInput;
