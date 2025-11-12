import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiService from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { toggleLogging, isLoggingEnabled } from '../utils/frontendLogger';

function ConfirmPasswordModal({ open, onCancel, onConfirm, prompt }) {
  const [pwd, setPwd] = useState('');
  if (!open) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ background: '#fff', padding: 20, borderRadius: 8, width: 420, maxWidth: '92%' }}>
        <h3 style={{ marginTop: 0, marginBottom: 8 }}>Confirm Critical Operation</h3>
        <p style={{ marginTop: 0 }}>{prompt || 'Please confirm this operation.'}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 12, color: '#666' }}>Enter password to continue</label>
          <input
            type="password"
            placeholder="Enter Password"
            value={pwd}
            onChange={e => setPwd(e.target.value)}
            style={{ padding: '8px 10px', border: '1px solid #ccc', borderRadius: 6 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
          <button onClick={onCancel} style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #ccc', background: '#fff' }}>Cancel</button>
          <button onClick={() => onConfirm(pwd)} style={{ padding: '8px 12px', borderRadius: 6, border: 'none', background: '#d9534f', color: '#fff' }}>Confirm</button>
        </div>
      </div>
    </div>
  );
}

function Toolbar({ activeTab, setActiveTab, search, setSearch, filters, setFilters, templateOptions, ownerOptions }) {
  const [loggingEnabled, setLoggingEnabled] = useState(isLoggingEnabled());

  const tabs = [
    { key: 'documents', label: 'Documents' },
    { key: 'announcements', label: 'Announcements' },
    { key: 'templates', label: 'Templates' },
    { key: 'journeys', label: 'Tracing (Journey)' },
    { key: 'tracking', label: 'Tracking' }
  ];

  const handleLoggingToggle = () => {
    const newState = toggleLogging();
    setLoggingEnabled(newState);
  };

  return (
    <div style={{ background: '#f7f7f7', padding: 10, borderBottom: '1px solid #e5e5e5' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {tabs.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #ddd', background: activeTab === t.key ? '#0d6efd' : '#fff', color: activeTab === t.key ? '#fff' : '#333' }}>
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ddd', minWidth: 220 }} />
          <select value={filters.owner || ''} onChange={e => setFilters(prev => ({ ...prev, owner: e.target.value || undefined }))} style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ddd' }}>
            <option value="">Owner: Any</option>
            {ownerOptions.map(o => <option key={o.uid} value={o.uid}>{o.name || o.email || o.uid}</option>)}
          </select>
          <select value={filters.templateId || ''} onChange={e => setFilters(prev => ({ ...prev, templateId: e.target.value || undefined }))} style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ddd' }}>
            <option value="">Template: Any</option>
            {templateOptions.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {activeTab === 'tracking' && (
            <select value={String(filters.hasTracking ?? '')} onChange={e => setFilters(prev => ({ ...prev, hasTracking: e.target.value === '' ? undefined : e.target.value === 'true' }))} style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ddd' }}>
              <option value="">Has Tracking: Any</option>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          )}
          <button 
            onClick={handleLoggingToggle}
            style={{ 
              padding: '8px 12px', 
              borderRadius: 6, 
              border: loggingEnabled ? '2px solid #28a745' : '2px solid #dc3545',
              background: loggingEnabled ? '#e7f5e9' : '#f8e7e7',
              color: loggingEnabled ? '#28a745' : '#dc3545',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
            title={loggingEnabled ? 'Frontend logging is ON' : 'Frontend logging is OFF'}
          >
            {loggingEnabled ? '🔍 Logging ON' : '🔇 Logging OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ListView({ rows, renderRow, emptyText = 'No items found.' }) {
  return (
    <div style={{ padding: 12 }}>
      {rows.length === 0 ? (
        <div style={{ color: '#777', padding: 20 }}>{emptyText}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map(renderRow)}
        </div>
      )}
    </div>
  );
}

function AdminDeletePage() {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [activeTab, setActiveTab] = useState('documents');
  // Entry authorization for sadmin role
  const [entryAuthorized, setEntryAuthorized] = useState(userRole !== 'sadmin');
  const [entryAskOpen, setEntryAskOpen] = useState(false);

  // datasets
  const [documents, setDocuments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [trackings, setTrackings] = useState([]);

  // ui state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ owner: undefined, templateId: undefined, hasTracking: undefined });
  const [passwordPrompt, setPasswordPrompt] = useState({ open: false, prompt: '', action: null });

  const [ownerOptions, setOwnerOptions] = useState([]);
  const [templateOptions, setTemplateOptions] = useState([]);

  // Gate access for sadmin: require password on entry
  useEffect(() => {
    if (userRole === 'sadmin') {
      if (!entryAuthorized && !entryAskOpen) setEntryAskOpen(true);
    } else if (userRole && userRole !== 'sadmin') {
      setEntryAuthorized(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole]);

  // Load owners and templates for filter dropdowns
  useEffect(() => {
    const loadMeta = async () => {
      try {
        const users = await apiService.getAllUsers();
        const owners = (users.data || users).map(u => ({ uid: u.uid, name: `${u.firstName || ''} ${u.lastName || ''}`.trim(), email: u.email }))
          .filter(u => u.uid);
        setOwnerOptions(owners);
      } catch {
        // ignore
      }
      try {
        const tmpl = await apiService.getTemplates();
        const opts = (tmpl.data || tmpl).map(t => ({ id: t.id, name: t.name || t.id }));
        setTemplateOptions(opts);
      } catch {
        // ignore
      }
    };
    loadMeta();
  }, []);

  // Load data per tab
  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      if (activeTab === 'documents') {
        const res = await apiService.adminListDocuments({ owner: filters.owner, templateId: filters.templateId, search, hasTracking: filters.hasTracking });
        setDocuments(res.data || res.documents || res);
      } else if (activeTab === 'announcements') {
        const res = await apiService.getAnnouncements(true);
        setAnnouncements(res.announcements || res.data || []);
      } else if (activeTab === 'templates') {
        const res = await apiService.getTemplates();
        setTemplates(res.data || res);
      } else if (activeTab === 'journeys') {
        const res = await apiService.adminListJourneys({ owner: filters.owner, templateId: filters.templateId, search });
        setJourneys(res.data || res);
      } else if (activeTab === 'tracking') {
        const res = await apiService.adminListTracking({ owner: filters.owner, templateId: filters.templateId, search });
        setTrackings(res.data || res);
      }
    } catch (e) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [activeTab, filters, search]);

  useEffect(() => { 
    load(); 
  }, [activeTab, load]);
  useEffect(() => { 
    const t = setTimeout(load, 300); 
    return () => clearTimeout(t); 
  }, [search, filters.owner, filters.templateId, filters.hasTracking, load]);

  const requirePassword = (prompt, action) => {
    setPasswordPrompt({ open: true, prompt, action });
  };

  const handlePasswordConfirm = async (pwd) => {
    const action = passwordPrompt.action;
    setPasswordPrompt({ open: false, prompt: '', action: null });
    if (pwd !== 'pfdel') {
      alert('Incorrect password');
      return;
    }
    try {
      await action();
      await load();
    } catch (e) {
      alert(e.message || 'Operation failed');
    }
  };

  const deleteDocument = (row) => {
    const ask = window.confirm('Delete this document? You may choose to also clear tracking and journey next.');
    if (!ask) return;
    const alsoTracking = window.confirm('Also delete the linked tracking?');
    const alsoJourney = window.confirm('Also delete the linked journey?');
    requirePassword('Enter password to delete this document.', async () => {
      await apiService.adminDeleteDocument(row.id, { deleteTracking: alsoTracking, deleteJourney: alsoJourney });
    });
  };

  const deleteAnnouncement = (row) => {
    const ask = window.confirm('Delete this announcement?');
    if (!ask) return;
    requirePassword('Enter password to delete this announcement.', async () => {
      await apiService.deleteAnnouncement(row.id || row.announcementId);
    });
  };

  const deleteTemplate = (row) => {
    const ask = window.confirm('Delete this template?');
    if (!ask) return;
    const cascade = window.confirm('Also delete ALL documents created from this template (including journeys)?');
    requirePassword('Enter password to delete this template.', async () => {
      await apiService.adminDeleteTemplate(row.id, { cascadeDocuments: cascade });
    });
  };

  const clearTracking = (row) => {
    const ask = window.confirm('Clear tracking on this document?');
    if (!ask) return;
    requirePassword('Enter password to clear tracking.', async () => {
      await apiService.adminClearTracking(row.id);
    });
  };

  const deleteJourney = (row) => {
    const ask = window.confirm('Delete this journey?');
    if (!ask) return;
    requirePassword('Enter password to delete this journey.', async () => {
      await apiService.adminDeleteJourney(row.id || row.journeyId);
    });
  };

  const renderRow = {
    documents: (d) => (
      <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #eee', borderRadius: 8, padding: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontWeight: 600 }}>{d.data?.title || d.data?.templateName || d.documentType || d.id}</div>
          <div style={{ color: '#777', fontSize: 12 }}>Owner: {d.ownerId || 'N/A'} | Template: {d.data?.templateName || d.data?.templateId || 'N/A'} | Tracking: {String(d.hasTracking)}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => deleteDocument(d)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#d9534f', color: '#fff' }}>Delete</button>
        </div>
      </div>
    ),
    announcements: (a) => (
      <div key={a.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #eee', borderRadius: 8, padding: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontWeight: 600 }}>{a.title}</div>
          <div style={{ color: '#777', fontSize: 12 }}>By: {a.authorName || a.postedBy}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => deleteAnnouncement(a)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#d9534f', color: '#fff' }}>Delete</button>
        </div>
      </div>
    ),
    templates: (t) => (
      <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #eee', borderRadius: 8, padding: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontWeight: 600 }}>{t.name}</div>
          <div style={{ color: '#777', fontSize: 12 }}>Latest ver: {t.latestVersion || t.version || '1'} | Active: {String(t.isActive)}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => deleteTemplate(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#d9534f', color: '#fff' }}>Delete</button>
        </div>
      </div>
    ),
    journeys: (j) => (
      <div key={j.id || j.journeyId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #eee', borderRadius: 8, padding: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontWeight: 600 }}>Journey: {j.id || j.journeyId}</div>
          <div style={{ color: '#777', fontSize: 12 }}>Doc: {j.document?.title || j.document?.templateName || j.document?.documentType || j.documentId}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => deleteJourney(j)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#d9534f', color: '#fff' }}>Delete</button>
        </div>
      </div>
    ),
    tracking: (t) => (
      <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #eee', borderRadius: 8, padding: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontWeight: 600 }}>{t.data?.title || t.data?.templateName || t.documentType || t.id}</div>
          <div style={{ color: '#777', fontSize: 12 }}>Owner: {t.ownerId || 'N/A'} | Template: {t.data?.templateName || t.data?.templateId || 'N/A'}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => clearTracking(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#ffc107', color: '#000' }}>Clear Tracking</button>
        </div>
      </div>
    )
  };

  const rows = useMemo(() => {
    if (activeTab === 'documents') return Array.isArray(documents.data) ? documents.data : documents;
    if (activeTab === 'announcements') return announcements;
    if (activeTab === 'templates') return Array.isArray(templates.data) ? templates.data : templates;
    if (activeTab === 'journeys') return Array.isArray(journeys.data) ? journeys.data : journeys;
    if (activeTab === 'tracking') return Array.isArray(trackings.data) ? trackings.data : trackings;
    return [];
  }, [activeTab, documents, announcements, templates, journeys, trackings]);

  if (!(userRole === 'admin' || userRole === 'sadmin')) {
    navigate('/home');
    return null;
  }

  // If sadmin is not yet authorized, show entry modal and block content
  if (userRole === 'sadmin' && !entryAuthorized) {
    return (
      <>
        <ConfirmPasswordModal
          open={entryAskOpen}
          prompt="Enter password to access the Admin Delete page."
          onCancel={() => navigate('/superadmin', { replace: true })}
          onConfirm={(pwd) => {
            if (pwd === 'pfdel') {
              setEntryAuthorized(true);
              setEntryAskOpen(false);
            } else {
              navigate('/superadmin', { replace: true });
            }
          }}
        />
      </>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <Toolbar activeTab={activeTab} setActiveTab={setActiveTab} search={search} setSearch={setSearch}
        filters={filters} setFilters={setFilters} templateOptions={templateOptions} ownerOptions={ownerOptions} />
      <div style={{ flex: 1, overflow: 'auto', background: '#fafafa' }}>
        {error && <div style={{ color: '#b94a48', background: '#f2dede', padding: 10, borderBottom: '1px solid #ebccd1' }}>{error}</div>}
        {loading ? (
          <div style={{ padding: 20 }}>Loading...</div>
        ) : (
          <ListView rows={rows} renderRow={renderRow[activeTab]} />
        )}
      </div>
      <ConfirmPasswordModal open={passwordPrompt.open} prompt={passwordPrompt.prompt}
        onCancel={() => setPasswordPrompt({ open: false, prompt: '', action: null })}
        onConfirm={handlePasswordConfirm}
      />
    </div>
  );
}

export default AdminDeletePage;
