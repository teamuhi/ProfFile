import React, { useState } from 'react';
import '../css/TemplateFilters.css';
import { SORT_OPTIONS, getSortLabel, getStatusLabel } from '../utils/templateFilters';
import { useTheme } from '../contexts/ThemeContext';

/**
 * TemplateFilters - Reusable component for filtering and sorting templates
 * Used by both DataPage and SAData pages
 */
function TemplateFilters({
  onFilterChange,
  onSortChange,
  sortOption = SORT_OPTIONS.NAME_ASC,
  documentCategories = [],
  loadingCategories = false,
  showAdvancedFilters = false
}) {
  const { isDarkMode } = useTheme();
  const [filters, setFilters] = useState({
    searchTerm: '',
    category: '',
    status: 'all',
    hasTableGroups: null,
    minPlaceholders: undefined,
    maxPlaceholders: undefined
  });

  const [showAdvanced, setShowAdvanced] = useState(showAdvancedFilters);

  // Handle search term change
  const handleSearchChange = (value) => {
    const newFilters = { ...filters, searchTerm: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle category change
  const handleCategoryChange = (value) => {
    const newFilters = { ...filters, category: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle status filter change
  const handleStatusChange = (value) => {
    const newFilters = { ...filters, status: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle table groups filter change
  const handleTableGroupsChange = (value) => {
    const hasGroups = value === 'all' ? null : value === 'yes';
    const newFilters = { ...filters, hasTableGroups: hasGroups };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle min placeholders change
  const handleMinPlaceholdersChange = (value) => {
    const newFilters = { ...filters, minPlaceholders: value ? parseInt(value) : undefined };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle max placeholders change
  const handleMaxPlaceholdersChange = (value) => {
    const newFilters = { ...filters, maxPlaceholders: value ? parseInt(value) : undefined };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle sort change
  const handleSortChange = (value) => {
    onSortChange(value);
  };

  // Reset all filters
  const handleResetFilters = () => {
    const resetFilters = {
      searchTerm: '',
      category: '',
      status: 'all',
      hasTableGroups: null,
      minPlaceholders: undefined,
      maxPlaceholders: undefined
    };
    setFilters(resetFilters);
    onFilterChange(resetFilters);
    onSortChange(SORT_OPTIONS.NAME_ASC);
  };

  return (
    <div className={`flex flex-col gap-[0.8rem] p-[1rem_1.2rem] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#f8f9fa]'} border-b ${isDarkMode ? 'border-[#333]' : 'border-black/10'} rounded-none`}>
      {/* Search Bar */}
      <div className="flex gap-[0.8rem] flex-wrap items-center flex-col">
        <div className="relative flex items-center w-full">
          <input
            type="text"
            placeholder="Search templates..."
            value={filters.searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className={`w-full p-[0.7rem_0.9rem] pr-[2.5rem] border rounded-[6px] text-[0.9rem] transition-all duration-200 ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white placeholder:text-gray-500' : 'bg-white border-[#ddd] text-black placeholder:text-[#999]'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
            aria-label="Search templates"
          />
          {filters.searchTerm && (
            <button
              onClick={() => handleSearchChange('')}
              className={`absolute right-[0.75rem] bg-none border-none text-[1rem] cursor-pointer p-[0.25rem_0.5rem] transition-colors duration-200 flex items-center justify-center ${isDarkMode ? 'text-gray-400 hover:text-[#d08e00]' : 'text-[#999] hover:text-[#d08e00]'}`}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category and Sort Row */}
      <div className="flex gap-[0.8rem] flex-wrap items-center flex-col">
        {/* Category Selection */}
        <div className="flex flex-col gap-[0.4rem] w-full">
          <label htmlFor="category-select" className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
            Category:
          </label>
          <select
            id="category-select"
            value={filters.category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className={`w-full p-[0.7rem_0.9rem] pr-[2.5rem] border rounded-[6px] text-[0.9rem] cursor-pointer transition-all duration-200 appearance-none ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white' : 'bg-white border-[#ddd] text-black'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
            style={{
              backgroundImage: isDarkMode 
                ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23ccc' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")"
                : "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23333' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")",
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 0.75rem center',
              backgroundSize: '12px 8px'
            }}
            disabled={loadingCategories}
          >
            <option value="" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {loadingCategories ? 'Loading...' : 'All Categories'}
            </option>
            {documentCategories.length === 0 && !loadingCategories ? (
              <option value="" disabled style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
                No categories available
              </option>
            ) : (
              documentCategories.map(category => (
                <option key={category.id} value={category.id} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
                  {category.name}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Sort Selection */}
        <div className="flex flex-col gap-[0.4rem] w-full">
          <label htmlFor="sort-select" className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
            Sort by:
          </label>
          <select
            id="sort-select"
            value={sortOption}
            onChange={(e) => handleSortChange(e.target.value)}
            className={`w-full p-[0.7rem_0.9rem] pr-[2.5rem] border rounded-[6px] text-[0.9rem] cursor-pointer transition-all duration-200 appearance-none ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white' : 'bg-white border-[#ddd] text-black'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
            style={{
              backgroundImage: isDarkMode 
                ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23ccc' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")"
                : "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23333' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")",
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 0.75rem center',
              backgroundSize: '12px 8px'
            }}
          >
            <option value={SORT_OPTIONS.NAME_ASC} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.NAME_ASC)}
            </option>
            <option value={SORT_OPTIONS.NAME_DESC} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.NAME_DESC)}
            </option>
            <option value={SORT_OPTIONS.CREATED_NEWEST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.CREATED_NEWEST)}
            </option>
            <option value={SORT_OPTIONS.CREATED_OLDEST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.CREATED_OLDEST)}
            </option>
            <option value={SORT_OPTIONS.MODIFIED_NEWEST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.MODIFIED_NEWEST)}
            </option>
            <option value={SORT_OPTIONS.MODIFIED_OLDEST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.MODIFIED_OLDEST)}
            </option>
            <option value={SORT_OPTIONS.PLACEHOLDERS_MOST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.PLACEHOLDERS_MOST)}
            </option>
            <option value={SORT_OPTIONS.PLACEHOLDERS_LEAST} style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>
              {getSortLabel(SORT_OPTIONS.PLACEHOLDERS_LEAST)}
            </option>
          </select>
        </div>
      </div>

      {/* Advanced Filters Toggle */}
      <div className="flex gap-[0.8rem] flex-wrap items-center flex-col">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`w-full p-[0.7rem_1rem] border rounded-[6px] text-[0.9rem] font-[500] cursor-pointer transition-all duration-200 text-left ${isDarkMode ? 'bg-[#a20021] border-[#a20021] text-white hover:bg-[#8a001c]' : 'bg-[#a20021] border-[#a20021] text-white hover:bg-[#8a001c]'}`}
          title={showAdvanced ? 'Hide advanced filters' : 'Show advanced filters'}
        >
          {showAdvanced ? '▼ Advanced Filters' : '▶ Advanced Filters'}
        </button>
      </div>

      {/* Advanced Filters Section */}
      {showAdvanced && (
        <div className={`flex flex-col gap-[0.8rem] p-[1rem] border rounded-[6px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#444]' : 'bg-[#f8f9fa] border-[#e0e0e0]'}`}>
          {/* Status Filter */}
          <div className="flex flex-col gap-[0.4rem] w-full">
            <label htmlFor="status-select" className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
              Status:
            </label>
            <select
              id="status-select"
              value={filters.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className={`w-full p-[0.7rem_0.9rem] pr-[2.5rem] border rounded-[6px] text-[0.9rem] cursor-pointer transition-all duration-200 appearance-none ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white' : 'bg-white border-[#ddd] text-black'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
              style={{
                backgroundImage: isDarkMode 
                  ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23ccc' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")"
                  : "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23333' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 0.75rem center',
                backgroundSize: '12px 8px'
              }}
            >
              <option value="all" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>{getStatusLabel('all')}</option>
              <option value="active" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>{getStatusLabel('active')}</option>
              <option value="inactive" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>{getStatusLabel('inactive')}</option>
              <option value="draft" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>{getStatusLabel('draft')}</option>
              <option value="archived" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>{getStatusLabel('archived')}</option>
            </select>
          </div>

          {/* Table Groups Filter */}
          <div className="flex flex-col gap-[0.4rem] w-full">
            <label htmlFor="tablegroups-select" className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
              Has Tables:
            </label>
            <select
              id="tablegroups-select"
              value={filters.hasTableGroups === null ? 'all' : filters.hasTableGroups ? 'yes' : 'no'}
              onChange={(e) => handleTableGroupsChange(e.target.value)}
              className={`w-full p-[0.7rem_0.9rem] pr-[2.5rem] border rounded-[6px] text-[0.9rem] cursor-pointer transition-all duration-200 appearance-none ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white' : 'bg-white border-[#ddd] text-black'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
              style={{
                backgroundImage: isDarkMode 
                  ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23ccc' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")"
                  : "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23333' d='M1 1l5 5 5-5'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 0.75rem center',
                backgroundSize: '12px 8px'
              }}
            >
              <option value="all" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>All</option>
              <option value="yes" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>With Tables</option>
              <option value="no" style={isDarkMode ? { backgroundColor: '#2a2a2a', color: '#e0e0e0' } : {}}>Without Tables</option>
            </select>
          </div>

          {/* Placeholders Range */}
          <div className="flex flex-col gap-[0.4rem] w-full">
            <label className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>Fields Range:</label>
            <div className="flex items-center gap-[0.5rem]">
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Min"
                value={filters.minPlaceholders ?? ''}
                onChange={(e) => handleMinPlaceholdersChange(e.target.value)}
                className={`w-[70px] p-[0.7rem_0.4rem] border rounded-[6px] text-[0.9rem] transition-all duration-200 ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white placeholder:text-gray-500' : 'bg-white border-[#ddd] text-black placeholder:text-[#999]'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
                aria-label="Minimum number of fields"
              />
              <span className={`text-[0.9rem] ${isDarkMode ? 'text-gray-400' : 'text-[#666]'}`}>to</span>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Max"
                value={filters.maxPlaceholders ?? ''}
                onChange={(e) => handleMaxPlaceholdersChange(e.target.value)}
                className={`w-[70px] p-[0.7rem_0.4rem] border rounded-[6px] text-[0.9rem] transition-all duration-200 ${isDarkMode ? 'bg-[#2a2a2a] border-[#444] text-white placeholder:text-gray-500' : 'bg-white border-[#ddd] text-black placeholder:text-[#999]'} focus:outline-none ${isDarkMode ? 'focus:border-[#d08e00]' : 'focus:border-[#d08e00]'} focus:shadow-[0_0_0_2px_rgba(208,142,0,0.1)]`}
                aria-label="Maximum number of fields"
              />
            </div>
          </div>

          {/* Reset Button */}
          <button
            onClick={handleResetFilters}
            className={`w-full p-[0.7rem_1rem] border rounded-[6px] text-[0.9rem] font-[500] cursor-pointer transition-all duration-200 ${isDarkMode ? 'bg-[#a20021] border-[#a20021] text-white hover:bg-[#8a001c]' : 'bg-[#a20021] border-[#a20021] text-white hover:bg-[#8a001c]'}`}
            title="Clear all filters and sorting"
          >
            Reset All
          </button>
        </div>
      )}

      {/* Active Filters Display */}
      {(filters.searchTerm || filters.category || filters.status !== 'all' || 
        filters.hasTableGroups !== null || filters.minPlaceholders !== undefined || 
        filters.maxPlaceholders !== undefined) && (
        <div className={`flex flex-wrap items-center gap-[0.5rem] p-[0.8rem] border rounded-[6px] ${isDarkMode ? 'bg-[#1e1e1e] border-[#444]' : 'bg-[#f8f9fa] border-[#e0e0e0]'}`}>
          <span className={`text-[0.85rem] font-[600] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>Active Filters:</span>
          {filters.searchTerm && (
            <span className={`inline-flex items-center gap-[0.3rem] px-[0.6rem] py-[0.3rem] rounded-[4px] text-[0.8rem] ${isDarkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-[#e0e0e0] text-[#333]'}`}>
              Search: "{filters.searchTerm}"
              <button 
                onClick={() => handleSearchChange('')}
                className={`ml-[0.2rem] bg-none border-none cursor-pointer p-0 text-[1rem] leading-none ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#666] hover:text-[#a20021]'}`}
                aria-label="Remove search filter"
              >×</button>
            </span>
          )}
          {filters.category && (
            <span className={`inline-flex items-center gap-[0.3rem] px-[0.6rem] py-[0.3rem] rounded-[4px] text-[0.8rem] ${isDarkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-[#e0e0e0] text-[#333]'}`}>
              Category: {documentCategories.find(c => c.id === filters.category)?.name || filters.category}
              <button 
                onClick={() => handleCategoryChange('')}
                className={`ml-[0.2rem] bg-none border-none cursor-pointer p-0 text-[1rem] leading-none ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#666] hover:text-[#a20021]'}`}
                aria-label="Remove category filter"
              >×</button>
            </span>
          )}
          {filters.status !== 'all' && (
            <span className={`inline-flex items-center gap-[0.3rem] px-[0.6rem] py-[0.3rem] rounded-[4px] text-[0.8rem] ${isDarkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-[#e0e0e0] text-[#333]'}`}>
              Status: {getStatusLabel(filters.status)}
              <button 
                onClick={() => handleStatusChange('all')}
                className={`ml-[0.2rem] bg-none border-none cursor-pointer p-0 text-[1rem] leading-none ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#666] hover:text-[#a20021]'}`}
                aria-label="Remove status filter"
              >×</button>
            </span>
          )}
          {filters.hasTableGroups !== null && (
            <span className={`inline-flex items-center gap-[0.3rem] px-[0.6rem] py-[0.3rem] rounded-[4px] text-[0.8rem] ${isDarkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-[#e0e0e0] text-[#333]'}`}>
              Tables: {filters.hasTableGroups ? 'Yes' : 'No'}
              <button 
                onClick={() => handleTableGroupsChange('all')}
                className={`ml-[0.2rem] bg-none border-none cursor-pointer p-0 text-[1rem] leading-none ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#666] hover:text-[#a20021]'}`}
                aria-label="Remove table filter"
              >×</button>
            </span>
          )}
          {(filters.minPlaceholders !== undefined || filters.maxPlaceholders !== undefined) && (
            <span className={`inline-flex items-center gap-[0.3rem] px-[0.6rem] py-[0.3rem] rounded-[4px] text-[0.8rem] ${isDarkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-[#e0e0e0] text-[#333]'}`}>
              Fields: {filters.minPlaceholders ?? 0}-{filters.maxPlaceholders ?? '∞'}
              <button 
                onClick={() => {
                  handleMinPlaceholdersChange('');
                  handleMaxPlaceholdersChange('');
                }}
                className={`ml-[0.2rem] bg-none border-none cursor-pointer p-0 text-[1rem] leading-none ${isDarkMode ? 'text-gray-400 hover:text-[#ef5350]' : 'text-[#666] hover:text-[#a20021]'}`}
                aria-label="Remove fields filter"
              >×</button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default TemplateFilters;
