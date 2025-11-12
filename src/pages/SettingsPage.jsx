import '../App.css';
// import '../css/Profile.css';
// import '../css/ProfileModern.css';
import DocsList from '../components/DocsList';
import SuperAdminTopNavBar from '../components/SuperAdminTopNavBar';
import SideBar from '../components/SideBar';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../contexts/ThemeContext';
import apiService from '../services/apiService';
import profileDefaultImg from '../assets/profile-default-img.png';
import { getProfilePictureUrl, isValidProfilePictureUrl } from '../utils/profilePictureHelper';

// Import address data
import regions from '../addressJSON/region.json';
import provinces from '../addressJSON/province.json';
import cities from '../addressJSON/city.json';
import barangays from '../addressJSON/barangay.json';

const SUBJECT_LIST = [
  { code: 'IT101', title: 'Introduction to Computing' },
  { code: 'IT102', title: 'Programming Fundamentals' },
  { code: 'IT201', title: 'Data Structures' },
  { code: 'IT202', title: 'Database Systems' },
  { code: 'IT301', title: 'Web Development' },
  { code: 'IT302', title: 'Network Fundamentals' },
  { code: 'IT401', title: 'Systems Analysis and Design' }
];

const SECTION_LIST = [
  'BSIT 1A',
  'BSIT 1B',
  'BSIT 2A',
  'BSIT 2B',
  'BSIT 3A',
  'BSIT 3B',
  'BSIT 4A'
];

