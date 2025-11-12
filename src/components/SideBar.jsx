import { NavLink } from "react-router-dom";
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../hooks/useAuth';
import '../index.css'

function SideBar() {
  const { isDarkMode } = useTheme();
  const { userRole } = useAuth();
  
  // Helper component for nav items
  const NavItem = ({ to, icon, label, checkPath }) => (
    <NavLink 
      to={to}
      className={({ isActive }) => {
        const active = checkPath ? (isActive || location.pathname === checkPath) : isActive;
        return `flex w-[60px] h-[65px] gap-1 flex-col justify-center items-center text-center rounded-[10px] cursor-pointer no-underline transition-all duration-200 ${
          active 
            ? 'bg-gradient-to-br from-[#710117] to-[#a20021] shadow-[0_0_10px_rgba(0,0,0,0.4)]' 
            : isDarkMode 
              ? 'hover:bg-[#414141] hover:shadow-[0_0_10px_rgba(0,0,0,0.6)]' 
              : 'hover:bg-black/20 hover:shadow-[0_0_10px_rgba(0,0,0,0.6)]'
        }`;
      }}
    >
      {({ isActive }) => {
        const active = checkPath ? (isActive || location.pathname === checkPath) : isActive;
        return (
          <>
            <ion-icon className={`w-[25px] h-[25px] ${
              active ? 'text-white' : isDarkMode ? 'text-white' : 'text-[#282828]'
            }`} name={icon}></ion-icon>
            <span className={`text-[0.6rem] font-medium leading-[9px] ${
              active ? 'text-white' : isDarkMode ? 'text-white font-medium' : 'text-[#282828] font-semibold'
            }`} dangerouslySetInnerHTML={{ __html: label }}></span>
          </>
        );
      }}
    </NavLink>
  );
  
  // Render different navigation based on role
  if (userRole === 'sadmin') {
    return (
      <div className={`min-h-full p-2 flex flex-col gap-[7px] items-center rounded-tl-[10px] rounded-tr-[10px] ${
        isDarkMode ? 'bg-[#282828]' : 'bg-white border-2 border-black/80'
      }`}>
        <NavItem to="/superadmin" icon="git-network-outline" label="Admin Panel" />
        <NavItem to="/home" icon="home" label="Home" checkPath="/home" />
        <NavItem to="/sa-data" icon="file-tray-full-outline" label="Templates" />
        <NavItem to="/sa-savedDocs" icon="bookmark" label="Saved <br/> Docs" />
        <NavItem to="/sa-tracking" icon="document-text" label="Tracking" />
        <NavItem to="/journey" icon="map-outline" label="Self <br/> Tracing" />
        <NavItem to="/sa-settings" icon="settings-outline" label="Settings" />
      </div>
    );
  }
  
  // Default user navigation
  return (
    <div className={`min-h-full p-2 flex flex-col gap-[7px] items-center rounded-tl-[10px] rounded-tr-[10px] ${
      isDarkMode ? 'bg-[#282828]' : 'bg-white border-2 border-black/80'
    }`}>
      <NavItem to="/home" icon="home" label="Home" checkPath="/home" />
      <NavItem to="/data" icon="file-tray-full-outline" label="Templates" />
      <NavItem to="/savedDocs" icon="bookmark" label="Saved <br/> Docs" />
      <NavItem to="/tracking" icon="document-text" label="Tracking" />
      <NavItem to="/journey" icon="map-outline" label="Self <br/>Tracing" />
      <NavItem to="/settings" icon="settings-outline" label="Settings" />
    </div>
  );
}

export default SideBar;
