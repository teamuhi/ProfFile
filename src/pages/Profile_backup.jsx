import '../App.css';
import '../css/Profile.css';
import '../css/ProfileModern.css';
import DocsList from '../components/DocsList';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import apiService from '../services/apiService';
import profileDefaultImg from '../assets/profile-default-img.png';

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

function Profile(){
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');

  // Section state and handlers
  const [sections, setSections] = useState([]);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [selectedSection, setSelectedSection] = useState('');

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
    department: '',
    campus: '',
    employmentStatus: '',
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
  const getAddressName = (collection, code) => {
    if (!code) return '';
    const item = collection.find(item => item.code === code);
    return item ? item.name : code;
  };

  const getFullAddress = (addressData) => {
    if (!addressData) return '';
    
    const parts = [];
    if (addressData.houseNumber) parts.push(addressData.houseNumber);
    if (addressData.street) parts.push(addressData.street);
    if (addressData.barangay) parts.push(getAddressName(barangays, addressData.barangay));
    if (addressData.city) parts.push(getAddressName(cities, addressData.city));
    if (addressData.province) parts.push(getAddressName(provinces, addressData.province));
    if (addressData.region) parts.push(getAddressName(regions, addressData.region));
    
    return parts.filter(part => part.trim()).join(', ');
  };

  // Load user profile data
  useEffect(() => {
    const loadProfileData = async () => {
      if (!user) return;
      
      try {
        setLoading(true);
        const userData = await apiService.getUserProfile();
        
        if (userData.success && userData.data) {
          setProfileData({
            firstName: userData.data.firstName || '',
            middleName: userData.data.middleName || '',
            lastName: userData.data.lastName || '',
            sex: userData.data.sex || '',
            birthDate: userData.data.birthDate || '',
            placeOfBirth: userData.data.placeOfBirth || '',
            contactNumber: userData.data.contactNumber || '',
            civilStatus: userData.data.civilStatus || '',
            department: userData.data.department || '',
            campus: userData.data.campus || '',
            employmentStatus: userData.data.employmentStatus || '',
            address: {
              houseNumber: userData.data.address?.houseNumber || '',
              street: userData.data.address?.street || '',
              region: userData.data.address?.region || '',
              province: userData.data.address?.province || '',
              city: userData.data.address?.city || '',
              barangay: userData.data.address?.barangay || '',
              zipCode: userData.data.address?.zipCode || ''
            }
          });
          
          // Set profile picture URL if available (try multiple sources)
          console.log('Profile data:', userData.data);
          const pictureUrl = userData.data.GoogleProfilePictureURL || 
                            userData.data.user?.photoURL || 
                            user?.photoURL;
          
          if (pictureUrl) {
            console.log('Setting profile picture URL:', pictureUrl);
            setProfilePictureUrl(pictureUrl);
          } else {
            console.log('No profile picture URL found in any source');
          }
        }
      } catch (error) {
        console.error('Error loading profile data:', error);
        // Still try to get picture from auth context if API fails
        if (user?.photoURL) {
          setProfilePictureUrl(user.photoURL);
        }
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
      // Handle nested fields like address.houseNumber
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
      const result = await apiService.updateUserProfile(profileData);
      
      if (result.success) {
        setIsEditing(false);
        console.log('Profile updated successfully');
      } else {
        console.error('Failed to update profile:', result.error);
      }
    } catch (error) {
      console.error('Error updating profile:', error);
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
    setSections(sections.filter(sec => sec !== section));
  };

  return(
    <>
      <div className="main-page-vertical-container">
        <TopNavBar />
        <div className="main-page-horizontal-container">
          <SideBar />
          <div className="main-content">
            {/* <DocsList /> */}
            <div className="main-content-right-side">
              <div className="overlay"></div>
              <div className="profile-card-container">
                {loading && !isEditing ? (
                  <div style={{
                    display: 'flex', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    height: '200px',
                    fontSize: '1.2rem',
                    color: '#666'
                  }}>
                    Loading profile data...
                  </div>
                ) : (
                <form action="#" method="post">
                  {/* Modern Profile Header */}
                  <div className="profile-modern-header">
                    <div className="profile-header-content">
                      <div className="profile-avatar-section">
                        <div className="profile-avatar-container">
                          <img 
                            src={profilePictureUrl || user?.photoURL || profileDefaultImg} 
                            alt="Profile Picture" 
                            className="profile-avatar"
                            onError={(e) => {
                              console.log('Profile picture failed to load, trying auth photoURL or default');
                              // Try user.photoURL as fallback, then default
                              if (e.target.src !== (user?.photoURL || profileDefaultImg)) {
                                e.target.src = user?.photoURL || profileDefaultImg;
                              } else if (e.target.src !== profileDefaultImg) {
                                e.target.src = profileDefaultImg;
                              }
                            }}
                            onLoad={() => {
                              console.log('Profile picture loaded successfully:', profilePictureUrl || user?.photoURL || 'default');
                            }}
                          />
                        </div>
                        <div className="profile-basic-info">
                          <h1 className="profile-name">
                            {user?.displayName || `${profileData.firstName} ${profileData.lastName}`.trim() || 'User'}
                          </h1>
                          <p className="profile-email">{user?.email}</p>
                          <div className="profile-stats">
                            <div className="stat-item">
                              <span className="stat-label">Department</span>
                              <span className="stat-value">{profileData.department || 'Not specified'}</span>
                            </div>
                            <div className="stat-item">
                              <span className="stat-label">Campus</span>
                              <span className="stat-value">{profileData.campus || 'Not specified'}</span>
                            </div>
                            <div className="stat-item">
                              <span className="stat-label">Employment</span>
                              <span className="stat-value">{profileData.employmentStatus || 'Not specified'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="profile-actions">
                        {!isEditing ? (
                          <button 
                            type="button" 
                            className="btn-primary edit-profile-btn"
                            onClick={handleEditProfile}
                            disabled={loading}
                          >
                            Edit Profile
                          </button>
                        ) : (
                          <div className="edit-actions">
                            <button 
                              type="button" 
                              className="btn-success save-profile-btn"
                              onClick={handleSaveProfile}
                              disabled={loading}
                            >
                              {loading ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button 
                              type="button" 
                              className="btn-secondary cancel-edit-btn"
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
                  <div className="profile-content-grid">
                    
                    {/* Personal Information Card */}
                    <div className="profile-info-card">
                      <div className="card-header">
                        <h3>Personal Information</h3>
                      </div>
                      <div className="card-content">
                        <div className="info-row">
                          <div className="info-field">
                            <label htmlFor="prof-first-name">First Name</label>
                            <input 
                              type="text" 
                              id='prof-first-name' 
                              value={profileData.firstName}
                              onChange={(e) => handleInputChange('firstName', e.target.value)}
                              placeholder='Enter First Name' 
                              maxLength={20}
                              disabled={!isEditing}
                            />
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-middle-name">Middle Name</label>
                            <input 
                              type="text" 
                              id='prof-middle-name' 
                              value={profileData.middleName}
                              onChange={(e) => handleInputChange('middleName', e.target.value)}
                              placeholder='Enter Middle Name' 
                              maxLength={20}
                              disabled={!isEditing}
                            />
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-last-name">Last Name</label>
                            <input 
                              type="text" 
                              id='prof-last-name' 
                              value={profileData.lastName}
                              onChange={(e) => handleInputChange('lastName', e.target.value)}
                              placeholder='Enter Last Name' 
                              maxLength={20}
                              disabled={!isEditing}
                            />
                          </div>
                        </div>
                        <div className="info-row">
                          <div className="info-field">
                            <label htmlFor="prof-sex">Sex</label>
                            <select 
                              name="prof-sex" 
                              id="prof-sex"
                              value={profileData.sex}
                              onChange={(e) => handleInputChange('sex', e.target.value)}
                              disabled={!isEditing}
                            >
                              <option value="">Select Sex</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                            </select>
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-birth-date">Birth Date</label>
                            <input 
                              type="date" 
                              id='prof-birth-date' 
                              value={profileData.birthDate}
                              onChange={(e) => handleInputChange('birthDate', e.target.value)}
                              disabled={!isEditing}
                            />
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-civil-status">Civil Status</label>
                            <select 
                              name="prof-civil-status" 
                              id="prof-civil-status"
                              value={profileData.civilStatus}
                              onChange={(e) => handleInputChange('civilStatus', e.target.value)}
                              disabled={!isEditing}
                            >
                              <option value="">Select Civil Status</option>
                              <option value="Single">Single</option>
                              <option value="Married">Married</option>
                              <option value="Divorced">Divorced</option>
                              <option value="Widowed">Widowed</option>
                            </select>
                          </div>
                        </div>
                        <div className="info-row">
                          <div className="info-field full-width">
                            <label htmlFor="prof-place-birth">Place of Birth</label>
                            <input 
                              type="text" 
                              id='prof-place-birth' 
                              value={profileData.placeOfBirth}
                              onChange={(e) => handleInputChange('placeOfBirth', e.target.value)}
                              placeholder='Enter Place of Birth'
                              disabled={!isEditing}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Contact Information Card */}
                    <div className="profile-info-card">
                      <div className="card-header">
                        <h3>Contact Information</h3>
                      </div>
                      <div className="card-content">
                        <div className="info-row">
                          <div className="info-field">
                            <label htmlFor="prof-contact">Contact Number</label>
                            <input 
                              type="text" 
                              id='prof-contact' 
                              value={profileData.contactNumber}
                              onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                              placeholder='Enter Contact Number' 
                              maxLength={20}
                              disabled={!isEditing}
                            />
                          </div>
                        </div>
                        <div className="info-row">
                          <div className="info-field full-width">
                            <label htmlFor="prof-address">Address</label>
                            {!isEditing ? (
                              <input 
                                type="text" 
                                id='prof-address' 
                                value={getFullAddress(profileData.address)}
                                placeholder='Complete Address'
                                disabled={true}
                                readOnly
                              />
                            ) : (
                              <div className="address-inputs">
                                <div className="address-row">
                                  <input
                                    type="text"
                                    placeholder="House Number"
                                    value={profileData.address.houseNumber || ''}
                                    onChange={(e) => handleInputChange('address.houseNumber', e.target.value)}
                                  />
                                  <input
                                    type="text"
                                    placeholder="Street"
                                    value={profileData.address.street || ''}
                                    onChange={(e) => handleInputChange('address.street', e.target.value)}
                                  />
                                </div>
                                <div className="address-row">
                                  <select
                                    value={profileData.address.region || ''}
                                    onChange={(e) => handleAddressChange('region', e.target.value)}
                                  >
                                    <option value="">Select Region</option>
                                    {regions.map(region => (
                                      <option key={region.region_code} value={region.region_code}>
                                        {region.region_name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={profileData.address.province || ''}
                                    onChange={(e) => handleAddressChange('province', e.target.value)}
                                    disabled={!profileData.address.region}
                                  >
                                    <option value="">Select Province</option>
                                    {addressOptions.provinces.map(province => (
                                      <option key={province.province_code} value={province.province_code}>
                                        {province.province_name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="address-row">
                                  <select
                                    value={profileData.address.city || ''}
                                    onChange={(e) => handleAddressChange('city', e.target.value)}
                                    disabled={!profileData.address.province}
                                  >
                                    <option value="">Select City/Municipality</option>
                                    {addressOptions.cities.map(city => (
                                      <option key={city.city_code} value={city.city_code}>
                                        {city.city_name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={profileData.address.barangay || ''}
                                    onChange={(e) => handleAddressChange('barangay', e.target.value)}
                                    disabled={!profileData.address.city}
                                  >
                                    <option value="">Select Barangay</option>
                                    {addressOptions.barangays.map(barangay => (
                                      <option key={barangay.brgy_code} value={barangay.brgy_code}>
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
                    <div className="profile-info-card">
                      <div className="card-header">
                        <h3>Employment Information</h3>
                      </div>
                      <div className="card-content">
                        <div className="info-row">
                          <div className="info-field">
                            <label htmlFor="prof-department">Department</label>
                            <select 
                              name="prof-department" 
                              id="prof-department"
                              value={profileData.department}
                              onChange={(e) => handleInputChange('department', e.target.value)}
                              disabled={!isEditing}
                            >
                              <option value="">Select Department</option>
                              <option value="CICT">CICT</option>
                              <option value="CAS">CAS</option>
                              <option value="COE">COE</option>
                              <option value="CBA">CBA</option>
                              <option value="CET">CET</option>
                            </select>
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-campus">Campus</label>
                            <select 
                              name="prof-campus" 
                              id="prof-campus"
                              value={profileData.campus}
                              onChange={(e) => handleInputChange('campus', e.target.value)}
                              disabled={!isEditing}
                            >
                              <option value="">Select Campus</option>
                              <option value="Main Campus">Main Campus</option>
                              <option value="Bustos Campus">Bustos Campus</option>
                              <option value="Hagonoy Campus">Hagonoy Campus</option>
                              <option value="Meneses Campus">Meneses Campus</option>
                              <option value="San Rafael Campus">San Rafael Campus</option>
                              <option value="Sarmiento Campus">Sarmiento Campus</option>
                            </select>
                          </div>
                          <div className="info-field">
                            <label htmlFor="prof-employment-status">Employment Status</label>
                            <select 
                              name="prof-employment-status" 
                              id="prof-employment-status"
                              value={profileData.employmentStatus}
                              onChange={(e) => handleInputChange('employmentStatus', e.target.value)}
                              disabled={!isEditing}
                            >
                              <option value="">Select Employment Status</option>
                              <option value="Regular">Regular</option>
                              <option value="Contractual">Contractual</option>
                              <option value="Part-time">Part-time</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                  </div>

                  {/* Academic Information Section */}
                  <div className="academic-cards-section">
                    
                    {/* Subjects Card */}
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

                    {/* Sections Card */}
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
                    
                  </div>

                  {/* Modals Section */}
                  <div className="modals-section">
                      <div className="cols">
                        <div className="input-wrapper">
                          <label htmlFor="prof-first-name">First Name: </label>
                          <input 
                            type="text" 
                            id='prof-first-name' 
                            value={profileData.firstName}
                            onChange={(e) => handleInputChange('firstName', e.target.value)}
                            placeholder='Enter First Name' 
                            maxLength={20}
                            disabled={!isEditing}
                          />
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-middle-name">Middle Name:</label>
                          <input 
                            type="text" 
                            id='prof-middle-name' 
                            value={profileData.middleName}
                            onChange={(e) => handleInputChange('middleName', e.target.value)}
                            placeholder='Enter Middle Name' 
                            maxLength={20}
                            disabled={!isEditing}
                          />
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-last-name">Last Name:</label>
                          <input 
                            type="text" 
                            id='prof-last-name' 
                            value={profileData.lastName}
                            onChange={(e) => handleInputChange('lastName', e.target.value)}
                            placeholder='Enter Last Name' 
                            maxLength={20}
                            disabled={!isEditing}
                          />
                        </div>
                      </div>
                      <div className="cols">
                        <div className="input-wrapper">
                          <label htmlFor="prof-contact">Contact Number: </label>
                          <input 
                            type="text" 
                            id='prof-contact' 
                            value={profileData.contactNumber}
                            onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                            placeholder='Enter Contact Number' 
                            maxLength={20}
                            disabled={!isEditing}
                          />
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-sex">Sex:</label>
                          <select 
                            name="prof-sex" 
                            id="prof-sex"
                            value={profileData.sex}
                            onChange={(e) => handleInputChange('sex', e.target.value)}
                            disabled={!isEditing}
                          >
                            <option value="">Select Sex</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                          </select>
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-department">Department:</label>
                          <select 
                            name="prof-department" 
                            id="prof-department"
                            value={profileData.department}
                            onChange={(e) => handleInputChange('department', e.target.value)}
                            disabled={!isEditing}
                          >
                            <option value="">Select Department</option>
                            <option value="CICT">CICT</option>
                            <option value="CAS">CAS</option>
                            <option value="COE">COE</option>
                            <option value="CBA">CBA</option>
                            <option value="CET">CET</option>
                          </select>
                        </div>
                      </div>
                      <div className="cols">
                        <div className="input-wrapper">
                          <label htmlFor="prof-birth-date">Birth Date:</label>
                          <input 
                            type="date" 
                            id='prof-birth-date' 
                            value={profileData.birthDate}
                            onChange={(e) => handleInputChange('birthDate', e.target.value)}
                            disabled={!isEditing}
                          />
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-civil-status">Civil Status:</label>
                          <select 
                            name="prof-civil-status" 
                            id="prof-civil-status"
                            value={profileData.civilStatus}
                            onChange={(e) => handleInputChange('civilStatus', e.target.value)}
                            disabled={!isEditing}
                          >
                            <option value="">Select Civil Status</option>
                            <option value="Single">Single</option>
                            <option value="Married">Married</option>
                            <option value="Divorced">Divorced</option>
                            <option value="Widowed">Widowed</option>
                          </select>
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-employment-status">Employment Status:</label>
                          <select 
                            name="prof-employment-status" 
                            id="prof-employment-status"
                            value={profileData.employmentStatus}
                            onChange={(e) => handleInputChange('employmentStatus', e.target.value)}
                            disabled={!isEditing}
                          >
                            <option value="">Select Employment Status</option>
                            <option value="Regular">Regular</option>
                            <option value="Contractual">Contractual</option>
                            <option value="Part-time">Part-time</option>
                          </select>
                        </div>
                      </div>
                      <div className="cols">
                        <div className="input-wrapper">
                          <label htmlFor="prof-place-birth">Place of Birth:</label>
                          <input 
                            type="text" 
                            id='prof-place-birth' 
                            value={profileData.placeOfBirth}
                            onChange={(e) => handleInputChange('placeOfBirth', e.target.value)}
                            placeholder='Enter Place of Birth'
                            disabled={!isEditing}
                          />
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-campus">Campus:</label>
                          <select 
                            name="prof-campus" 
                            id="prof-campus"
                            value={profileData.campus}
                            onChange={(e) => handleInputChange('campus', e.target.value)}
                            disabled={!isEditing}
                          >
                            <option value="">Select Campus</option>
                            <option value="Main Campus">Main Campus</option>
                            <option value="Bustos Campus">Bustos Campus</option>
                            <option value="Hagonoy Campus">Hagonoy Campus</option>
                            <option value="Meneses Campus">Meneses Campus</option>
                            <option value="San Rafael Campus">San Rafael Campus</option>
                            <option value="Sarmiento Campus">Sarmiento Campus</option>
                          </select>
                        </div>
                        <div className="input-wrapper">
                          <label htmlFor="prof-address">Address:</label>
                          {!isEditing ? (
                            <input 
                              type="text" 
                              id='prof-address' 
                              value={getFullAddress(profileData.address)}
                              placeholder='Complete Address'
                              disabled={true}
                              readOnly
                            />
                          ) : (
                            <div className="address-inputs">
                              <div className="address-row">
                                <input
                                  type="text"
                                  placeholder="House Number"
                                  value={profileData.address.houseNumber || ''}
                                  onChange={(e) => handleInputChange('address.houseNumber', e.target.value)}
                                />
                                <input
                                  type="text"
                                  placeholder="Street"
                                  value={profileData.address.street || ''}
                                  onChange={(e) => handleInputChange('address.street', e.target.value)}
                                />
                              </div>
                              <div className="address-row">
                                <select
                                  value={profileData.address.region || ''}
                                  onChange={(e) => handleAddressChange('region', e.target.value)}
                                >
                                  <option value="">Select Region</option>
                                  {regions.map(region => (
                                    <option key={region.region_code} value={region.region_code}>
                                      {region.region_name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={profileData.address.province || ''}
                                  onChange={(e) => handleAddressChange('province', e.target.value)}
                                  disabled={!profileData.address.region}
                                >
                                  <option value="">Select Province</option>
                                  {addressOptions.provinces.map(province => (
                                    <option key={province.province_code} value={province.province_code}>
                                      {province.province_name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="address-row">
                                <select
                                  value={profileData.address.city || ''}
                                  onChange={(e) => handleAddressChange('city', e.target.value)}
                                  disabled={!profileData.address.province}
                                >
                                  <option value="">Select City/Municipality</option>
                                  {addressOptions.cities.map(city => (
                                    <option key={city.city_code} value={city.city_code}>
                                      {city.city_name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={profileData.address.barangay || ''}
                                  onChange={(e) => handleAddressChange('barangay', e.target.value)}
                                  disabled={!profileData.address.city}
                                >
                                  <option value="">Select Barangay</option>
                                  {addressOptions.barangays.map(barangay => (
                                    <option key={barangay.brgy_code} value={barangay.brgy_code}>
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

                </form>
                )}

                {/* Modals - Outside form for proper z-index stacking */}
                {showModal && (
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
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default Profile;