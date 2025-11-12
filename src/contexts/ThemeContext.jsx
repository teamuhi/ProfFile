import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('prof-file-theme');
    return savedTheme === 'dark';
  });

  useEffect(() => {
    console.log('🎨 Global Theme - Theme changed to:', isDarkMode ? 'Dark' : 'Light');
    
    document.body.classList.remove(
      'sa-admin-dark-theme', 
      'sa-admin-light-theme',
      'admin-dark-theme',
      'admin-light-theme',
      'dark-theme',
      'light-theme',
      'user-dark-theme',
      'user-light-theme',
    );

    // Add/remove dark class from document root for scrollbar styling
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add(
        'sa-admin-dark-theme',
        'admin-dark-theme',
        'dark-theme',
        'user-dark-theme',
      );
      console.log('🎨 Applied dark theme classes to body and root');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.add(
        'sa-admin-light-theme',
        'admin-light-theme',
        'light-theme',      
        'user-light-theme',
      );
      console.log('🎨 Applied light theme classes to body and root');
    }
    
    console.log('🎨 Current body classes:', document.body.className);

    localStorage.setItem('prof-file-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const newValue = !prev;
      console.log('🎨 Global theme toggle:', prev ? 'Dark → Light' : 'Light → Dark');
      return newValue;
    });
  };

  const value = {
    isDarkMode,
    toggleTheme,
    setIsDarkMode
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  
  return context;
}

export default ThemeContext;