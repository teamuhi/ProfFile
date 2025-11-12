import { useRef, useEffect, useState } from 'react';

function FilterModal({ 
  isOpen, 
  onClose, 
  searchTerm, 
  onSearchChange, 
  selectedTemplate, 
  onTemplateChange, 
  sortBy, 
  onSortChange, 
  templates,
  isDarkMode 
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Handle dropdown toggle
  const handleTemplateDropdown = () => {
    setOpen(prev => !prev);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${isDarkMode ? 'bg-black bg-opacity-50' : 'bg-black bg-opacity-40'}`}>
      <div className={`rounded-[15px] shadow-[0_10px_40px_rgba(0,0,0,0.5)] p-[2em] w-full max-w-[500px] max-h-[80vh] overflow-y-auto ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-[1.5em]">
          <h2 className={`text-[1.5rem] font-bold ${isDarkMode ? 'text-white' : 'text-[#202020]'}`}>
            ⚙️ Filters & Search
          </h2>
          <button
            onClick={onClose}
            className={`bg-none border-none text-[1.5rem] cursor-pointer transition-all duration-200 ease-in-out rounded-[4px] flex items-center justify-center w-[40px] h-[40px] hover:text-[darkred] ${isDarkMode ? 'text-gray-400 hover:bg-[#333]' : 'text-[#666] hover:bg-gray-100'}`}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Search Section */}
        <div className="mb-[1.5em]">
          <label className={`block text-[0.9rem] font-[600] mb-[0.5em] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
            🔍 Search Documents
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Search by name, type, status..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className={`w-full py-[12px] pr-[40px] pl-[16px] border-[2px] rounded-[8px] text-[14px] transition-all duration-200 outline-none ${isDarkMode ? 'bg-[#282828] border-gray-600 text-white placeholder:text-gray-400 focus:border-[#ff6b6b]' : 'border-[#e9ecef] text-[#333] focus:border-[#a20021]'}`}
            />
            {searchTerm && (
              <button
                onClick={() => onSearchChange('')}
                className={`absolute right-[8px] top-1/2 -translate-y-1/2 bg-none border-none text-[1.1rem] cursor-pointer py-[4px] px-[6px] transition-all duration-200 ease-in-out rounded-[4px] flex items-center justify-center hover:text-[darkred] ${isDarkMode ? 'text-gray-400 hover:bg-[#333]' : 'text-[#666] hover:bg-gray-100'}`}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Template Filter Section */}
        <div className="mb-[1.5em]">
          <label className={`block text-[0.9rem] font-[600] mb-[0.5em] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
            📄 Filter by Document Template
          </label>
          <div className="relative w-full" ref={dropdownRef}>
            <div
              className={`w-full rounded-[8px] shadow-[0_0_5px_rgba(0,0,0,0.2)] cursor-pointer flex items-center justify-between px-[1em] py-[12px] transition-colors duration-[180ms] ease-in-out ${open ? "bg-[linear-gradient(-35deg,#710117,#a20021)]" : (isDarkMode ? 'bg-[#282828]' : 'bg-white')}`}
              onClick={handleTemplateDropdown}
            >
              <span className={`text-[0.9rem] transition-all duration-[180ms] ease ${open ? "text-white" : (isDarkMode ? 'text-gray-200' : 'text-[#202020]')}`}>
                {selectedTemplate ? templates.find(t => t.id === selectedTemplate)?.name : 'Select Document Template'}
              </span>
              <span className={`inline-block w-0 h-0 border-r-[6px] border-t-[5px] border-t-transparent border-b-[5px] border-b-transparent transition-all duration-300 ease-in-out ${open ? "[rotate:-90deg] border-r-[white]" : (isDarkMode ? 'border-r-gray-300' : 'border-r-[#202020]')}`}></span>
            </div>
            <ul className={`absolute max-h-[300px] overflow-y-auto top-[50px] left-0 opacity-0 pointer-events-none list-none rounded-[6px] shadow-[0_0_8px_rgba(0,0,0,0.25)] -translate-y-[10px] transition-all duration-[400ms] ease-in-out z-[999] w-full ${open ? "opacity-100 pointer-events-auto translate-y-0" : ""} ${isDarkMode ? 'bg-[#282828]' : 'bg-white'}`}>
              <li
                className={`flex items-center justify-start text-[0.9rem] p-[1em] cursor-pointer rounded-[6px] ${isDarkMode ? 'text-gray-200 hover:bg-[#333] active:bg-[#3a3a3a]' : 'text-[#202020] hover:bg-gray-100 active:bg-gray-200'}`}
                onClick={() => {
                  onTemplateChange('');
                  setOpen(false);
                }}
              >
                Template Documents (All)
              </li>
              {templates.map(template => (
                <li
                  className={`flex items-center justify-start text-[0.9rem] p-[1em] cursor-pointer rounded-[6px] ${isDarkMode ? 'text-gray-200 hover:bg-[#333] active:bg-[#3a3a3a]' : 'text-[#202020] hover:bg-gray-100 active:bg-gray-200'}`}
                  key={template.id}
                  onClick={() => {
                    onTemplateChange(template.id);
                    setOpen(false);
                  }}
                >
                  {template.name}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sort Section */}
        <div className="mb-[1.5em]">
          <label className={`block text-[0.9rem] font-[600] mb-[0.5em] ${isDarkMode ? 'text-gray-300' : 'text-[#333]'}`}>
            ↕️ Sort By
          </label>
          <select
            className={`w-full bg-[url(data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23c62828' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e)] bg-[length:16px_12px] bg-[right_12px_center] bg-no-repeat pr-[40px] appearance-none border-[2px] outline-none shadow-[0_0_5px_rgba(0,0,0,0.2)] pl-[1em] py-[12px] rounded-[8px] cursor-pointer text-[0.9rem] transition-all duration-200 ${isDarkMode ? 'bg-[#282828] text-gray-200 border-gray-600 focus:border-[#ff6b6b]' : 'bg-white text-[#202020] border-[#e9ecef] focus:border-[#a20021]'}`}
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            style={isDarkMode ? { colorScheme: 'dark' } : {}}
          >
            <option value="date-newest" style={isDarkMode ? { backgroundColor: '#282828' } : {}}>
              Date (Newest First)
            </option>
            <option value="date-oldest" style={isDarkMode ? { backgroundColor: '#282828' } : {}}>
              Date (Oldest First)
            </option>
            <option value="alphabetical" style={isDarkMode ? { backgroundColor: '#282828' } : {}}>
              Alphabetical (A-Z)
            </option>
          </select>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-300 dark:border-gray-600 pt-[1.5em] flex gap-[1em]">
          <button
            onClick={onClose}
            className={`flex-1 py-[12px] px-[1.5em] border-none rounded-[8px] font-medium text-[0.9rem] cursor-pointer transition-all duration-200 ease-in-out ${isDarkMode ? 'bg-[#282828] text-gray-200 hover:bg-[#333]' : 'bg-gray-200 text-[#202020] hover:bg-gray-300'}`}
          >
            Close
          </button>
          <button
            onClick={() => {
              onSearchChange('');
              onTemplateChange('');
              onSortChange('date-newest');
              onClose();
            }}
            className={`flex-1 py-[12px] px-[1.5em] border-none rounded-[8px] font-medium text-[0.9rem] cursor-pointer transition-all duration-200 ease-in-out ${isDarkMode ? 'bg-gray-600 text-white hover:bg-gray-700' : 'bg-gray-400 text-white hover:bg-gray-500'}`}
          >
            Reset Filters
          </button>
        </div>
      </div>
    </div>
  );
}

export default FilterModal;
