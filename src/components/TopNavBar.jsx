import '../index.css';
import Logo from '../assets/Capstone logo 1.png';
import profileDefaultImg from '../assets/profile-default-img.png';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import apiService from '../services/apiService';
import { useTheme } from '../contexts/ThemeContext';
import { useChatbot } from '../hooks/useChatbot';

function TopNavBar() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isDarkMode, toggleTheme } = useTheme();
  const { isChatbotOpen, toggleChatbot } = useChatbot();
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const dropdownRef = useRef(null);

  const handleAccountClick = () => {
    setShowDropdown(!showDropdown);
  };

  const handleSignOut = async () => {
    try {
      await logout();
      navigate('/signInPage');
    } catch {
      // Handle logout error silently
    }
  };

  const handleSettingsClick = () => {
    setShowDropdown(false);
    navigate('/settings');
  };

  // Load user profile data
  useEffect(() => {
    const loadProfileData = async () => {
      if (!user) return;
      
      try {
        const userData = await apiService.getUserProfile();
        
        if (userData.success && userData.data) {
          const pictureUrl = userData.data.GoogleProfilePictureURL || 
                            userData.data.user?.photoURL;
          
          if (pictureUrl) {
            setProfilePictureUrl(pictureUrl);
          }

          setProfileData({
            firstName: userData.data.firstName || '',
            lastName: userData.data.lastName || '',
            email: userData.data.user?.email || user?.email || ''
          });
        }
      } catch {
        // Handle profile data loading error silently
      }
    };

    loadProfileData();
  }, [user]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  return (
    <>
      <div className={`w-full flex items-center justify-between px-2.5 py-1 rounded-bl-[10px] rounded-br-[10px] ${
        isDarkMode 
          ? 'bg-[#282828]' 
          : 'bg-white border-b-2 border-black/80'
      }`}>
        <div className="flex flex-row items-center justify-start gap-2.5">
          <img src={Logo} alt="Prof-File Logo" className="w-10 h-10 mb-0" />
          <h1 className={`text-base font-bold tracking-wide uppercase ${
            isDarkMode ? 'text-white font-medium' : 'text-[#333]'
          }`}>Prof-File</h1>
        </div>

        <div className="relative flex items-center justify-end gap-2" ref={dropdownRef}>
          {/* Chatbot Button - Only on small screens (< 640px) */}
          <button
            onClick={toggleChatbot}
            className={`h-10 w-10 rounded-full flex items-center justify-center text-lg transition-all duration-200 lg:hidden ${
              isChatbotOpen
                ? isDarkMode
                  ? 'bg-[#710117] text-white'
                  : 'bg-[#a20021] text-white'
                : isDarkMode
                ? 'bg-[#3a3a3a] text-white hover:bg-[#4a4a4a]'
                : 'bg-gray-200 text-[#282828] hover:bg-gray-300'
            }`}
            title="Open chatbot"
          >
            {isChatbotOpen ? '✕' : '💬'}
          </button>

          {/* Profile Button */}
          <div className="cursor-pointer transition-transform duration-75 hover:scale-105" onClick={handleAccountClick}>
            {(profilePictureUrl || user?.photoURL) ? (
              <img 
                src={profilePictureUrl || user?.photoURL} 
                alt="Profile" 
                className="w-10 h-10 rounded-full border-2 border-black/20 object-cover transition-colors duration-200 hover:border-black/40"
                onError={(e) => {
                  e.target.src = profileDefaultImg;
                }}
              />
            ) : (
              <ion-icon className="text-[2.7rem] cursor-pointer transition-all duration-200 hover:text-black/50 active:text-black/70 active:scale-105" name="person-circle-outline"></ion-icon>
            )}
          </div>

          {/* Dropdown Menu */}
          {showDropdown && (
            <div className={`absolute top-full right-0 rounded-2xl shadow-lg border border-black/10 min-w-[280px] z-[1000] overflow-hidden mt-2 ${
              isDarkMode ? 'bg-[#282828] shadow-white/50' : 'bg-white shadow-black/30'
            }`}>
              <div className="flex items-center p-4 bg-gradient-to-br from-[#710117] to-[#a20021] border-b border-black/10">
                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-black/10 mr-3">
                  <img 
                    src={profilePictureUrl || user?.photoURL || profileDefaultImg} 
                    alt="Profile" 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = profileDefaultImg;
                    }}
                  />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-[0.95rem] text-white mb-0.5">
                    {profileData ? `${profileData.firstName} ${profileData.lastName}`.trim() : 'User Name'}
                  </div>
                  <div className="text-[0.85rem] text-white">
                    {profileData?.email || user?.email || 'user@example.com'}
                  </div>
                </div>
              </div>
              
              <div className={`h-px m-0 ${
                isDarkMode ? 'bg-black/10' : 'bg-black/5'
              }`}></div>
              
              <div className="py-2">
                <div className={`flex items-center px-4 py-3 cursor-pointer transition-colors duration-200 text-[0.9rem] ${
                  isDarkMode ? 'text-[#374151] hover:bg-white/5' : 'text-[#282828] hover:bg-black/15'
                }`} onClick={handleSettingsClick}>
                  <ion-icon name="settings-outline" class={`text-xl mr-3 ${
                    isDarkMode ? 'text-[#b0b5c0]' : 'text-[#282828]'
                  }`}></ion-icon>
                  <span className={`font-medium ${
                    isDarkMode ? 'text-white' : 'text-[#282828]'
                  }`}>Settings</span>
                </div>
                <div className={`flex items-center px-4 py-3 cursor-pointer transition-colors duration-200 text-[0.9rem] ${
                  isDarkMode ? 'text-[#374151] hover:bg-white/5' : 'text-[#282828] hover:bg-black/15'
                }`} onClick={() => {
                  console.log('🎨 Global theme toggle clicked from TopNavBar!', { isDarkMode });
                  toggleTheme();
                }}>
                  <ion-icon name="color-palette-outline" class={`text-xl mr-3 ${
                    isDarkMode ? 'text-[#b0b5c0]' : 'text-[#282828]'
                  }`}></ion-icon>
                  <span className={`font-medium ${
                    isDarkMode ? 'text-white' : 'text-[#282828]'
                  }`}>Theme {isDarkMode ? '🌑' : '☀️'}</span>
                </div>
                <div className={`flex items-center px-4 py-3 cursor-pointer transition-colors duration-200 text-[0.9rem] mt-1 ${
                  isDarkMode ? 'hover:bg-white/5' : 'hover:bg-black/15'
                }`} onClick={handleSignOut}>
                  <ion-icon name="log-out-outline" class="text-xl mr-3 text-[#dc2626]"></ion-icon>
                  <span className="font-medium text-[#dc2626]">Sign Out</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default TopNavBar;