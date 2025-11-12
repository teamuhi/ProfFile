import React from 'react';
import '../css/SuperAdminTopBar.css';

function SuperAdminTopBar({ activeTab, setActiveTab }) {
  return (
    <div className="super-admin-topbar">
      <button
        className={`sa-topbar-btn${activeTab === 'summary' ? ' active' : ''}`}
        onClick={() => setActiveTab('summary')}
        type="button"
      >
        Summary
      </button>
      <button
        className={`sa-topbar-btn${activeTab === 'users' ? ' active' : ''}`}
        onClick={() => setActiveTab('users')}
        type="button"
      >
        Users
      </button>
      <button
        className={`sa-topbar-btn${activeTab === 'pendings' ? ' active' : ''}`}
        onClick={() => setActiveTab('pendings')}
        type="button"
      >
        Pendings
      </button>
      <button
        className={`sa-topbar-btn${activeTab === 'logs' ? ' active' : ''}`}
        onClick={() => setActiveTab('logs')}
        type="button"
      >
        Logs
      </button>
    </div>
  );
}

export default SuperAdminTopBar;