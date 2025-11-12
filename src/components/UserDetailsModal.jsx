import React from 'react';
import '../css/UserDetailsModal.css';

const UserDetailsModal = ({ user, isOpen, onClose }) => {
  if (!isOpen || !user) {
    return null;
  }

  // Debug logging to see what data we actually have
  console.log('🔍 UserDetailsModal - User data received:', user);
  console.log('🔍 UserDetailsModal - User keys:', Object.keys(user));

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Invalid Date';
    }
  };

  const formatBoolean = (value) => {
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    return 'N/A';
  };

  const getProfileCompleteness = () => {
    const requiredFields = [
      'firstName', 'lastName', 'email', 'sex', 'birthDate', 'department', 'campus',
      'employeeId', 'nationality', 'emergencyContactName', 'emergencyContactNumber'
    ];
    
    const completedFields = requiredFields.filter(field => 
      user[field] && user[field].toString().trim() !== ''
    );
    
    return Math.round((completedFields.length / requiredFields.length) * 100);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="user-details-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>User Details</h2>
          <button className="close-button" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="modal-body">
          {/* Basic Information */}
          <div className="info-section">
            <h3>Basic Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Full Name:</label>
                <span>{user.firstName || 'N/A'} {user.lastName || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Email:</label>
                <span>{user.email || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Employee ID:</label>
                <span>{user.employeeId || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Role:</label>
                <span className={`role-badge ${user.role}`}>
                  {user.role || 'user'}
                </span>
              </div>
            </div>
          </div>

          {/* Professional Information */}
          <div className="info-section">
            <h3>Professional Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Department:</label>
                <span>{user.department || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Campus:</label>
                <span>{user.campus || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Position:</label>
                <span>{user.position || user.employmentStatus || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Office Address:</label>
                <span>{user.officeAddress || user.placeOfBirth || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div className="info-section">
            <h3>Contact Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Phone Number:</label>
                <span>{user.phoneNumber || user.contactNumber || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Emergency Contact:</label>
                <span>{user.emergencyContact || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Emergency Phone:</label>
                <span>{user.emergencyPhone || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Personal Information */}
          <div className="info-section">
            <h3>Personal Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Date of Birth:</label>
                <span>{user.dateOfBirth ? formatDate(user.dateOfBirth) : user.birthDate ? formatDate(user.birthDate) : 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Gender:</label>
                <span>{user.gender || user.sex || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Civil Status:</label>
                <span>{user.civilStatus || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Nationality:</label>
                <span>{user.nationality || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Address Information */}
          <div className="info-section">
            <h3>Address Information</h3>
            <div className="info-grid">
              <div className="info-item full-width">
                <label>Residential Address:</label>
                <span>{user.residentialAddress || user.address?.houseNumber && user.address?.street ? 
                  `${user.address.houseNumber} ${user.address.street}` : 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Region:</label>
                <span>{user.region || user.address?.region || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Province:</label>
                <span>{user.province || user.address?.province || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>City:</label>
                <span>{user.city || user.address?.city || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Barangay:</label>
                <span>{user.barangay || user.address?.barangay || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>ZIP Code:</label>
                <span>{user.zipCode || user.address?.zipCode || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Google Account Information */}
          <div className="info-section">
            <h3>Google Account Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Google Display Name:</label>
                <span>{user.GoogleDisplayName || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Profile Picture:</label>
                {user.GoogleProfilePictureURL ? (
                  <img 
                    src={user.GoogleProfilePictureURL} 
                    alt="Profile" 
                    className="profile-picture-preview"
                  />
                ) : (
                  <span>No picture</span>
                )}
              </div>
            </div>
          </div>

          {/* Account Information */}
          <div className="info-section">
            <h3>Account Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>User ID:</label>
                <span className="uid-text">{user.uid || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Profile Complete:</label>
                <span className={`completeness-badge ${getProfileCompleteness() >= 80 ? 'complete' : 'incomplete'}`}>
                  {getProfileCompleteness()}% Complete
                </span>
              </div>
              <div className="info-item">
                <label>Created At:</label>
                <span>{formatDate(user.createdAt)}</span>
              </div>
              <div className="info-item">
                <label>Last Updated:</label>
                <span>{formatDate(user.updatedAt)}</span>
              </div>
              <div className="info-item">
                <label>First Time Setup:</label>
                <span>{formatBoolean(user.isFirstTimeSetup)}</span>
              </div>
              <div className="info-item">
                <label>Terms Accepted:</label>
                <span>{formatBoolean(user.termsAccepted)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="close-modal-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserDetailsModal;