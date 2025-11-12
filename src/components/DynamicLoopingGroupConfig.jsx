import React, { useState } from 'react';
import './DynamicLoopingGroupConfig.css';

/**
 * Component for configuring dynamic looping groups in admin panel
 * Allows editing group title, max rows, and field configurations
 */
function DynamicLoopingGroupConfig({ loopingGroups, onUpdate, onRemove }) {
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingFieldId, setEditingFieldId] = useState(null);

  const handleGroupTitleChange = (groupId, newTitle) => {
    const updatedGroups = loopingGroups.map(group =>
      group.id === groupId ? { ...group, displayName: newTitle } : group
    );
    onUpdate(updatedGroups);
  };

  const handleMaxRowsChange = (groupId, maxRows) => {
    const updatedGroups = loopingGroups.map(group =>
      group.id === groupId ? { ...group, maxRows: parseInt(maxRows) || 0 } : group
    );
    onUpdate(updatedGroups);
  };

  const handleFieldDisplayNameChange = (groupId, fieldName, newDisplayName) => {
    const updatedGroups = loopingGroups.map(group => {
      if (group.id === groupId) {
        return {
          ...group,
          fields: group.fields.map(field =>
            field.name === fieldName ? { ...field, displayName: newDisplayName } : field
          )
        };
      }
      return group;
    });
    onUpdate(updatedGroups);
  };

  const handleFieldDataTypeChange = (groupId, fieldName, newDataType) => {
    const updatedGroups = loopingGroups.map(group => {
      if (group.id === groupId) {
        return {
          ...group,
          fields: group.fields.map(field =>
            field.name === fieldName ? { ...field, dataType: newDataType } : field
          )
        };
      }
      return group;
    });
    onUpdate(updatedGroups);
  };

  const handleFieldRequiredChange = (groupId, fieldName, isRequired) => {
    const updatedGroups = loopingGroups.map(group => {
      if (group.id === groupId) {
        return {
          ...group,
          fields: group.fields.map(field =>
            field.name === fieldName ? { ...field, isRequired } : field
          )
        };
      }
      return group;
    });
    onUpdate(updatedGroups);
  };

  if (!loopingGroups || loopingGroups.length === 0) {
    return (
      <div className="no-looping-groups">
        <p>No dynamic looping groups detected in this template.</p>
      </div>
    );
  }

  return (
    <div className="dynamic-looping-config">
      <h2>🔄 Dynamic Looping Groups</h2>
      <p className="subtitle">Configure grouped fields that repeat (like table rows)</p>

      {loopingGroups.map(group => (
        <div key={group.id} className="looping-group-card">
          {/* Group Header */}
          <div className="group-header">
            <div className="group-title-section">
              <label>Group Title</label>
              <input
                type="text"
                value={group.displayName}
                onChange={(e) => handleGroupTitleChange(group.id, e.target.value)}
                placeholder="e.g., Sample Records"
                maxLength="100"
              />
              <small>This will be displayed as the table header</small>
            </div>

            <div className="group-limit-section">
              <label>Max Rows Limit</label>
              <div className="limit-input-group">
                <input
                  type="number"
                  min="0"
                  value={group.maxRows}
                  onChange={(e) => handleMaxRowsChange(group.id, e.target.value)}
                  placeholder="0 for unlimited"
                />
                <span className="limit-hint">
                  {group.maxRows === 0 ? '∞ Unlimited' : `Max ${group.maxRows} rows`}
                </span>
              </div>
              <small>Set to 0 for unlimited rows</small>
            </div>

            {onRemove && (
              <button
                className="btn-remove-group"
                onClick={() => onRemove(group.id)}
                title="Remove this looping group"
              >
                ✕
              </button>
            )}
          </div>

          {/* Fields Configuration */}
          <div className="group-fields">
            <h3>Fields in "{group.displayName}"</h3>
            <div className="fields-table">
              <div className="fields-header">
                <div className="col-field-name">Field Name</div>
                <div className="col-display-name">Display Name</div>
                <div className="col-data-type">Input Type</div>
                <div className="col-required">Required</div>
              </div>

              {group.fields.map(field => (
                <div
                  key={`${group.id}-${field.name}`}
                  className="field-row"
                  onMouseEnter={() => setEditingFieldId(`${group.id}-${field.name}`)}
                  onMouseLeave={() => setEditingFieldId(null)}
                >
                  <div className="col-field-name">
                    <span className="field-name-badge">{field.name}</span>
                  </div>

                  <div className="col-display-name">
                    <input
                      type="text"
                      value={field.displayName}
                      onChange={(e) =>
                        handleFieldDisplayNameChange(group.id, field.name, e.target.value)
                      }
                      placeholder="Display name"
                      maxLength="50"
                    />
                    <small>How this field appears in forms</small>
                  </div>

                  <div className="col-data-type">
                    <select
                      value={field.dataType}
                      onChange={(e) =>
                        handleFieldDataTypeChange(group.id, field.name, e.target.value)
                      }
                    >
                      <option value="text">Text</option>
                      <option value="email">Email</option>
                      <option value="number">Number</option>
                      <option value="tel">Phone</option>
                      <option value="date">Date</option>
                      <option value="url">URL</option>
                      <option value="textarea">Textarea</option>
                    </select>
                  </div>

                  <div className="col-required">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={field.isRequired}
                        onChange={(e) =>
                          handleFieldRequiredChange(group.id, field.name, e.target.checked)
                        }
                      />
                      <span>Required</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="group-preview">
            <h3>Preview</h3>
            <div className="preview-table">
              <div className="preview-header">
                {group.fields.map(field => (
                  <div key={field.name} className="preview-cell header">
                    {field.displayName}
                    {field.isRequired && <span className="required-star">*</span>}
                  </div>
                ))}
              </div>
              <div className="preview-row">
                {group.fields.map(field => (
                  <div key={field.name} className="preview-cell">
                    <input
                      type={field.dataType === 'email' ? 'email' : field.dataType === 'number' ? 'number' : 'text'}
                      placeholder={`Enter ${field.displayName.toLowerCase()}`}
                      disabled
                    />
                  </div>
                ))}
              </div>
            </div>
            <p className="preview-note">Users will see a table like this, with ability to add more rows</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default DynamicLoopingGroupConfig;