function SettingsPage(){
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [subjects, setSubjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');

  // Section state and handlers
  const [sections, setSections] = useState([]);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [selectedSection, setSelectedSection] = useState('');

  // Departments state
  const [departments, setDepartments] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);

  // Profile data state
  const [profileData, setProfileData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    sex: '',
    birthDate: '',
    placeOfBirth: '',
    contactNumber: '',
    civilStatus: '',
    nationality: '',
    emergencyContactName: '',
    emergencyContactNumber: '',
    department: '',
    campus: '',
    employmentStatus: '',
    employeeId: '',
    address: {
      houseNumber: '',
      street: '',
      region: '',
      province: '',
      city: '',
      barangay: '',
      zipCode: ''
    }
  });
  
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profilePictureUrl, setProfilePictureUrl] = useState('');

  // Address editing states
  const [addressOptions, setAddressOptions] = useState({
    provinces: [],
    cities: [],
    barangays: []
  });

  // Address lookup functions
  const getRegionName = (code) => {
    if (!code) return '';
    const region = regions.find(r => r.region_code === code);
    return region ? region.region_name : code;
  };

  const getProvinceName = (code) => {
    if (!code) return '';
    const province = provinces.find(p => p.province_code === code);
    return province ? province.province_name : code;
  };

  const getCityName = (code) => {
    if (!code) return '';
    const city = cities.find(c => c.city_code === code);
    return city ? city.city_name : code;
  };

  const getBarangayName = (code) => {
    if (!code) return '';
    const barangay = barangays.find(b => b.brgy_code === code);
    return barangay ? barangay.brgy_name : code;
  };

  const getFullAddress = (addressData) => {
    if (!addressData) return '';
    
    const parts = [];
    if (addressData.houseNumber) parts.push(addressData.houseNumber);
    if (addressData.street) parts.push(addressData.street);
    if (addressData.barangay) parts.push(getBarangayName(addressData.barangay));
    if (addressData.city) parts.push(getCityName(addressData.city));
    if (addressData.province) parts.push(getProvinceName(addressData.province));    
    if (addressData.region) parts.push(getRegionName(addressData.region));
    
    return parts.filter(part => part.trim()).join(', ');
  };

  // Load departments from backend
  useEffect(() => {
    const loadDepartments = async () => {
      try {
        setLoadingDepartments(true);
        const response = await apiService.getDepartments();
        if (response.data && Array.isArray(response.data)) {
          setDepartments(response.data);
        }
      } catch (error) {
        console.error('Error loading departments:', error);
      } finally {
        setLoadingDepartments(false);
      }
    };
    loadDepartments();
  }, []);

  // Load user profile data
  useEffect(() => {
    const loadProfileData = async () => {
      if (!user) return;
      
      try {
        setLoading(true);
        const response = await apiService.getUserProfile();
        
        if (response.data) {
          const userData = response.data; // Profile data from Firestore
          const authUser = response.data.user; // Auth data from Firebase Auth
          
          setProfileData({
            firstName: userData.firstName || '',
            middleName: userData.middleName || '',
            lastName: userData.lastName || '',
            sex: userData.sex || '',
            birthDate: userData.birthDate || '',
            placeOfBirth: userData.placeOfBirth || '',
            contactNumber: userData.contactNumber || '',
            civilStatus: userData.civilStatus || '',
            nationality: userData.nationality || '',
            emergencyContactName: userData.emergencyContactName || '',
            emergencyContactNumber: userData.emergencyContactNumber || '',
            department: userData.department || '',
            campus: userData.campus || '',
            employmentStatus: userData.employmentStatus || '',
            employeeId: userData.employeeId || '',
            address: {
              houseNumber: userData.address?.houseNumber || '',
              street: userData.address?.street || '',
              region: userData.address?.region || '',
              province: userData.address?.province || '',
              city: userData.address?.city || '',
              barangay: userData.address?.barangay || '',
              zipCode: userData.address?.zipCode || ''
            }
          });
          
          // Set profile picture URL using helper function
          const pictureUrl = getProfilePictureUrl(userData.GoogleProfilePictureURL, authUser?.photoURL, profileDefaultImg);
          setProfilePictureUrl(pictureUrl);
        } else {
          // No profile data found, using default values
        }
      } catch {
        // Error loading profile data
      } finally {
        setLoading(false);
      }
    };

    loadProfileData();
  }, [user]);

  // Address handlers
  const handleAddressChange = (field, value) => {
    setProfileData(prev => ({
      ...prev,
      address: {
        ...prev.address,
        [field]: value,
        // Reset dependent fields when parent changes
        ...(field === 'region' && { province: '', city: '', barangay: '' }),
        ...(field === 'province' && { city: '', barangay: '' }),
        ...(field === 'city' && { barangay: '' })
      }
    }));

    // Update dependent dropdown options
    if (field === 'region') {
      const regionProvinces = provinces.filter(p => p.region_code === value);
      setAddressOptions(prev => ({
        ...prev,
        provinces: regionProvinces,
        cities: [],
        barangays: []
      }));
    } else if (field === 'province') {
      const provinceCities = cities.filter(c => c.province_code === value);
      setAddressOptions(prev => ({
        ...prev,
        cities: provinceCities,
        barangays: []
      }));
    } else if (field === 'city') {
      const cityBarangays = barangays.filter(b => b.city_code === value);
      setAddressOptions(prev => ({
        ...prev,
        barangays: cityBarangays
      }));
    }
  };

  // Initialize address options when profile data is loaded
  useEffect(() => {
    if (profileData.address.region) {
      const regionProvinces = provinces.filter(p => p.region_code === profileData.address.region);
      setAddressOptions(prev => ({ ...prev, provinces: regionProvinces }));
      
      if (profileData.address.province) {
        const provinceCities = cities.filter(c => c.province_code === profileData.address.province);
        setAddressOptions(prev => ({ ...prev, cities: provinceCities }));
        
        if (profileData.address.city) {
          const cityBarangays = barangays.filter(b => b.city_code === profileData.address.city);
          setAddressOptions(prev => ({ ...prev, barangays: cityBarangays }));
        }
      }
    }
  }, [profileData.address.region, profileData.address.province, profileData.address.city]);

  // Profile handlers
  const handleInputChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setProfileData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setProfileData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  const handleEditProfile = () => {
    setIsEditing(true);
  };

  const handleSaveProfile = async () => {
    try {
      setLoading(true);
      const response = await apiService.updateUserProfile(profileData);
      if (response.success) {
        setIsEditing(false);
        alert('Profile updated successfully!');
      }
    } catch {
      alert('Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Subjects handlers
  const handleAddSubject = () => {
    setShowModal(true);
    setSelectedSubject('');
  };

  const handleSelectSubject = (e) => {
    setSelectedSubject(e.target.value);
  };

  const handleConfirmAdd = () => {
    const subjectObj = SUBJECT_LIST.find(subj => subj.code === selectedSubject);
    if (subjectObj && !subjects.some(s => s.code === subjectObj.code)) {
      setSubjects([...subjects, subjectObj]);
    }
    setShowModal(false);
  };

  const handleCloseModal = () => {
    setShowModal(false);
  };

  const handleRemoveSubject = (code) => {
    setSubjects(subjects.filter(subject => subject.code !== code));
  };

  // Sections handlers
  const handleAddSection = () => {
    setShowSectionModal(true);
    setSelectedSection('');
  };

  const handleSelectSection = (e) => {
    setSelectedSection(e.target.value);
  };

  const handleConfirmAddSection = () => {
    if (selectedSection && !sections.includes(selectedSection)) {
      setSections([...sections, selectedSection]);
    }
    setShowSectionModal(false);
  };

  const handleCloseSectionModal = () => {
    setShowSectionModal(false);
  };

  const handleRemoveSection = (section) => {
    setSections(sections.filter(s => s !== section));
  };

  return(
    <>
      <div className="main-page-vertical-container">
        <SuperAdminTopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className="main-content">
            <div className="main-content-right-side">
              <div className="overlay"></div>
              <div className={`w-[95%] max-w-[1200px] rounded-[15px] overflow-y-auto pt-[2em] pb-[4.5em] px-[2em] min-h-[calc(100vh-40px)] shadow-[0_0_10px_rgba(0,0,0,0.5)] ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
                {loading && !isEditing ? (
                  <div style={{
                    display: 'flex', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    height: '200px',
                    fontSize: '1.2rem',
                    color: isDarkMode ? '#ccc' : '#666'
                  }}>
                    Loading profile data...
                  </div>
                ) : (
                  <form action="#" method="post">
                    {/* Modern Profile Header */}
                    <div className="bg-[linear-gradient(-35deg,#710117,#ce1439,#710117)] rounded-[16px] p-[32px] mb-[24px] shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
                      <div className="flex justify-between items-start gap-[24px]">
                        <div className="flex gap-[50px] items-center flex-1">
                          <div className="position-relative flex-shrink-0">
                            <img 
                              src={profilePictureUrl} 
                              alt="Profile Picture" 
                              className="w-[170px] h-[170px] rounded-full border-[3px] border-solid border-[rgba(255,255,255,0.3)] shadow-[0_8px_15px_rgba(0,0,0,0.2)] object-cover ml-[2vh] flex items-center justify-center max-w-full vertical-align-middle"
                              onError={(e) => {
                                // If current image fails to load and it's not already the default, try auth photo
                                if (isValidProfilePictureUrl(user?.photoURL) && e.target.src !== user.photoURL) {
                                  e.target.src = user.photoURL;
                                } else {
                                  // Last resort: use default image
                                  e.target.src = profileDefaultImg;
                                }
                              }}
                            />
                          </div>
                          <div className="profile-basic-info">
                            <h1 className="text-[2rem] text-white font-[600] m-[0px] mb-[8px]">
                              {user?.displayName || `${profileData.firstName} ${profileData.lastName}`.trim() || 'User'}
                            </h1>
                            <p className="text-[1rem] opacity-[0.9] m-[0px] mb-[1em] text-white">{user?.email}</p>
                            <div className="flex gap-3">
                              <div className="flex flex-col shadow-[0_0_3px_#333] bg-[#f0f0f0] items-center p-[1em] text-center max-h-[130px] rounded-[8px] min-w-[100px] max-w-[150px] flex-1">
                                <span className="text-[0.875rem] font-[600] uppercase tracking-[0.5px] mb-[4px] text-[#8b4a4a]">Department</span>
                                <span className="text-[1rem] text-[#111] font-[600]">{profileData.department || 'Not specified'}</span>
                              </div>
                              <div className="flex flex-col shadow-[0_0_3px_#333] bg-[#f0f0f0] items-center p-[1em] text-center max-h-[130px] rounded-[8px] min-w-[100px] max-w-[150px] flex-1">
                                <span className="text-[0.875rem] font-[600] uppercase tracking-[0.5px] mb-[4px] text-[#8b4a4a]">Campus</span>
                                <span className="text-[1rem] text-[#111] font-[600]">{profileData.campus || 'Not specified'}</span>
                              </div>
                              <div className="flex flex-col shadow-[0_0_3px_#333] bg-[#f0f0f0] items-center p-[1em] text-center max-h-[130px] rounded-[8px] min-w-[100px] max-w-[150px] flex-1">
                                <span className="text-[0.875rem] font-[600] uppercase tracking-[0.5px] mb-[4px] text-[#8b4a4a]">Employment</span>
                                <span className="text-[1rem] text-[#111] font-[600]">{profileData.employmentStatus || 'Not specified'}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="profile-actions">
                          {!isEditing ? (
                            <button 
                              type="button" 
                              className="bg-[linear-gradient(-50deg,#f19429,#f1a043,#ffae51)] text-white shadow-[0_4px_15px_#444040] py-3 px-6 border-0 rounded-lg font-semibold cursor-pointer normal-case tracking-wide text-[0.9rem] transform-gpu translate-y-0
                              hover:-translate-y-[2px]
                              transition-transform duration-200 ease-in-out will-change-[transform]"
                              onClick={handleEditProfile}
                              disabled={loading}
                            >
                              Edit Profile
                            </button>
                          ) : (
                            <div className="flex gap-2">
                              <button 
                                type="button" 
                                className="bg-[linear-gradient(-50deg,#f19429,#f1a043,#ffae51)] text-white shadow-[0_4px_15px_#444040] py-3 px-6 border-0 rounded-lg font-semibold cursor-pointer normal-case tracking-wide text-[0.9rem] transform-gpu translate-y-0
                                hover:-translate-y-[2px]
                                transition-transform duration-200 ease-in-out will-change-[transform]"
                                onClick={handleSaveProfile}
                                disabled={loading}
                              >
                                {loading ? 'Saving...' : 'Save Changes'}
                              </button>
                              <button 
                                type="button" 
                                className="bg-[#a82222] text-white shadow-[0_4px_15px_#444040] py-3 px-6 border-0 rounded-lg font-semibold cursor-pointer normal-case tracking-wide text-[0.9rem] transform-gpu translate-y-0
                                hover:-translate-y-[2px]
                                transition-transform duration-200 ease-in-out will-change-[transform]"
                                onClick={() => setIsEditing(false)}
                                disabled={loading}
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Profile Information Cards */}
                    <div className="grid gap-[32px] mb-[32px]">
                      
                      {/* Personal Information Card */}
                      <div className={`rounded-[12px] shadow-[0_0_5px_rgba(0,0,0,0.9)] overflow-hidden transition-all duration-0.3s ease ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
                        <div className="bg-[#922c2c] py-[20px] px-[24px] shadow-[0_2px_7px_rgba(0,0,0,0.4) m-[0px] rounded-b-[10px]">
                          <h3 className='text-[1.25rem] font-[700] text-white flex items-center gap-[8px]'>Personal Information</h3>
                        </div>
                        <div className={`p-[24px] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-first-name" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>First Name</label>
                              <input 
                                type="text" 
                                id='prof-first-name' 
                                value={profileData.firstName}
                                onChange={(e) => handleInputChange('firstName', e.target.value)}
                                placeholder='Enter First Name' 
                                maxLength={20}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-middle-name" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Middle Name</label>
                              <input 
                                type="text" 
                                id='prof-middle-name' 
                                value={profileData.middleName}
                                onChange={(e) => handleInputChange('middleName', e.target.value)}
                                placeholder='Enter Middle Name' 
                                maxLength={20}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-last-name" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Last Name</label>
                              <input 
                                type="text" 
                                id='prof-last-name' 
                                value={profileData.lastName}
                                onChange={(e) => handleInputChange('lastName', e.target.value)}
                                placeholder='Enter Last Name' 
                                maxLength={20}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`} 
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-sex" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Sex</label>
                              <select 
                                name="prof-sex" 
                                id="prof-sex"
                                value={profileData.sex}
                                onChange={(e) => handleInputChange('sex', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              >
                                <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Sex</option>
                                <option value="Male" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Male</option>
                                <option value="Female" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Female</option>
                              </select>
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-birth-date" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Birth Date</label>
                              <input 
                                type="date" 
                                id='prof-birth-date' 
                                value={profileData.birthDate}
                                onChange={(e) => handleInputChange('birthDate', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              />
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-civil-status" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Civil Status</label>
                              <select 
                                name="prof-civil-status" 
                                id="prof-civil-status"
                                value={profileData.civilStatus}
                                onChange={(e) => handleInputChange('civilStatus', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              >
                                <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Civil Status</option>
                                <option value="Single" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Single</option>
                                <option value="Married" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Married</option>
                                <option value="Divorced" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Divorced</option>
                                <option value="Widowed" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Widowed</option>
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-nationality" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Nationality</label>
                              <input 
                                type="text" 
                                id='prof-nationality' 
                                value={profileData.nationality}
                                onChange={(e) => handleInputChange('nationality', e.target.value)}
                                placeholder='e.g., Filipino, American, etc.'
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px] full-width">
                              <label htmlFor="prof-place-birth" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Place of Birth</label>
                              <input 
                                type="text" 
                                id='prof-place-birth' 
                                value={profileData.placeOfBirth}
                                onChange={(e) => handleInputChange('placeOfBirth', e.target.value)}
                                placeholder='Enter Place of Birth'
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Contact Information Card */}
                      <div className={`rounded-[12px] shadow-[0_0_5px_rgba(0,0,0,0.9)] overflow-hidden transition-all duration-0.3s ease ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
                        <div className="bg-[#922c2c] py-[20px] px-[24px] shadow-[0_2px_7px_rgba(0,0,0,0.4) m-[0px] rounded-b-[10px]">
                          <h3 className='text-[1.25rem] font-[700] text-white flex items-center gap-[8px]'>Contact Information</h3>
                        </div>
                        <div className={`p-[24px] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-contact" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Contact Number</label>
                              <input 
                                type="text" 
                                id='prof-contact' 
                                value={profileData.contactNumber}
                                onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                                placeholder='Enter Contact Number' 
                                maxLength={20}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-emergency-contact-name" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Emergency Contact Person</label>
                              <input 
                                type="text" 
                                id='prof-emergency-contact-name' 
                                value={profileData.emergencyContactName}
                                onChange={(e) => handleInputChange('emergencyContactName', e.target.value)}
                                placeholder='Full name of emergency contact' 
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`} 
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-emergency-contact-number" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Emergency Contact Number</label>
                              <input 
                                type="text" 
                                id='prof-emergency-contact-number' 
                                value={profileData.emergencyContactNumber}
                                onChange={(e) => handleInputChange('emergencyContactNumber', e.target.value)}
                                placeholder='e.g., 09171234567' 
                                maxLength={20}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px] full-width">
                              <label htmlFor="prof-address" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Address</label>
                              {!isEditing ? (
                                <input 
                                  type="text" 
                                  id='prof-address' 
                                  value={getFullAddress(profileData.address)}
                                  placeholder='Complete Address'
                                  className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                  disabled={true}
                                  readOnly
                                />
                              ) : (
                                <div className="flex flex-col gap-[0.5em] w-full">
                                  <div className="flex gap-[0.5em] w-full">
                                    <input
                                      type="text"
                                      placeholder="House Number"
                                      value={profileData.address.houseNumber || ''}
                                      onChange={(e) => handleInputChange('address.houseNumber', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease flex-1 ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                    />
                                    <input
                                      type="text"
                                      placeholder="Street"
                                      value={profileData.address.street || ''}
                                      onChange={(e) => handleInputChange('address.street', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease flex-1 ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                    />
                                  </div>
                                  <div className="flex gap-[0.5em] w-full">
                                    <select
                                      value={profileData.address.region || ''}
                                      onChange={(e) => handleAddressChange('region', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] flex-1 ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                      style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                    >
                                      <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Region</option>
                                      {regions.map(region => (
                                        <option key={region.region_code} value={region.region_code} style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                          {region.region_name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={profileData.address.province || ''}
                                      onChange={(e) => handleAddressChange('province', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] flex-1 ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                      style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                      disabled={!profileData.address.region}
                                    >
                                      <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Province</option>
                                      {addressOptions.provinces.map(province => (
                                        <option key={province.province_code} value={province.province_code} style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                          {province.province_name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex gap-[0.5em] w-full">
                                    <select
                                      value={profileData.address.city || ''}
                                      onChange={(e) => handleAddressChange('city', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease flex-1 bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                      style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                      disabled={!profileData.address.province}
                                    >
                                      <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select City/Municipality</option>
                                      {addressOptions.cities.map(city => (
                                        <option key={city.city_code} value={city.city_code} style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                          {city.city_name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={profileData.address.barangay || ''}
                                      onChange={(e) => handleAddressChange('barangay', e.target.value)}
                                      className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease flex-1 bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee]'}`}
                                      style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                      disabled={!profileData.address.city}
                                    >
                                      <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Barangay</option>
                                      {addressOptions.barangays.map(barangay => (
                                        <option key={barangay.brgy_code} value={barangay.brgy_code} style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                          {barangay.brgy_name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Employment Information Card */}
                      <div className={`rounded-[12px] shadow-[0_0_5px_rgba(0,0,0,0.9)] overflow-hidden transition-all duration-0.3s ease ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-white'}`}>
                        <div className="bg-[#922c2c] py-[20px] px-[24px] shadow-[0_2px_7px_rgba(0,0,0,0.4) m-[0px] rounded-b-[10px]">
                          <h3 className='text-[1.25rem] font-[700] text-white flex items-center gap-[8px]'>Employment Information</h3>
                        </div>
                        <div className={`p-[24px] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-department" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Department</label>
                              <select 
                                name="prof-department" 
                                id="prof-department"
                                value={profileData.department}
                                onChange={(e) => handleInputChange('department', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              >
                                <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                  {loadingDepartments ? 'Loading departments...' : 'Select Department'}
                                </option>
                                {departments.length === 0 && !loadingDepartments ? (
                                  <option value="" disabled style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>No departments available</option>
                                ) : (
                                  departments.map(dept => (
                                    <option key={dept.id} value={dept.code} style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>
                                      {dept.code} - {dept.name}
                                    </option>
                                  ))
                                )}
                              </select>
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-campus" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Campus</label>
                              <select 
                                name="prof-campus" 
                                id="prof-campus"
                                value={profileData.campus}
                                onChange={(e) => handleInputChange('campus', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              >
                                <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Campus</option>
                                <option value="Main Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Main Campus</option>
                                <option value="Bustos Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Bustos Campus</option>
                                <option value="Hagonoy Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Hagonoy Campus</option>
                                <option value="Meneses Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Meneses Campus</option>
                                <option value="San Rafael Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>San Rafael Campus</option>
                                <option value="Sarmiento Campus" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Sarmiento Campus</option>
                              </select>
                            </div>
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-employment-status" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Employment Status</label>
                              <select 
                                name="prof-employment-status" 
                                id="prof-employment-status"
                                value={profileData.employmentStatus}
                                onChange={(e) => handleInputChange('employmentStatus', e.target.value)}
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease bg-[url("data:image/svg+xml,%3csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20fill=%22none%22%20viewBox=%220%200%2020%2020%22%3e%3cpath%20stroke=%22%23c62828%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%20stroke-width=%221.5%22%20d=%22m6%208%204%204%204-4%22/%3e%3c/svg%3e")] bg-no-repeat pr-[40px] appearance-none [background-position:right_12px_center] [background-size:16px_12px] disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                style={isDarkMode ? { colorScheme: 'dark' } : {}}
                                disabled={!isEditing}
                              >
                                <option value="" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Select Employment Status</option>
                                <option value="Regular" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Regular</option>
                                <option value="Contractual" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Contractual</option>
                                <option value="Part-time" style={isDarkMode ? { backgroundColor: '#1e1e1e' } : {}}>Part-time</option>
                              </select>
                            </div>
                          </div>
                            
                          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[20px] mb-[20px]">
                            <div className="flex flex-col gap-[8px]">
                              <label htmlFor="prof-employee-id" className={`text-[0.875rem] font-[600] uppercase tracking-[0.025em] ${isDarkMode ? 'text-gray-300' : 'text-[#252525]'}`}>Employee ID Number</label>
                              <input 
                                type="text" 
                                id='prof-employee-id' 
                                value={profileData.employeeId}
                                onChange={(e) => handleInputChange('employeeId', e.target.value)}
                                placeholder='e.g., EMP-2024-001234'
                                className={`outline-none py-[12px] px-[16px] border-[2px] border-solid rounded-[8px] text-[0.95rem] font-[500] transition-all duration-[300ms] ease disabled:cursor-not-allowed disabled:opacity-70 disabled:pointer-events-none ${isDarkMode ? 'bg-[#1e1e1e] border-gray-600 text-gray-200 hover:border-[#ef5350] hover:bg-[#2a2020] focus:border-[#ef5350] focus:bg-[#2a2020] disabled:hover:border-gray-600 disabled:hover:bg-[#1e1e1e]' : 'bg-white border-[#cfd0d3] text-[#222] hover:border-[#ef5350] hover:bg-[#ffebee] focus:border-[#ef5350] focus:bg-[#ffebee] disabled:hover:border-[#cfd0d3] disabled:hover:bg-white'}`}
                                disabled={!isEditing}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                      
                    </div>


                    {/* <div className="academic-cards-section">
                      
           
                      <div className="profile-info-card">
                        <div className="card-header">
                          <h3>Handle Subjects</h3>
                        </div>
                        <div className="card-content">
                          <div className="subjects-grid">
                            <div className="subjects-header">
                              <div className="subject-col">Subject Code</div>
                              <div className="subject-col">Subject Title</div>
                              <div className="subject-col">Action</div>
                            </div>
                            {subjects.map((subject, idx) => (
                              <div className="subjects-row" key={idx}>
                                <div className="subject-cell">{subject.code}</div>
                                <div className="subject-cell">{subject.title}</div>
                                <div className="subject-cell">
                                  <button
                                    type="button"
                                    className="btn-danger btn-small"
                                    onClick={() => handleRemoveSubject(subject.code)}
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            ))}
                            <div className="subjects-add-row">
                              <button className="btn-primary add-subject-btn" type="button" onClick={handleAddSubject}>
                                + Add Subject
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

          
                      <div className="profile-info-card">
                        <div className="card-header">
                          <h3>Handle Sections</h3>
                        </div>
                        <div className="card-content">
                          <div className="sections-grid">
                            <div className="sections-header">
                              <div className="section-col">Section</div>
                              <div className="section-col">Action</div>
                            </div>
                            {sections.map((section, idx) => (
                              <div className="sections-row" key={idx}>
                                <div className="section-cell">{section}</div>
                                <div className="section-cell">
                                  <button
                                    type="button"
                                    className="btn-danger btn-small"
                                    onClick={() => handleRemoveSection(section)}
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            ))}
                            <div className="sections-add-row">
                              <button className="btn-primary add-section-btn" type="button" onClick={handleAddSection}>
                                + Add Section
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                    </div> */}
                  </form>
                )}

                {/* Modals - Outside loading condition for proper z-index stacking */}
                {/* {showModal && (
                  <div className="modal-overlay">
                    <div className="modal-content">
                      <h3>Select Subject</h3>
                      <select value={selectedSubject} onChange={handleSelectSubject}>
                        <option value="" disabled>Select a subject</option>
                        {SUBJECT_LIST.map((subj, idx) => (
                          <option key={idx} value={subj.code}>
                            {subj.code} - {subj.title}
                          </option>
                        ))}
                      </select>
                      <div className='modal-buttons'>
                        <button className='btn-primary' type="button" onClick={handleConfirmAdd} disabled={!selectedSubject}>
                          Add
                        </button>
                        <button className='btn-secondary' type="button" onClick={handleCloseModal}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {showSectionModal && (
                  <div className="modal-overlay">
                    <div className="modal-content">
                      <h3>Select Section</h3>
                      <select value={selectedSection} onChange={handleSelectSection}>
                        <option value="" disabled>Select a section</option>
                        {SECTION_LIST.map((section, idx) => (
                          <option key={idx} value={section}>{section}</option>
                        ))}
                      </select>
                      <div className='modal-buttons'>
                        <button className='btn-primary' type="button" onClick={handleConfirmAddSection} disabled={!selectedSection}>
                          Add
                        </button>
                        <button className='btn-secondary' type="button" onClick={handleCloseSectionModal}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )} */}

              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default SettingsPage;