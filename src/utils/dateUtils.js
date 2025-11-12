/**
 * Universal date formatting utility
 * Handles both ISO string dates and Firestore timestamp objects
 */

export const formatDate = (dateValue) => {
  console.log('🔍 formatDate called with:', dateValue, 'Type:', typeof dateValue);
  
  if (!dateValue) {
    console.log('❌ Date value is null/undefined');
    return 'Unknown date';
  }
  
  try {
    // Handle ISO string dates: "2025-09-28T03:15:18.213Z"
    if (typeof dateValue === 'string') {
      console.log('📅 Handling ISO string date:', dateValue);
      const parsedDate = new Date(dateValue);
      if (!isNaN(parsedDate.getTime())) {
        const result = parsedDate.toLocaleDateString();
        console.log('✅ ISO string date result:', result);
        return result;
      }
      console.log('❌ ISO string date parsing failed');
      return dateValue; // Return as-is if can't parse
    }
    
    // Handle Firestore timestamp objects: { "_seconds": 1759038727, "_nanoseconds": 938000000 }
    if (dateValue && typeof dateValue === 'object') {
      // Check for Firestore timestamp with _seconds property
      if (dateValue._seconds !== undefined) {
        console.log('📅 Handling Firestore timestamp with _seconds:', dateValue._seconds);
        const result = new Date(dateValue._seconds * 1000).toLocaleDateString();
        console.log('✅ Firestore timestamp result:', result);
        return result;
      }
      
      // Check for Firestore timestamp with seconds property (alternative format)
      if (dateValue.seconds !== undefined) {
        console.log('📅 Handling Firestore timestamp with seconds:', dateValue.seconds);
        const result = new Date(dateValue.seconds * 1000).toLocaleDateString();
        console.log('✅ Firestore timestamp result:', result);
        return result;
      }
      
      // Handle Date objects (converted from Firestore timestamps)
      if (dateValue instanceof Date) {
        console.log('📅 Handling Date object:', dateValue);
        const result = dateValue.toLocaleDateString();
        console.log('✅ Date object result:', result);
        return result;
      }
      
      // Handle objects with toDate method (Firestore timestamps)
      if (typeof dateValue.toDate === 'function') {
        console.log('📅 Handling object with toDate method:', dateValue);
        const result = dateValue.toDate().toLocaleDateString();
        console.log('✅ toDate method result:', result);
        return result;
      }
      
      console.log('❌ No matching date format found. Object keys:', Object.keys(dateValue || {}));
      return 'Unknown date';
    }
    
    console.log('❌ Unsupported date type:', typeof dateValue);
    return 'Unknown date';
  } catch (error) {
    console.error('❌ Date formatting error:', error, 'Value:', dateValue, 'Type:', typeof dateValue);
    return 'Unknown date';
  }
};

/**
 * Format date with time (for detailed views)
 */
export const formatDateTime = (dateValue) => {
  console.log('🔍 formatDateTime called with:', dateValue, 'Type:', typeof dateValue);
  
  if (!dateValue) {
    console.log('❌ Date value is null/undefined');
    return 'Unknown date';
  }
  
  try {
    // Handle ISO string dates: "2025-09-28T03:15:18.213Z"
    if (typeof dateValue === 'string') {
      console.log('📅 Handling ISO string date with time:', dateValue);
      const parsedDate = new Date(dateValue);
      if (!isNaN(parsedDate.getTime())) {
        const result = parsedDate.toLocaleString();
        console.log('✅ ISO string date with time result:', result);
        return result;
      }
      console.log('❌ ISO string date parsing failed');
      return dateValue; // Return as-is if can't parse
    }
    
    // Handle Firestore timestamp objects: { "_seconds": 1759038727, "_nanoseconds": 938000000 }
    if (dateValue && typeof dateValue === 'object') {
      // Check for Firestore timestamp with _seconds property
      if (dateValue._seconds !== undefined) {
        console.log('📅 Handling Firestore timestamp with _seconds (with time):', dateValue._seconds);
        const result = new Date(dateValue._seconds * 1000).toLocaleString();
        console.log('✅ Firestore timestamp with time result:', result);
        return result;
      }
      
      // Check for Firestore timestamp with seconds property (alternative format)
      if (dateValue.seconds !== undefined) {
        console.log('📅 Handling Firestore timestamp with seconds (with time):', dateValue.seconds);
        const result = new Date(dateValue.seconds * 1000).toLocaleString();
        console.log('✅ Firestore timestamp with time result:', result);
        return result;
      }
      
      // Handle Date objects (converted from Firestore timestamps)
      if (dateValue instanceof Date) {
        console.log('📅 Handling Date object with time:', dateValue);
        const result = dateValue.toLocaleString();
        console.log('✅ Date object with time result:', result);
        return result;
      }
      
      // Handle objects with toDate method (Firestore timestamps)
      if (typeof dateValue.toDate === 'function') {
        console.log('📅 Handling object with toDate method (with time):', dateValue);
        const result = dateValue.toDate().toLocaleString();
        console.log('✅ toDate method with time result:', result);
        return result;
      }
      
      console.log('❌ No matching date format found. Object keys:', Object.keys(dateValue || {}));
      return 'Unknown date';
    }
    
    console.log('❌ Unsupported date type:', typeof dateValue);
    return 'Unknown date';
  } catch (error) {
    console.error('❌ Date formatting error:', error, 'Value:', dateValue, 'Type:', typeof dateValue);
    return 'Unknown date';
  }
};
