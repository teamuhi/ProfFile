import React, { useState, useEffect, useCallback } from 'react';
import '../App.css';
import '../css/SuperAdminPageDarkMode.css';
import '../css/SuperAdminPageLightMode.css';
import SuperAdminTopNavBar from '../components/SuperAdminTopNavBar';
import SideBar from '../components/SideBar';
import apiService from '../services/apiService';
import { useTheme } from '../contexts/ThemeContext';

function SuperAdminPage() {
  const [activeSection, setActiveSection] = useState('summary');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Use global theme context instead of local state
  const { isDarkMode, toggleTheme } = useTheme();

  // Summary state
  const [systemStats, setSystemStats] = useState({
    facultyUsers: 0,
    totalUsers: 0,
    adminUsers: 0,
    totalDocuments: 0,
    totalTrackedDocuments: 0,
    recentActions: 0,
    systemErrors: 0
  });
  
  // Users state
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [menuOpenIdx, setMenuOpenIdx] = useState(null);
  const [rolePopupIdx, setRolePopupIdx] = useState(null);
  const [deletePopupIdx, setDeletePopupIdx] = useState(null);
  const [showDeleteToast, setShowDeleteToast] = useState(false);
  const [showRoleChangedToast, setShowRoleChangedToast] = useState(false);
  
  // Logs state
  const [systemLogs, setSystemLogs] = useState([]);
  const [showErrorsOnly, setShowErrorsOnly] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      switch (activeSection) {
        case 'summary': {
          // Load system statistics
          try {
            const statsResponse = await apiService.getSystemStats();
            if (statsResponse.success) {
              setSystemStats(statsResponse.data);
            }
          } catch (err) {
            console.error('Failed to load system stats:', err);
            setError('Failed to load system statistics');
          }
          break;
        }
        case 'users': {
          // Load all users
          try {
            const usersResponse = await apiService.getAllUsers();
            if (usersResponse.success && usersResponse.data && usersResponse.data.users) {
              setUsers(usersResponse.data.users);
            } else {
              setUsers([]);
            }
          } catch (err) {
            console.error('Failed to load users:', err);
            setError('Failed to load users');
            setUsers([]);
          }
          break;
        }
        case 'logs': {
          // Load system logs
          try {
            const logsResponse = await apiService.getSystemLogs(showErrorsOnly);
            if (logsResponse.success) {
              setSystemLogs(logsResponse.data);
            }
          } catch (err) {
            console.error('Failed to load system logs:', err);
            setError('Failed to load system logs');
            setSystemLogs([]);
          }
          break;
        }
      }
    } catch (err) {
      console.error('SuperAdmin data loading error:', err);
      setError('An unexpected error occurred while loading data');
    } finally {
      setLoading(false);
    }
  }, [activeSection]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reload logs when showErrorsOnly changes
  useEffect(() => {
    if (activeSection === 'logs') {
      const loadLogs = async () => {
        setLoading(true);
        setError('');
        try {
          const logsResponse = await apiService.getSystemLogs(showErrorsOnly);
          if (logsResponse.success) {
            setSystemLogs(logsResponse.data);
          }
        } catch (err) {
          console.error('Failed to load system logs:', err);
          setError('Failed to load system logs');
          setSystemLogs([]);
        } finally {
          setLoading(false);
        }
      };
      loadLogs();
    }
  }, [showErrorsOnly, activeSection]);

  // Handler functions
  const handleDeleteUser = async () => {
    try {
      const userToDelete = users[deletePopupIdx];
      await apiService.deleteUser(userToDelete.uid);
      
      setDeletePopupIdx(null);
      setShowDeleteToast(true);
      setTimeout(() => setShowDeleteToast(false), 2000);
      
      // Reload users
      await loadData();
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Failed to delete user: ' + error.message);
    }
  };

  const handleRoleChange = async (e) => {
    try {
      const newRole = e.target.value;
      if (!newRole) return;
      
      const userToUpdate = users[rolePopupIdx];
      await apiService.updateUserRole(userToUpdate.uid, newRole);
      
      setRolePopupIdx(null);
      setShowRoleChangedToast(true);
      setTimeout(() => setShowRoleChangedToast(false), 2000);
      
      // Reload users
      await loadData();
    } catch (error) {
      console.error('Error updating user role:', error);
      alert('Failed to update user role: ' + error.message);
    }
  };


  const getProfileCompleteness = (user) => {
    const requiredFields = [
      'firstName', 'lastName', 'email', 'sex', 'birthDate', 'department', 'campus',
      'employeeId', 'nationality', 'emergencyContactName', 'emergencyContactNumber',
      'position', 'officeAddress', 'phoneNumber'
    ];
    
    const completedFields = requiredFields.filter(field => 
      user[field] && user[field].toString().trim() !== ''
    );
    
    return Math.round((completedFields.length / requiredFields.length) * 100);
  };

  const getUserInitials = (user) => {
    if (user.firstName && user.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    } else if (user.name) {
      const names = user.name.split(' ');
      return names.length > 1 
        ? `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase()
        : `${names[0][0]}${names[0][1] || ''}`.toUpperCase();
    }
    return 'U';
  };

  return (
    <div className="main-page-vertical-container">
      <SuperAdminTopNavBar />
      <div className="main-page-horizontal-container">
        <SideBar />
        <div className="main-content">
          <div className="super-admin-panel">
            {/* Super Admin Controls Sidebar */}
            <div className="super-admin-controls-sidebar">
              <h3>Super Admin Controls</h3>
              <div className="super-admin-control-buttons">
                <button 
                  className={`super-admin-control-btn ${activeSection === 'summary' ? 'active' : ''}`}
                  onClick={() => setActiveSection('summary')}
                >
                  <ion-icon name="analytics-outline"></ion-icon>
                  Summary
                </button>
                <button 
                  className={`super-admin-control-btn ${activeSection === 'users' ? 'active' : ''}`}
                  onClick={() => setActiveSection('users')}
                >
                  <ion-icon name="people-outline"></ion-icon>
                  Users
                </button>
                <button 
                  className={`super-admin-control-btn ${activeSection === 'logs' ? 'active' : ''}`}
                  onClick={() => setActiveSection('logs')}
                >
                  <ion-icon name="document-text-outline"></ion-icon>
                  System Logs
                </button>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="super-admin-main-content">
              {error && (
                <div className="super-admin-error">
                  {error}
                  <button onClick={() => setError('')}>×</button>
                </div>
              )}


              {/* Default State */}
              {!activeSection && (
                <div className="super-admin-welcome">
                  <h2>Admin Dashboard</h2>
                  <p>Select a control from the sidebar to begin managing the system.</p>
                </div>
              )}

              {/* Summary Section */}
              {activeSection === 'summary' && (
                <div className="summary-section">
                  <div className="section-header">
                    <h2>System Overview</h2>
                    <p>Monitor system statistics and recent activities</p>
                  </div>
                  
                  <div className="summary-grid">
                    {/* Users Stats Card */}
                    <div className="summary-card users-card">
                      <div className="card-header">
                        <div className="card-icon">
                          <ion-icon name="people-circle-outline"></ion-icon>
                        </div>
                        <h3>Users</h3>
                      </div>
                      <div className="card-content">
                        <div className="stat-item">
                          <span className="stat-label">Faculty Users:</span>
                          <span className="stat-value">{systemStats.facultyUsers}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">Admins:</span>
                          <span className="stat-value">{systemStats.adminUsers}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">Total Users:</span>
                          <span className="stat-value">{systemStats.totalUsers}</span>
                        </div>
                      </div>
                    </div>

                    {/* System Stats Card */}
                    <div className="summary-card system-card">
                      <div className="card-header">
                        <div className="card-icon">
                          <ion-icon name="server-outline"></ion-icon>
                        </div>
                        <h3>System</h3>
                      </div>
                      <div className="card-content">
                        <div className="stat-item">
                          <span className="stat-label">Total Documents:</span>
                          <span className="stat-value">{systemStats.totalDocuments}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">Tracked Documents:</span>
                          <span className="stat-value">{systemStats.totalTrackedDocuments}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">Recent Actions:</span>
                          <span className="stat-value">{systemStats.recentActions}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">System Errors:</span>
                          <span className="stat-value error">{systemStats.systemErrors}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions Card */}
                    <div className="summary-card actions-card">
                      <div className="card-header">
                        <div className="card-icon">
                          <ion-icon name="settings-outline"></ion-icon>
                        </div>
                        <h3>Quick Actions</h3>
                      </div>
                      <div className="card-content">
                        <button className="action-btn" onClick={() => setActiveSection('users')}>
                          <ion-icon name="people-outline"></ion-icon>
                          Manage Users
                        </button>
                        <button className="action-btn" onClick={() => setActiveSection('logs')}>
                          <ion-icon name="document-text-outline"></ion-icon>
                          View Logs
                        </button>
                        <button className="action-btn">
                          <ion-icon name="download-outline"></ion-icon>
                          Export Data
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Users Section */}
              {activeSection === 'users' && (
                <div className="users-section">
                  <div className="section-header">
                    <h2>User Management</h2>
                    <p>View, add, edit, or remove users from the system</p>
                  </div>
                  
                  <div className="users-table-container">
                    <div className="table-wrapper">
                      <table className="super-admin-users-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>User ID</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((user, idx) => (
                            <tr key={user.uid || user.id || idx}>
                              <td>
                                {user.firstName && user.lastName 
                                  ? `${user.firstName} ${user.lastName}`.trim()
                                  : user.GoogleDisplayName || user.displayName || user.name || 'N/A'
                                }
                              </td>
                              <td>{user.email}</td>
                              <td>
                                <span className={`role-badge ${user.role.toLowerCase()}`}>
                                  {user.role}
                                </span>
                              </td>
                              <td>
                                <span className="user-id-badge">
                                  {user.uid || user.id || 'N/A'}
                                </span>
                              </td>
                              <td className="actions-cell">
                                <button
                                  className="action-menu-btn"
                                  onClick={() => setMenuOpenIdx(menuOpenIdx === idx ? null : idx)}
                                  aria-label="User menu"
                                >
                                  <ion-icon name="ellipsis-vertical-outline"></ion-icon>
                                </button>
                                {menuOpenIdx === idx && (
                                  <div className="user-actions-menu">
                                    <button onClick={() => setRolePopupIdx(idx)}>
                                      <ion-icon name="person-outline"></ion-icon>
                                      Change Role
                                    </button>
                                    <button onClick={() => setDeletePopupIdx(idx)} className="danger">
                                      <ion-icon name="trash-outline"></ion-icon>
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* System Logs Section */}
              {activeSection === 'logs' && (
                <div className="logs-section">
                  <div className="section-header">
                    <h2>System Logs</h2>
                    <p>Monitor system activities and track user actions</p>
                    <div className="logs-controls">
                      <label className="logs-filter">
                        <input
                          type="checkbox"
                          checked={showErrorsOnly}
                          onChange={(e) => setShowErrorsOnly(e.target.checked)}
                        />
                        <span>Show Errors Only</span>
                      </label>
                      <button 
                        className="refresh-logs-btn"
                        onClick={async () => {
                          setLoading(true);
                          try {
                            const logsResponse = await apiService.getSystemLogs(showErrorsOnly);
                            if (logsResponse.success) {
                              setSystemLogs(logsResponse.data);
                            }
                          } catch (err) {
                            console.error('Failed to refresh logs:', err);
                          } finally {
                            setLoading(false);
                          }
                        }}
                        disabled={loading}
                      >
                        <ion-icon name="refresh-outline"></ion-icon>
                        Refresh
                      </button>
                    </div>
                  </div>
                  
                  {loading ? (
                    <div className="loading-state">
                      <p>Loading logs...</p>
                    </div>
                  ) : systemLogs.length === 0 ? (
                    <div className="empty-state">
                      <ion-icon name="document-text-outline"></ion-icon>
                      <p>No logs found</p>
                      <small>System logs will appear here as they are generated</small>
                    </div>
                  ) : (
                    <div className="logs-container">
                      {systemLogs.map((log, idx) => (
                        <div key={log.id || idx} className={`log-entry log-${log.level || 'info'}`}>
                          <div className="log-header">
                            <div className="log-timestamp">
                              {new Date(log.timestamp).toLocaleString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit'
                              })}
                            </div>
                            <div className={`log-level log-level-${log.level || 'info'}`}>
                              {log.level ? log.level.toUpperCase() : 'INFO'}
                            </div>
                          </div>
                          <div className="log-content">
                            <div className="log-action">{log.action}</div>
                            <div className="log-user">
                              <ion-icon name="person-outline"></ion-icon>
                              {log.user || 'System'}
                            </div>
                            {log.details && (
                              <div className="log-details">{log.details}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals and Popups */}
      {rolePopupIdx !== null && (
        <div className="popup-overlay">
          <div className="popup-window">
            <h3>Change Role</h3>
            <label htmlFor="role-select">Select Role:</label>
            <select
              id="role-select"
              className="role-select"
              defaultValue=""
              onChange={handleRoleChange}
            >
              <option value="" disabled>Select a role</option>
              <option value="user">User</option>
              <option value="sadmin">Admin</option>
            </select>
            <div className="popup-actions">
              <button className="btn-secondary" onClick={() => setRolePopupIdx(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {deletePopupIdx !== null && (
        <div className="popup-overlay">
          <div className="popup-window">
            <h3>Delete User</h3>
            <p>Are you sure you want to delete this user? This action cannot be undone.</p>
            <div className="popup-actions">
              <button className="btn-danger" onClick={handleDeleteUser}>Delete</button>
              <button className="btn-secondary" onClick={() => setDeletePopupIdx(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}


      {/* Toast Notifications */}
      <div className={`toast-notification ${showDeleteToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        User deleted successfully
      </div>
      
      <div className={`toast-notification ${showRoleChangedToast ? 'show' : ''}`}>
        <ion-icon name="checkmark-circle-outline"></ion-icon>
        User role changed successfully
      </div>
    </div>
  );
}

export default SuperAdminPage;