import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import apiService from '../services/apiService';
import profileDefaultImg from '../assets/profile-default-img.png';
import { useTheme } from '../contexts/ThemeContext';
import { getProfilePictureUrl, isValidProfilePictureUrl } from '../utils/profilePictureHelper';

// Import address data
import regions from '../addressJSON/region.json';
import provinces from '../addressJSON/province.json';
import cities from '../addressJSON/city.json';
import barangays from '../addressJSON/barangay.json';
import zipcodesData from '../addressJSON/zipcodes.ph.json';

import '../css/FirstTimeSetup.css';

const FirstTimeSetup = () => {
  const { user, logout, refreshUserProfile } = useAuth();
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const [currentStep, setCurrentStep] = useState(1);
  const [currentSubStep, setCurrentSubStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [connectionStatus, setConnectionStatus] = useState('unknown'); // 'online', 'offline', 'unknown'
  
  // User account dropdown state
  const [showDropdown, setShowDropdown] = useState(false);
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const dropdownRef = useRef(null);
  
  // Departments state
  const [departments, setDepartments] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);

  // Form data state
  const [formData, setFormData] = useState({
    // Section 1: Personal Names
    firstName: '',
    middleName: '',
    lastName: '',
    
    // Section 2: Personal Details
    sex: '',
    birthDate: '',
    placeOfBirth: '',
    contactNumber: '',
    civilStatus: '',
    nationality: '',
    emergencyContactName: '',
    emergencyContactNumber: '',
    
    // Section 3: Employment Information
    department: '',
    campus: '',
    employmentStatus: '',
    employeeId: '',
    
    // Section 4: Address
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

  // Original data state for comparison
  const [originalData, setOriginalData] = useState(null);
  
  // Save status for each step
  const [saveStatus, setSaveStatus] = useState({
    step1: 'idle', // 'idle', 'saving', 'saved', 'error'
    step2: 'idle',
    step3: 'idle',
    step4: 'idle',
    step5: 'idle'
  });

  // Address dropdown states
  const [addressOptions, setAddressOptions] = useState({
    provinces: [],
    cities: [],
    barangays: [],
    zipCodes: []
  });

  // Retry helper for Firestore operations
  const retryFirestoreOperation = useCallback(async (operation, maxRetries = 3, delay = 1000) => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if ((error.code === 'unavailable' || error.code === 'offline') && attempt < maxRetries) {
          // Check network connectivity before retrying
          try {
            await fetch('https://www.google.com/favicon.ico', { 
              method: 'HEAD',
              mode: 'no-cors',
              cache: 'no-cache'
            });
            setConnectionStatus('online');
          } catch {
            setConnectionStatus('offline');
            if (attempt === maxRetries) {
              throw new Error('Network connectivity issue detected. Please check your internet connection.');
            }
          }
          
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2; // Exponential backoff
          continue;
        }
        
        throw error; // Re-throw if max retries reached or non-retryable error
      }
    }
  }, []);

  // Helper function to get the number of sub-steps for each main step
  const getSubStepsCount = useCallback((step) => {
    switch (step) {
      case 1: return 1; // Basic info
      case 2: return 2; // Personal details (basic + additional)
      case 3: return 1; // Contact info
      case 4: return 1; // Employment info
      case 5: return 2; // Address (location + details)
      case 6: return 1; // Summary
      default: return 1;
    }
  }, []);

  // Helper function to get sub-step titles
  const getSubStepTitle = useCallback((step, subStep) => {
    switch (step) {
      case 2:
        return subStep === 1 ? 'Basic Details' : 'Additional Information';
      case 5:
        return subStep === 1 ? 'Location Details' : 'Address Details';
      default:
        return '';
    }
  }, []);

  // Helper function to calculate progress percentage including sub-steps
  const calculateProgress = useCallback(() => {
    const totalSteps = 6;
    let totalSubSteps = 0;
    let completedSubSteps = 0;
    
    // Calculate total sub-steps across all steps
    for (let i = 1; i <= totalSteps; i++) {
      totalSubSteps += getSubStepsCount(i);
    }
    
    // Calculate completed sub-steps
    for (let i = 1; i < currentStep; i++) {
      completedSubSteps += getSubStepsCount(i);
    }
    completedSubSteps += (currentSubStep - 1);
    
    return (completedSubSteps / totalSubSteps) * 100;
  }, [currentStep, currentSubStep, getSubStepsCount]);

  // Helper function to get current step display text
  const getStepDisplayText = useCallback(() => {
    const maxSubSteps = getSubStepsCount(currentStep);
    if (maxSubSteps > 1) {
      const subStepTitle = getSubStepTitle(currentStep, currentSubStep);
      return `Step ${currentStep}.${currentSubStep} of 6 - ${subStepTitle}`;
    }
    return `Step ${currentStep} of 6`;
  }, [currentStep, currentSubStep, getSubStepsCount, getSubStepTitle]);

  // Sub-step navigation handlers
  const handleSubStepNext = useCallback(() => {
    const maxSubSteps = getSubStepsCount(currentStep);
    if (currentSubStep < maxSubSteps) {
      setCurrentSubStep(prev => prev + 1);
    }
  }, [currentStep, currentSubStep, getSubStepsCount]);

  const handleSubStepPrevious = useCallback(() => {
    if (currentSubStep > 1) {
      setCurrentSubStep(prev => prev - 1);
    }
  }, [currentSubStep]);

  // Helper function to compare data for a specific step
  const hasDataChanged = useCallback((step) => {
    if (!originalData) return false;
    
    switch (step) {
      case 1:
        return (
          formData.firstName !== originalData.firstName ||
          formData.middleName !== originalData.middleName ||
          formData.lastName !== originalData.lastName
        );
      case 2:
        return (
          formData.sex !== originalData.sex ||
          formData.birthDate !== originalData.birthDate ||
          formData.placeOfBirth !== originalData.placeOfBirth ||
          formData.civilStatus !== originalData.civilStatus ||
          formData.nationality !== originalData.nationality
        );
      case 3:
        return (
          formData.contactNumber !== originalData.contactNumber ||
          formData.emergencyContactName !== originalData.emergencyContactName ||
          formData.emergencyContactNumber !== originalData.emergencyContactNumber
        );
      case 4:
        return (
          formData.department !== originalData.department ||
          formData.campus !== originalData.campus ||
          formData.employmentStatus !== originalData.employmentStatus ||
          formData.employeeId !== originalData.employeeId
        );
      case 5:
        return (
          formData.address.houseNumber !== originalData.address?.houseNumber ||
          formData.address.street !== originalData.address?.street ||
          formData.address.region !== originalData.address?.region ||
          formData.address.province !== originalData.address?.province ||
          formData.address.city !== originalData.address?.city ||
          formData.address.barangay !== originalData.address?.barangay ||
          formData.address.zipCode !== originalData.address?.zipCode
        );
      default:
        return false;
    }
  }, [formData, originalData]);

  // Helper function to get step-specific data
  const getStepData = useCallback((step) => {
    switch (step) {
      case 1:
        return {
          firstName: formData.firstName?.trim() || '',
          middleName: formData.middleName?.trim() || '',
          lastName: formData.lastName?.trim() || ''
        };
      case 2:
        return {
          sex: formData.sex || '',
          birthDate: formData.birthDate || '',
          placeOfBirth: formData.placeOfBirth?.trim() || '',
          civilStatus: formData.civilStatus || '',
          nationality: formData.nationality?.trim() || ''
        };
      case 3:
        return {
          contactNumber: formData.contactNumber?.trim() || '',
          emergencyContactName: formData.emergencyContactName?.trim() || '',
          emergencyContactNumber: formData.emergencyContactNumber?.trim() || ''
        };
      case 4:
        return {
          department: formData.department || '',
          campus: formData.campus || '',
          employmentStatus: formData.employmentStatus || '',
          employeeId: formData.employeeId?.trim() || ''
        };
      case 5:
        return {
          address: {
            houseNumber: formData.address?.houseNumber?.trim() || '',
            street: formData.address?.street?.trim() || '',
            region: formData.address?.region || '',
            province: formData.address?.province || '',
            city: formData.address?.city || '',
            barangay: formData.address?.barangay || '',
            zipCode: formData.address?.zipCode || ''
          }
        };
      default:
        return {};
    }
  }, [formData]);

  // Auto-save function for step data
  const saveStepData = useCallback(async (step) => {
    if (!user || !hasDataChanged(step)) {
      return;
    }

    const stepKey = `step${step}`;
    setSaveStatus(prev => ({ ...prev, [stepKey]: 'saving' }));

    try {
      const stepData = getStepData(step);
      const updateData = {
        ...stepData,
        email: user.email,
        updatedAt: new Date().toISOString()
      };

      await retryFirestoreOperation(
        () => apiService.updateUserProfile(updateData),
        3,
        1000
      );

      console.log(`✅ Step ${step} data saved successfully`, stepData);
      setSaveStatus(prev => ({ ...prev, [stepKey]: 'saved' }));

      // Update originalData to reflect the saved state
      setOriginalData(prev => ({
        ...prev,
        ...stepData
      }));

      // Reset save status after 3 seconds
      setTimeout(() => {
        setSaveStatus(prev => ({ ...prev, [stepKey]: 'idle' }));
      }, 3000);

    } catch (error) {
      console.error(`❌ Failed to save step ${step} data:`, error);
      setSaveStatus(prev => ({ ...prev, [stepKey]: 'error' }));
      
      // Reset error status after 5 seconds
      setTimeout(() => {
        setSaveStatus(prev => ({ ...prev, [stepKey]: 'idle' }));
      }, 5000);
    }
  }, [user, hasDataChanged, getStepData, retryFirestoreOperation]);

  // Check if user already has complete profile on mount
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

  useEffect(() => {
    const checkUserProfile = async () => {
      if (!user) return;
      
      try {
        // Check user data from backend API
        const response = await retryFirestoreOperation(
          () => apiService.getUserData()
        );
        
        if (response.data.exists) {
          const userData = response.data.user;
          
          // Check if profile is truly complete (both flag and all required fields)
          const allRequiredFields = [
            'firstName', 'lastName', 'sex', 'birthDate', 'department', 'campus',
            'employeeId', 'nationality', 'emergencyContactName', 'emergencyContactNumber'
          ];
          
          const hasAllRequiredFields = allRequiredFields.every(field => 
            userData[field] && userData[field].toString().trim() !== ''
          );
          
          const isProfileTrulyComplete = userData.profileComplete && hasAllRequiredFields;
          
          console.log('🔍 FirstTimeSetup - Profile completion check:', {
            profileCompleteFlag: userData.profileComplete,
            hasAllRequiredFields,
            isProfileTrulyComplete,
            missingFields: allRequiredFields.filter(field => !userData[field] || userData[field].toString().trim() === ''),
            willRedirect: isProfileTrulyComplete
          });
          
          if (isProfileTrulyComplete) {
            console.log('🔄 FirstTimeSetup - Profile truly complete, ProtectedRoute will handle redirect', {
              currentPath: window.location.pathname,
              isProfileTrulyComplete,
              timestamp: new Date().toISOString()
            });
            // ✅ Do NOT navigate - ProtectedRoute's isRootRoute handler will redirect
            return;
          }
          
          // If profile flag is set but missing new required fields, clear the flag
          if (userData.profileComplete && !hasAllRequiredFields) {
            console.log('🔧 FirstTimeSetup - Profile flag set but missing new required fields, will update');
          }
          
          // Load any existing partial data, including all required fields
          console.log('📝 Loading existing user data:', userData);
          
          const loadedData = {
            ...userData,
            // Ensure address object exists
            address: {
              houseNumber: '',
              street: '',
              region: '',
              province: '',
              city: '',
              barangay: '',
              zipCode: '',
              ...(userData.address || {})
            }
          };
          
          setFormData(prevData => ({
            ...prevData,
            ...loadedData
          }));
          
          // Set original data for comparison
          setOriginalData(loadedData);
          
          // Check completion of all required fields to determine starting step
          const requiredFields = {
            step1: ['firstName', 'lastName'],
            step2: ['sex', 'birthDate', 'placeOfBirth', 'civilStatus', 'nationality'],
            step3: ['contactNumber', 'emergencyContactName', 'emergencyContactNumber'],
            step4: ['employeeId', 'department', 'campus', 'employmentStatus'],
            step5: ['address.region', 'address.province', 'address.city', 'address.barangay']
          };
          
          // Determine which step to show based on completed data
          let targetStep = 1;
          
          // Check step 1 (Basic Info)
          if (requiredFields.step1.every(field => userData[field]?.trim())) {
            targetStep = 2;
            
            // Check step 2 (Personal Details)
            if (requiredFields.step2.every(field => userData[field]?.trim())) {
              targetStep = 3;
              
              // Check step 3 (Contact Information)
              if (requiredFields.step3.every(field => userData[field]?.trim())) {
                targetStep = 4;
                
                // Check step 4 (Employment)
                if (requiredFields.step4.every(field => userData[field]?.trim())) {
                  targetStep = 5;
                  
                  // Check step 5 (Address)
                  if (requiredFields.step5.every(field => {
                    const [obj, prop] = field.split('.');
                    return userData[obj]?.[prop]?.trim();
                  })) {
                    targetStep = 6; // Summary
                  }
                }
              }
            }
          }
          
          console.log('🎯 Setting initial step to:', targetStep);
          setCurrentStep(targetStep);
        }
      } catch (error) {
        // Check if this is a deleted user error
        if (error.isUserDeleted || (error.message && error.message === 'USER_DELETED')) {
          console.error('🚨 FirstTimeSetup - User account deleted, redirecting to login');
          // The apiService will handle logout and redirect, but we can also do it here as backup
          navigate('/signInPage');
          return;
        }
        
        // If still failing after retries and it's an offline issue, 
        // we can continue with empty form (offline-first approach)
        if (error.code !== 'unavailable') {
          // Only show error if it's not a connectivity issue
          setErrors({ general: 'Failed to load profile data. Starting with empty form.' });
        }
      }
    };

    checkUserProfile();
  }, [user, navigate, retryFirestoreOperation]);

  // Update address options when region/province/city changes (align with DataPDS data fields)
  useEffect(() => {
    if (formData.address.region) {
      const regionCode = formData.address.region;
      const filteredProvinces = provinces.filter(
        (province) => province.region_code === regionCode
      );
      setAddressOptions((prev) => ({ ...prev, provinces: filteredProvinces }));
    } else {
      // Clear provinces when region is cleared
      setAddressOptions((prev) => ({ ...prev, provinces: [], cities: [], barangays: [] }));
    }
  }, [formData.address.region]);

  useEffect(() => {
    if (formData.address.province) {
      const provinceCode = formData.address.province;
      const filteredCities = cities.filter(
        (city) => city.province_code === provinceCode
      );
      setAddressOptions((prev) => ({ ...prev, cities: filteredCities }));
    } else {
      // Clear cities when province is cleared
      setAddressOptions((prev) => ({ ...prev, cities: [], barangays: [] }));
    }
  }, [formData.address.province]);

  useEffect(() => {
    if (formData.address.city) {
      const cityCode = formData.address.city;
      const filteredBarangays = barangays.filter(
        (brgy) => brgy.city_code === cityCode
      );
      setAddressOptions((prev) => ({ ...prev, barangays: filteredBarangays }));
    } else {
      setAddressOptions((prev) => ({ ...prev, barangays: [] }));
    }
  }, [formData.address.city]);

  // Load user profile picture
  useEffect(() => {
    const loadProfilePicture = async () => {
      if (!user) return;
      
      try {
        const userData = await apiService.getUserProfile();
        
        if (userData.success && userData.data) {
          const pictureUrl = getProfilePictureUrl(
            userData.data.GoogleProfilePictureURL,
            userData.data.user?.photoURL || user?.photoURL,
            profileDefaultImg
          );
          
          setProfilePictureUrl(pictureUrl);
        }
      } catch (error) {
        console.warn('Failed to load profile picture:', error);
      }
    };

    loadProfilePicture();
  }, [user]);

  // Handle click outside dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showDropdown]);

  // Handle theme changes
  useEffect(() => {
    document.body.className = isDarkMode ? 'dark-theme' : 'light-theme';
    
    // Cleanup on unmount
    return () => {
      document.body.className = '';
    };
  }, [isDarkMode]);

  // Auto-save effect - triggers when data changes for current step
  useEffect(() => {
    if (!originalData || !user) return;

    // Debounce auto-save to avoid too frequent saves
    const timeoutId = setTimeout(() => {
      if (hasDataChanged(currentStep)) {
        saveStepData(currentStep);
      }
    }, 2000); // 2 second delay

    return () => clearTimeout(timeoutId);
  }, [formData, currentStep, originalData, user, hasDataChanged, saveStepData]);

  const handleInputChange = useCallback((field, value, isAddress = false) => {
    if (isAddress) {
      setFormData((prev) => {
        // Reset dependent fields when parent changes
        if (field === 'region') {
          return {
            ...prev,
            address: {
              ...prev.address,
              region: value,
              province: '',
              city: '',
              barangay: '',
              zipCode: ''
            }
          };
        }
        if (field === 'province') {
          return {
            ...prev,
            address: {
              ...prev.address,
              province: value,
              city: '',
              barangay: '',
              zipCode: ''
            }
          };
        }
        if (field === 'city') {
          return {
            ...prev,
            address: {
              ...prev.address,
              city: value,
              barangay: '',
              zipCode: ''
            }
          };
        }
        return {
          ...prev,
          address: {
            ...prev.address,
            [field]: value
          }
        };
      });
    } else {
      setFormData((prev) => ({
        ...prev,
        [field]: value
      }));
    }

    // Clear errors for this field
    setErrors((prev) => {
      if (prev[field]) {
        return {
          ...prev,
          [field]: ''
        };
      }
      return prev;
    });
  }, []);

  // Helpers similar to DataPDS for zipcode lookup
  const cleanProvinceName = useCallback((name) => {
    if (!name) return '';
    let clean = name.toLowerCase().trim();
    clean = clean.replace(/^province of\s+/i, '');
    return clean.trim();
  }, []);

  // User account handlers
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

  const cleanCityName = useCallback((name) => {
    if (!name) return '';
    let clean = name.toLowerCase().trim();
    clean = clean.replace(/\s*\(.*?\)\s*/g, '');
    clean = clean.replace(/\b(city of |city|municipality of )\b/g, '');
    return clean.trim();
  }, []);

  const computeZipcodeForCity = useCallback((provinceName, cityName) => {
    if (!provinceName || !cityName) return '';

    // STEP 1: try original names (exact/case-insensitive)
    for (const zip of zipcodesData) {
      if (zip.province === provinceName) {
        if (zip.place === cityName) return zip.zipcode || zip.zip_code || '';
        if (zip.place?.toLowerCase?.() === cityName.toLowerCase()) return zip.zipcode || zip.zip_code || '';
      }
    }

    // STEP 2: try cleaned names
    const targetProvinceName = cleanProvinceName(provinceName);
    const targetCityName = cleanCityName(cityName);
    for (const zip of zipcodesData) {
      const cleanZipProvince = cleanProvinceName(zip.province);
      if (cleanZipProvince === targetProvinceName) {
        let cleanPlace = cleanCityName(zip.place);
        cleanPlace = cleanPlace.replace(/\s*(cpo|- ermita|- |municipal)\s*/g, '');
        if (cleanPlace === targetCityName) return zip.zipcode || zip.zip_code || '';
        if (cleanPlace.includes(targetCityName) || targetCityName.includes(cleanPlace)) {
          return zip.zipcode || zip.zip_code || '';
        }
      }
    }
    return '';
  }, [cleanCityName, cleanProvinceName]);

  // ========== Additional Validation Helpers ==========
  const calculateAge = useCallback((birthDateStr) => {
    if (!birthDateStr) return NaN;
    const bd = new Date(`${birthDateStr}T00:00:00`);
    if (Number.isNaN(bd.getTime())) return NaN;
    const today = new Date();
    let age = today.getFullYear() - bd.getFullYear();
    const m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) {
      age--;
    }
    return age;
  }, []);

  const isValidBirthDate = useCallback((birthDateStr) => {
    const bd = new Date(`${birthDateStr}T00:00:00`);
    if (Number.isNaN(bd.getTime())) return false; // invalid date
    const today = new Date();
    if (bd > today) return false; // cannot be in the future
    const age = calculateAge(birthDateStr);
    return age >= 18 && age <= 100; // reasonable human age range
  }, [calculateAge]);

  const isValidPHMobile = useCallback((value) => {
    if (!value) return false;
    const onlyDigits = value.replace(/\D/g, '');
    // Accept either: 11 digits starting with 09, or 12 digits starting with 639
    if (/^09\d{9}$/.test(onlyDigits)) return true;
    if (/^639\d{9}$/.test(onlyDigits)) return true;
    return false;
  }, []);

  const handleCitySelect = useCallback((cityCode) => {
    // Update city, reset barangay, compute zipcode using DataPDS approach
    const selectedCity = cities.find((c) => c.city_code === cityCode);
    const selectedProvince = provinces.find(
      (p) => p.province_code === formData.address.province
    );

    const zipcode = computeZipcodeForCity(
      selectedProvince?.province_name,
      selectedCity?.city_name
    );

    const filteredBrgys = barangays.filter((b) => b.city_code === cityCode);

    setAddressOptions((prev) => ({ ...prev, barangays: filteredBrgys }));

    setFormData((prev) => ({
      ...prev,
      address: {
        ...prev.address,
        city: cityCode,
        barangay: '',
        zipCode: zipcode || ''
      }
    }));
  }, [computeZipcodeForCity, formData.address.province]);

  const handleBarangaySelect = useCallback((barangayCode) => {
    // Optionally refine zipcode (same city-level logic is usually enough)
    const selectedCity = cities.find((c) => c.city_code === formData.address.city);
    const selectedProvince = provinces.find(
      (p) => p.province_code === formData.address.province
    );
    const zipcode = computeZipcodeForCity(
      selectedProvince?.province_name,
      selectedCity?.city_name
    );

    setFormData((prev) => ({
      ...prev,
      address: {
        ...prev.address,
        barangay: barangayCode,
        zipCode: zipcode || prev.address.zipCode || ''
      }
    }));
  }, [computeZipcodeForCity, formData.address.city, formData.address.province]);



  const validateStep = (step) => {
    const stepErrors = {};
    
    switch (step) {
      case 1:
        if (!formData.firstName.trim()) stepErrors.firstName = 'First name is required';
        if (!formData.lastName.trim()) stepErrors.lastName = 'Last name is required';
        break;
        
      case 2:
        if (!formData.sex) stepErrors.sex = 'Sex is required';
        if (!formData.birthDate) {
          stepErrors.birthDate = 'Birth date is required';
        } else if (!isValidBirthDate(formData.birthDate)) {
          stepErrors.birthDate = 'Enter a valid birth date (must be 18–100 years old and not in the future).';
        }
        if (!formData.placeOfBirth.trim()) stepErrors.placeOfBirth = 'Place of birth is required';
        if (!formData.civilStatus) stepErrors.civilStatus = 'Civil status is required';
        if (!formData.nationality.trim()) stepErrors.nationality = 'Nationality is required';
        break;
        
      case 3:
        if (!formData.contactNumber.trim()) {
          stepErrors.contactNumber = 'Contact number is required';
        } else if (!isValidPHMobile(formData.contactNumber)) {
          stepErrors.contactNumber = 'Enter a valid PH mobile number, e.g., 09171234567 or +639171234567';
        }
        if (!formData.emergencyContactName.trim()) stepErrors.emergencyContactName = 'Emergency contact person is required';
        if (!formData.emergencyContactNumber.trim()) {
          stepErrors.emergencyContactNumber = 'Emergency contact number is required';
        } else if (!isValidPHMobile(formData.emergencyContactNumber)) {
          stepErrors.emergencyContactNumber = 'Enter a valid PH mobile number for emergency contact';
        }
        break;
        
      case 4:
        if (!formData.department) stepErrors.department = 'Department is required';
        if (!formData.campus) stepErrors.campus = 'Campus is required';
        if (!formData.employmentStatus) stepErrors.employmentStatus = 'Employment status is required';
        if (!formData.employeeId.trim()) stepErrors.employeeId = 'Employee ID is required';
        break;
        
      case 5:
        if (!formData.address.region) stepErrors.region = 'Region is required';
        if (!formData.address.province) stepErrors.province = 'Province is required';
        if (!formData.address.city) stepErrors.city = 'City is required';
        if (!formData.address.barangay) stepErrors.barangay = 'Barangay is required';
        break;
    }
    
    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const handleNext = async () => {
    if (validateStep(currentStep)) {
      // Save current step data before moving to next step
      if (hasDataChanged(currentStep)) {
        await saveStepData(currentStep);
      }
      
      // Check if there are more sub-steps in the current main step
      const maxSubSteps = getSubStepsCount(currentStep);
      if (currentSubStep < maxSubSteps) {
        setCurrentSubStep(prev => prev + 1);
      } else {
        // Move to next main step and reset sub-step
        setCurrentStep(prev => prev + 1);
        setCurrentSubStep(1);
      }
    }
  };

  const handlePrevious = () => {
    // Check if we can go to previous sub-step in current main step
    if (currentSubStep > 1) {
      setCurrentSubStep(prev => prev - 1);
    } else {
      // Move to previous main step and set to last sub-step
      const prevStep = currentStep - 1;
      const prevStepMaxSubSteps = getSubStepsCount(prevStep);
      setCurrentStep(prevStep);
      setCurrentSubStep(prevStepMaxSubSteps);
    }
  };

  // Helper function to get save status icon
  const getSaveStatusIcon = (step) => {
    const status = saveStatus[`step${step}`];
    switch (status) {
      case 'saving':
        return '⏳';
      case 'saved':
        return '✅';
      case 'error':
        return '❌';
      default:
        return hasDataChanged(step) ? '💾' : '';
    }
  };

  const handleSave = async () => {
    if (!user) {
      setErrors({ save: 'User not authenticated. Please sign in again.' });
      return;
    }
    
    setLoading(true);
    setErrors({}); // Clear previous errors
    
    try {
      // Get user's ID token to ensure authentication is valid
      await user.getIdToken(true); // Force refresh
      // Clean up and validate the data before saving
      const cleanFormData = {
        firstName: formData.firstName?.trim() || '',
        middleName: formData.middleName?.trim() || '',
        lastName: formData.lastName?.trim() || '',
        sex: formData.sex || '',
        birthDate: formData.birthDate || '',
        placeOfBirth: formData.placeOfBirth?.trim() || '',
        contactNumber: formData.contactNumber?.trim() || '',
        civilStatus: formData.civilStatus || '',
        nationality: formData.nationality?.trim() || '',
        emergencyContactName: formData.emergencyContactName?.trim() || '',
        emergencyContactNumber: formData.emergencyContactNumber?.trim() || '',
        department: formData.department || '',
        campus: formData.campus || '',
        employmentStatus: formData.employmentStatus || '',
        employeeId: formData.employeeId?.trim() || '',
        address: {
          houseNumber: formData.address?.houseNumber?.trim() || '',
          street: formData.address?.street?.trim() || '',
          region: formData.address?.region || '',
          province: formData.address?.province || '',
          city: formData.address?.city || '',
          barangay: formData.address?.barangay || '',
          zipCode: formData.address?.zipCode || ''
        }
      };
      
      // Prepare minimal update data to reduce potential conflicts
      const updateData = {
        ...cleanFormData,
        email: user.email,
        profileComplete: true,
        firstTimeSetupComplete: true,
        updatedAt: new Date().toISOString()
      };
      
      // Use retry mechanism for the save operation via backend API
      await retryFirestoreOperation(
        () => apiService.updateUserProfile(updateData),
        5,  // More retries for save operation
        1000
      );
      
      console.log('✅ FirstTimeSetup - Profile setup completed successfully', {
        updateData,
        timestamp: new Date().toISOString()
      });
      
      // Force refresh of user token to trigger re-fetch of user data
      await user.getIdToken(true);
      
      // Verify that the profile was actually saved by fetching it back
      let verificationAttempts = 0;
      const maxVerificationAttempts = 5;
      let profileVerified = false;
      
      while (verificationAttempts < maxVerificationAttempts && !profileVerified) {
        try {
          await new Promise(resolve => setTimeout(resolve, 1000));
          const verifyResponse = await apiService.getUserData();
          
          if (verifyResponse.data.exists && verifyResponse.data.user.profileComplete) {
            console.log('✅ Profile completion verified');
            profileVerified = true;
            break;
          }
          
          console.log(`🔄 Profile verification attempt ${verificationAttempts + 1} failed, retrying...`);
          verificationAttempts++;
        } catch (error) {
          console.log(`❌ Profile verification attempt ${verificationAttempts + 1} error:`, error);
          verificationAttempts++;
        }
      }
      
      if (!profileVerified) {
        console.warn('⚠️ Could not verify profile completion, but proceeding anyway');
      }
      
      // CRITICAL: Refresh the AuthContext's cached user profile before navigating
      // This ensures ProtectedRoute will see the updated profileComplete flag
      console.log('🔄 FirstTimeSetup - Refreshing user profile in AuthContext');
      try {
        await refreshUserProfile();
        console.log('✅ User profile refreshed in AuthContext');
      } catch (error) {
        console.warn('⚠️ Failed to refresh profile in AuthContext, proceeding anyway:', error);
      }
      
      // Small delay to ensure state updates propagate
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Navigate to root - ProtectedRoute's isRootRoute handler will redirect to correct dashboard
      console.log('🔄 FirstTimeSetup - Profile saved, navigating to / for redirect', {
        currentPath: window.location.pathname,
        timestamp: new Date().toISOString()
      });
      navigate('/');
    } catch (error) {
      
      let errorMessage = 'Failed to save profile. Please try again.';
      
      // Provide more specific error messages based on error codes
      if (error.code === 'permission-denied') {
        errorMessage = 'You do not have permission to save this profile. Please sign in again and try once more.';
      } else if (error.code === 'unavailable') {
        errorMessage = 'Network connection issue. Please check your internet connection and try again.';
      } else if (error.code === 'invalid-argument') {
        errorMessage = 'Invalid data provided. Please check your entries and try again.';
      } else if (error.code === 'unauthenticated') {
        errorMessage = 'Authentication expired. Please sign in again.';
      } else if (error.code === 'failed-precondition') {
        errorMessage = 'Database operation failed. Please try again.';
      } else if (error.code === 'resource-exhausted') {
        errorMessage = 'Service quota exceeded. Please try again later.';
      } else if (error.message.includes('Missing or insufficient permissions')) {
        errorMessage = 'Insufficient permissions. Please contact support.';
      } else if (error.message.includes('connection') || error.message.includes('offline')) {
        errorMessage = 'Connection issue detected. Please check your internet connection and try again.';
      }
      
      setErrors({ save: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="first-time-setup">
      <div className="overlay"></div>
      
      {/* Floating User Account Container */}
      <div className="floating-user-account" ref={dropdownRef}>
        <div className="user-account-container" onClick={handleAccountClick}>
          {isValidProfilePictureUrl(profilePictureUrl) || isValidProfilePictureUrl(user?.photoURL) ? (
            <img 
              src={profilePictureUrl || user?.photoURL} 
              alt="Profile" 
              className="nav-profile-picture"
              onError={(e) => {
                if (isValidProfilePictureUrl(user?.photoURL) && e.target.src !== user.photoURL) {
                  e.target.src = user.photoURL;
                } else {
                  e.target.src = profileDefaultImg;
                }
              }}
            />
          ) : (
            <ion-icon className="user-account" name="person-circle-outline"></ion-icon>
          )}
        </div>

        {/* Dropdown Menu */}
        {showDropdown && (
          <div className="account-dropdown">
            <div className="dropdown-header">
            <div className="dropdown-profile-picture">
                <img 
                  src={profilePictureUrl || profileDefaultImg} 
                  alt="Profile" 
                  onError={(e) => {
                    if (isValidProfilePictureUrl(user?.photoURL) && e.target.src !== user.photoURL) {
                      e.target.src = user.photoURL;
                    } else {
                      e.target.src = profileDefaultImg;
                    }
                  }}
                />
              </div>
              <div className="dropdown-user-info">
                <div className="dropdown-name">
                  {formData.firstName || formData.lastName ? 
                    `${formData.firstName} ${formData.lastName}`.trim() : 
                    'User Name'
                  }
                </div>
                <div className="dropdown-email">
                  {user?.email || 'user@example.com'}
                </div>
              </div>
            </div>
            
            <div className="dropdown-divider"></div>
            
            <div className="dropdown-options">
              <div className="dropdown-item" onClick={() => {
                  console.log('🎨 Global theme toggle clicked from TopNavBar!', { isDarkMode });
                  toggleTheme();
                }}>
                <ion-icon name="color-palette-outline"></ion-icon>
                <span>Theme {isDarkMode ? '🌑' : '☀️'}</span>
              </div>
              <div className="dropdown-item signout-item" onClick={handleSignOut}>
                <ion-icon name="log-out-outline"></ion-icon>
                <span>Sign Out</span>
              </div>
            </div>
          </div>
        )}
      </div>
      
      <div className="setup-container">
        <div className="setup-header">
          <h1>Complete Your Profile</h1>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${calculateProgress()}%` }}
            ></div>
          </div>
          <div className="step-indicator">
            {getStepDisplayText()}
          </div>
        </div>

        {/* Floating Status Indicator */}
        <div className="floating-status">
          {currentStep === 1 && (
            formData.firstName && formData.lastName ? (
              <div className="status-complete">
                ✅ Basic information completed {getSaveStatusIcon(1)}
              </div>
            ) : (
              <div className="status-incomplete">
                ⚠️ Required: First Name, Last Name {getSaveStatusIcon(1)}
              </div>
            )
          )}
          {currentStep === 2 && (
            (() => {
              const requiredFields = ['sex', 'birthDate', 'placeOfBirth', 'civilStatus', 'nationality'];
              const completedFields = requiredFields.filter(field => formData[field]?.trim());
              const missingFields = requiredFields.filter(field => !formData[field]?.trim());
              
              if (completedFields.length === requiredFields.length) {
                return <div className="status-complete">✅ Personal details completed {getSaveStatusIcon(2)}</div>;
              } else {
                return (
                  <div className="status-incomplete">
                    ⚠️ Missing: {missingFields.map(field => {
                      const fieldNames = {
                        sex: 'Sex',
                        birthDate: 'Birth Date',
                        placeOfBirth: 'Place of Birth',
                        civilStatus: 'Civil Status',
                        nationality: 'Nationality'
                      };
                      return fieldNames[field] || field;
                    }).slice(0, 3).join(', ')} {missingFields.length > 3 ? `+ ${missingFields.length - 3} more` : ''} {getSaveStatusIcon(2)}
                  </div>
                );
              }
            })()
          )}
          {currentStep === 3 && (
            (() => {
              const requiredFields = ['contactNumber', 'emergencyContactName', 'emergencyContactNumber'];
              const completedFields = requiredFields.filter(field => formData[field]?.trim());
              const missingFields = requiredFields.filter(field => !formData[field]?.trim());
              
              if (completedFields.length === requiredFields.length) {
                return <div className="status-complete">✅ Contact information completed {getSaveStatusIcon(3)}</div>;
              } else {
                return (
                  <div className="status-incomplete">
                    ⚠️ Missing: {missingFields.map(field => {
                      const fieldNames = {
                        contactNumber: 'Contact Number',
                        emergencyContactName: 'Emergency Contact Person',
                        emergencyContactNumber: 'Emergency Contact Number'
                      };
                      return fieldNames[field] || field;
                    }).join(', ')} {getSaveStatusIcon(3)}
                  </div>
                );
              }
            })()
          )}
          {currentStep === 4 && (
            (() => {
              const requiredFields = ['employeeId', 'department', 'campus', 'employmentStatus'];
              const completedFields = requiredFields.filter(field => formData[field]?.trim());
              const missingFields = requiredFields.filter(field => !formData[field]?.trim());
              
              if (completedFields.length === requiredFields.length) {
                return <div className="status-complete">✅ Employment information completed {getSaveStatusIcon(4)}</div>;
              } else {
                return (
                  <div className="status-incomplete">
                    ⚠️ Missing: {missingFields.map(field => {
                      const fieldNames = {
                        employeeId: 'Employee ID',
                        department: 'Department',
                        campus: 'Campus',
                        employmentStatus: 'Employment Status'
                      };
                      return fieldNames[field] || field;
                    }).join(', ')} {getSaveStatusIcon(4)}
                  </div>
                );
              }
            })()
          )}
          {currentStep === 5 && (
            (() => {
              const requiredAddressFields = ['region', 'province', 'city', 'barangay'];
              const completedFields = requiredAddressFields.filter(field => formData.address[field]?.trim());
              const missingFields = requiredAddressFields.filter(field => !formData.address[field]?.trim());
              
              if (completedFields.length === requiredAddressFields.length) {
                return <div className="status-complete">✅ Address information completed {getSaveStatusIcon(5)}</div>;
              } else {
                return (
                  <div className="status-incomplete">
                    ⚠️ Missing: {missingFields.map(field => {
                      const fieldNames = {
                        region: 'Region',
                        province: 'Province', 
                        city: 'City',
                        barangay: 'Barangay'
                      };
                      return fieldNames[field] || field;
                    }).join(', ')} {getSaveStatusIcon(5)}
                  </div>
                );
              }
            })()
          )}
        </div>

        <div className="setup-content">
          {currentStep === 1 && (
            <div className="setup-step">
              <h2>Personal Information</h2>
              <p>Please enter your full name as it appears on official documents.</p>
              
              <div className="form-group">
                <label htmlFor="firstName">First Name *</label>
                <input
                  type="text"
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  className={errors.firstName ? 'error' : ''}
                />
                {errors.firstName && <span className="error-message">{errors.firstName}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="middleName">Middle Name</label>
                <input
                  type="text"
                  id="middleName"
                  value={formData.middleName}
                  onChange={(e) => handleInputChange('middleName', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="lastName">Last Name *</label>
                <input
                  type="text"
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  className={errors.lastName ? 'error' : ''}
                />
                {errors.lastName && <span className="error-message">{errors.lastName}</span>}
              </div>
            </div>
          )}
          
          {currentStep === 2 && (
            <div className="setup-step">
              <h2>Personal Details</h2>
              <p>Please provide your personal information.</p>
              
              {/* Sub-step Navigation */}
              {getSubStepsCount(2) > 1 && (
                <div className="sub-step-navigation">
                  <button 
                    className="sub-step-btn" 
                    onClick={handleSubStepPrevious}
                    disabled={currentSubStep === 1}
                  >
                    Previous
                  </button>
                  <span className="sub-step-indicator">
                    {getSubStepTitle(2, currentSubStep)} ({currentSubStep} of {getSubStepsCount(2)})
                  </span>
                  <button 
                    className="sub-step-btn" 
                    onClick={handleSubStepNext}
                    disabled={currentSubStep === getSubStepsCount(2)}
                  >
                    Next
                  </button>
                </div>
              )}

              <div className="step-content-wrapper">
                {/* Sub-step 1: Basic Details */}
                <div className={`sub-step-content ${currentSubStep === 1 ? 'active' : ''}`}>
                  <div className="form-group">
                    <label htmlFor="sex">Sex *</label>
                    <select
                      id="sex"
                      value={formData.sex}
                      onChange={(e) => handleInputChange('sex', e.target.value)}
                      className={errors.sex ? 'error' : ''}
                    >
                      <option value="">Select Sex</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                    {errors.sex && <span className="error-message">{errors.sex}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="birthDate">Birth Date *</label>
                    <input
                      type="date"
                      id="birthDate"
                      value={formData.birthDate}
                      onChange={(e) => handleInputChange('birthDate', e.target.value)}
                      className={errors.birthDate ? 'error' : ''}
                    />
                    {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="placeOfBirth">Place of Birth *</label>
                    <input
                      type="text"
                      id="placeOfBirth"
                      value={formData.placeOfBirth}
                      onChange={(e) => handleInputChange('placeOfBirth', e.target.value)}
                      className={errors.placeOfBirth ? 'error' : ''}
                    />
                    {errors.placeOfBirth && <span className="error-message">{errors.placeOfBirth}</span>}
                  </div>
                </div>

                {/* Sub-step 2: Additional Information */}
                <div className={`sub-step-content ${currentSubStep === 2 ? 'active' : ''}`}>
                  <div className="form-section">
                    <h3 className="section-title">Additional Information</h3>
                    
                    <div className="form-group">
                      <label htmlFor="civilStatus">Civil Status *</label>
                      <select
                        id="civilStatus"
                        value={formData.civilStatus}
                        onChange={(e) => handleInputChange('civilStatus', e.target.value)}
                        className={errors.civilStatus ? 'error' : ''}
                      >
                        <option value="">Select Civil Status</option>
                        <option value="Single">Single</option>
                        <option value="Married">Married</option>
                        <option value="Widowed">Widowed</option>
                        <option value="Separated">Separated</option>
                        <option value="Divorced">Divorced</option>
                      </select>
                      {errors.civilStatus && <span className="error-message">{errors.civilStatus}</span>}
                    </div>

                    <div className="form-group">
                      <label htmlFor="nationality">Nationality *</label>
                      <input
                        type="text"
                        id="nationality"
                        value={formData.nationality}
                        onChange={(e) => handleInputChange('nationality', e.target.value)}
                        className={errors.nationality ? 'error' : ''}
                        placeholder="e.g., Filipino, American, etc."
                      />
                      {errors.nationality && <span className="error-message">{errors.nationality}</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {currentStep === 3 && (
            <div className="setup-step">
              <h2>Contact Information</h2>
              <p>Please provide your contact information and emergency contact details.</p>
              
              <div className="form-group">
                <label htmlFor="contactNumber">Contact Number *</label>
                <input
                  type="tel"
                  id="contactNumber"
                  value={formData.contactNumber}
                  onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                  className={errors.contactNumber ? 'error' : ''}
                  inputMode="numeric"
                  placeholder="e.g., 09171234567 or +63 917 123 4567"
                />
                {errors.contactNumber && <span className="error-message">{errors.contactNumber}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="emergencyContactName">Emergency Contact Person *</label>
                <input
                  type="text"
                  id="emergencyContactName"
                  value={formData.emergencyContactName}
                  onChange={(e) => handleInputChange('emergencyContactName', e.target.value)}
                  className={errors.emergencyContactName ? 'error' : ''}
                  placeholder="Full name of emergency contact"
                />
                {errors.emergencyContactName && <span className="error-message">{errors.emergencyContactName}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="emergencyContactNumber">Emergency Contact Number *</label>
                <input
                  type="tel"
                  id="emergencyContactNumber"
                  value={formData.emergencyContactNumber}
                  onChange={(e) => handleInputChange('emergencyContactNumber', e.target.value)}
                  className={errors.emergencyContactNumber ? 'error' : ''}
                  inputMode="numeric"
                  placeholder="e.g., 09171234567 or +63 917 123 4567"
                />
                {errors.emergencyContactNumber && <span className="error-message">{errors.emergencyContactNumber}</span>}
              </div>
            </div>
          )}
          
          {currentStep === 4 && (
            <div className="setup-step">
              <h2>Employment Information</h2>
              <p>Please provide your employment details.</p>
              
              <div className="form-group">
                <label htmlFor="department">Department *</label>
                <select
                  id="department"
                  value={formData.department}
                  onChange={(e) => handleInputChange('department', e.target.value)}
                  className={errors.department ? 'error' : ''}
                  disabled={loadingDepartments}
                >
                  <option value="">
                    {loadingDepartments ? 'Loading departments...' : 'Select Department'}
                  </option>
                  {departments.length === 0 && !loadingDepartments ? (
                    <option value="" disabled>No departments available</option>
                  ) : (
                    departments.map(dept => (
                      <option key={dept.id} value={dept.code}>
                        {dept.code} - {dept.name}
                      </option>
                    ))
                  )}
                </select>
                {errors.department && <span className="error-message">{errors.department}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="campus">Campus *</label>
                <select
                  id="campus"
                  value={formData.campus}
                  onChange={(e) => handleInputChange('campus', e.target.value)}
                  className={errors.campus ? 'error' : ''}
                >
                  <option value="">Select Campus</option>
                  <option value="Main Campus">Main Campus</option>
                </select>
                {errors.campus && <span className="error-message">{errors.campus}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="employmentStatus">Employment Status *</label>
                <select
                  id="employmentStatus"
                  value={formData.employmentStatus}
                  onChange={(e) => handleInputChange('employmentStatus', e.target.value)}
                  className={errors.employmentStatus ? 'error' : ''}
                >
                  <option value="">Select Employment Status</option>
                  <option value="Regular">Regular</option>
                  <option value="Part-Time">Part-Time</option>
                </select>
                {errors.employmentStatus && <span className="error-message">{errors.employmentStatus}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="employeeId">Employee ID Number *</label>
                <input
                  type="text"
                  id="employeeId"
                  value={formData.employeeId}
                  onChange={(e) => handleInputChange('employeeId', e.target.value)}
                  className={errors.employeeId ? 'error' : ''}
                  placeholder="e.g., EMP-2024-001234"
                />
                {errors.employeeId && <span className="error-message">{errors.employeeId}</span>}
              </div>
            </div>
          )}
          
          {currentStep === 5 && (
            <div className="setup-step">
              <h2>Address Information</h2>
              <p>Please provide your complete address.</p>
              
              {/* Sub-step Navigation */}
              {getSubStepsCount(5) > 1 && (
                <div className="sub-step-navigation">
                  <button 
                    className="sub-step-btn" 
                    onClick={handleSubStepPrevious}
                    disabled={currentSubStep === 1}
                  >
                    Previous
                  </button>
                  <span className="sub-step-indicator">
                    {getSubStepTitle(5, currentSubStep)} ({currentSubStep} of {getSubStepsCount(5)})
                  </span>
                  <button 
                    className="sub-step-btn" 
                    onClick={handleSubStepNext}
                    disabled={currentSubStep === getSubStepsCount(5)}
                  >
                    Next
                  </button>
                </div>
              )}

              <div className="step-content-wrapper">
                {/* Sub-step 1: Location Details */}
                <div className={`sub-step-content ${currentSubStep === 1 ? 'active' : ''}`}>
                  <div className="form-group">
                    <label htmlFor="region">Region *</label>
                    <select
                      id="region"
                      value={formData.address.region}
                      onChange={(e) => handleInputChange('region', e.target.value, true)}
                      className={errors.region ? 'error' : ''}
                    >
                      <option key="region-default" value="">Select Region</option>
                      {regions.map((region, index) => (
                        <option key={`region-${region.region_code || index}`} value={region.region_code}>
                          {region.region_name || region.regDesc || region.name}
                        </option>
                      ))}
                    </select>
                    {errors.region && <span className="error-message">{errors.region}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="province">Province *</label>
                    <select
                      id="province"
                      value={formData.address.province}
                      onChange={(e) => handleInputChange('province', e.target.value, true)}
                      className={errors.province ? 'error' : ''}
                      disabled={!formData.address.region}
                    >
                      <option key="province-default" value="">Select Province</option>
                      {addressOptions.provinces.map((province, index) => (
                        <option key={`province-${province.province_code || index}`} value={province.province_code}>
                          {province.province_name || province.provDesc || province.name}
                        </option>
                      ))}
                    </select>
                    {errors.province && <span className="error-message">{errors.province}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="city">City/Municipality *</label>
                    <select
                      id="city"
                      value={formData.address.city}
                      onChange={(e) => handleCitySelect(e.target.value)}
                      className={errors.city ? 'error' : ''}
                      disabled={!formData.address.province}
                    >
                      <option key="city-default" value="">Select City/Municipality</option>
                      {addressOptions.cities.map((city, index) => (
                        <option key={`city-${city.city_code || index}`} value={city.city_code}>
                          {city.city_name || city.citymunDesc || city.name}
                        </option>
                      ))}
                    </select>
                    {errors.city && <span className="error-message">{errors.city}</span>}
                  </div>

                  <div className="form-group">
                    <label htmlFor="barangay">Barangay *</label>
                    <select
                      id="barangay"
                      value={formData.address.barangay}
                      onChange={(e) => handleBarangaySelect(e.target.value)}
                      className={errors.barangay ? 'error' : ''}
                      disabled={!formData.address.city}
                    >
                      <option key="barangay-default" value="">Select Barangay</option>
                      {addressOptions.barangays.length === 0 && formData.address.city && (
                        <option key="barangay-empty" value="" disabled>
                          No barangays found for selected city
                        </option>
                      )}
                      {addressOptions.barangays.map((barangay, index) => (
                        <option key={`barangay-${barangay.brgy_code || index}`} value={barangay.brgy_code}>
                          {barangay.brgy_name || barangay.brgy_code || 'Unknown Barangay'}
                        </option>
                      ))}
                    </select>
                    {errors.barangay && <span className="error-message">{errors.barangay}</span>}
                  </div>
                </div>

                {/* Sub-step 2: Address Details */}
                <div className={`sub-step-content ${currentSubStep === 2 ? 'active' : ''}`}>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="houseNumber">House Number / Unit</label>
                      <input
                        type="text"
                        id="houseNumber"
                        value={formData.address.houseNumber}
                        onChange={(e) => handleInputChange('houseNumber', e.target.value, true)}
                        placeholder="e.g., 123"
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="street">Street</label>
                      <input
                        type="text"
                        id="street"
                        value={formData.address.street}
                        onChange={(e) => handleInputChange('street', e.target.value, true)}
                        placeholder="e.g., Main Street"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="zipCode">ZIP Code</label>
                    <input
                      type="text"
                      id="zipCode"
                      value={formData.address.zipCode}
                      onChange={(e) => handleInputChange('zipCode', e.target.value, true)}
                      placeholder="Auto-filled from city"
                      readOnly
                    />
                  </div>

                  {/* Summary of selected location */}
                  {formData.address.region && (
                    <div className="form-section">
                      <h3 className="section-title">Address Summary</h3>
                      <div className="summary-item">
                        <strong>Selected Location:</strong>
                        <br />
                        {regions.find(r => r.region_code === formData.address.region)?.region_name || 'Unknown Region'}
                        {formData.address.province && `, ${provinces.find(p => p.province_code === formData.address.province)?.province_name || 'Unknown Province'}`}
                        {formData.address.city && `, ${cities.find(c => c.city_code === formData.address.city)?.city_name || 'Unknown City'}`}
                        {formData.address.barangay && `, ${barangays.find(b => b.brgy_code === formData.address.barangay)?.brgy_name || 'Unknown Barangay'}`}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {currentStep === 6 && (
            <div className="setup-step">
              <h2>Summary</h2>
              <p>Please review your information before saving.</p>
              
              <div className="summary-section">
                <h3>Personal Information</h3>
                <div className="summary-item">
                  <strong>Name:</strong> {formData.firstName} {formData.middleName} {formData.lastName}
                </div>
              </div>

              <div className="summary-section">
                <h3>Personal Details</h3>
                <div className="summary-item"><strong>Sex:</strong> {formData.sex}</div>
                <div className="summary-item"><strong>Birth Date:</strong> {formData.birthDate}</div>
                <div className="summary-item"><strong>Place of Birth:</strong> {formData.placeOfBirth}</div>
                <div className="summary-item"><strong>Contact Number:</strong> {formData.contactNumber}</div>
                <div className="summary-item"><strong>Civil Status:</strong> {formData.civilStatus}</div>
                <div className="summary-item"><strong>Nationality:</strong> {formData.nationality}</div>
                <div className="summary-item"><strong>Emergency Contact:</strong> {formData.emergencyContactName}</div>
                <div className="summary-item"><strong>Emergency Contact Number:</strong> {formData.emergencyContactNumber}</div>
              </div>

              <div className="summary-section">
                <h3>Employment Information</h3>
                <div className="summary-item"><strong>Department:</strong> {formData.department}</div>
                <div className="summary-item"><strong>Campus:</strong> {formData.campus}</div>
                <div className="summary-item"><strong>Employment Status:</strong> {formData.employmentStatus}</div>
                <div className="summary-item"><strong>Employee ID:</strong> {formData.employeeId}</div>
              </div>

              <div className="summary-section">
                <h3>Address</h3>
                <div className="summary-item">
                  <strong>Complete Address:</strong>
                  <br />
                  {formData.address.houseNumber && `${formData.address.houseNumber}, `}
                  {formData.address.street && `${formData.address.street}, `}
                  {barangays.find(b => b.brgy_code === formData.address.barangay)?.brgy_name || ''}, {' '}
                  {cities.find(c => c.city_code === formData.address.city)?.city_name || ''}, {' '}
                  {provinces.find(p => p.province_code === formData.address.province)?.province_name || ''}, {' '}
                  {regions.find(r => r.region_code === formData.address.region)?.region_name || ''}
                  {formData.address.zipCode && ` ${formData.address.zipCode}`}
                </div>
              </div>

              <div className="summary-section">
                <h3>Contact Information</h3>
                <div className="summary-item"><strong>Email:</strong> {user?.email}</div>
              </div>

              {/* <div className="summary-section">
                <h3>Debug Information</h3>
                <div className="summary-item">
                  <strong>User ID:</strong> {user?.uid || 'Not available'}
                </div>
                <div className="summary-item">
                  <strong>Auth State:</strong> {user ? 'Authenticated' : 'Not authenticated'}
                </div>
                <div className="summary-item">
                  <strong>Email Verified:</strong> {user?.emailVerified ? 'Yes' : 'No'}
                </div>
                <div className="summary-item">
                  <strong>Connection Status:</strong> 
                  <span style={{ 
                    color: connectionStatus === 'online' ? 'green' : 
                           connectionStatus === 'offline' ? 'red' : 'orange',
                    marginLeft: '8px'
                  }}>
                    {connectionStatus === 'online' ? '🟢 Online' : 
                     connectionStatus === 'offline' ? '🔴 Offline' : 
                     '🟡 Unknown'}
                  </span>
                </div>
              </div> */}

              {errors.save && (
                <div className="error-message save-error">{errors.save}</div>
              )}

              {/* <div className="connection-test" style={{ marginTop: '20px' }}>
                <button 
                  type="button"
                  onClick={async () => {
                    setConnectionStatus('unknown');
                    try {
                      await retryFirestoreOperation(
                        () => apiService.getUserData(),
                        2,
                        500
                      );
                      setConnectionStatus('online');
                    } catch {
                      setConnectionStatus('offline');
                    }
                  }}
                  className="btn-secondary"
                  disabled={loading}
                  style={{ fontSize: '12px', padding: '5px 10px' }}
                >
                  Test Firestore Connection
                </button>
              </div> */}
            </div>
          )}
        </div>

        <div className="setup-actions">
          {(currentStep > 1 || currentSubStep > 1) && (
            <button 
              type="button" 
              onClick={handlePrevious}
              className="btn-secondary"
              disabled={loading}
            >
              Previous
            </button>
          )}
          
          {currentStep < 6 ? (
            <button 
              type="button" 
              onClick={handleNext}
              className="btn-primary"
              disabled={loading}
            >
              {(currentSubStep < getSubStepsCount(currentStep)) ? 'Next' : 'Next Step'}
            </button>
          ) : (
            <button 
              type="button" 
              onClick={handleSave}
              className="btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Profile'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FirstTimeSetup;