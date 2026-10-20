import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useHospital } from '../context/HospitalContext';
import { useAuth } from '../context/AuthContext';
import { Settings, Users, ShieldCheck, Database, History, UserPlus, Key, HardDrive, Download, AlertTriangle, LogIn } from 'lucide-react';

export const AdminSettingsPage: React.FC = () => {
  const { settings, refreshSettings } = useHospital();
  const { user, isAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'users' | 'profile' | 'backups' | 'audit'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [backups, setBackups] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Add User Modal
  const [isAddUserOpen, setIsAddUserOpen] = useState<boolean>(false);
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    full_name: '',
    role_id: '',
    email: '',
    phone: ''
  });
  const [userError, setUserError] = useState<string>('');

  // Hospital Profile Editor
  const [profileForm, setProfileForm] = useState<any>({
    hospital_name: '',
    tagline: '',
    phone_primary: '',
    email: '',
    city: '',
    tax_id: ''
  });

  const fetchData = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [usersRes, rolesRes, bkpRes, auditRes] = await Promise.all([
        api.get('/admin/users'),
        api.get('/admin/roles'),
        api.get('/admin/backups'),
        api.get('/admin/audit-logs', { params: { limit: 50 } })
      ]);
      setUsers(usersRes.data);
      setRoles(rolesRes.data);
      setBackups(bkpRes.data);
      setAuditLogs(auditRes.data);

      if (settings) {
        setProfileForm({
          hospital_name: settings.hospital_name || 'JVR Hospital',
          tagline: 'Healthcare with Compassion and Excellence',
          phone_primary: '+91 80 2345 6789',
          email: 'admin@jvrhospital.local',
          city: 'Bengaluru',
          tax_id: '29ABCDE1234F1Z5'
        });
      }
    } catch (err) {
      console.error('Failed to load admin data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAdmin]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    if (!newUser.username.trim()) {
      setUserError('Username is required (at least 3 characters).');
      return;
    }
    if (!newUser.full_name.trim()) {
      setUserError('Full Name is required.');
      return;
    }
    if (!newUser.password || newUser.password.length < 6) {
      setUserError('Password must be at least 6 characters.');
      return;
    }
    if (!newUser.role_id) {
      setUserError('Please select a staff role from the dropdown.');
      return;
    }

    try {
      const payload: any = {
        username: newUser.username.trim(),
        full_name: newUser.full_name.trim(),
        password: newUser.password,
        role_id: newUser.role_id
      };
      if (newUser.email?.trim()) payload.email = newUser.email.trim();
      if (newUser.phone?.trim()) payload.phone = newUser.phone.trim();

      await api.post('/admin/users', payload);
      setIsAddUserOpen(false);
      setNewUser({
        username: '',
        password: '',
        full_name: '',
        role_id: '',
        email: '',
        phone: ''
      });
      fetchData();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const msg = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
          : 'Failed to create user account.';
      setUserError(msg);
    }
  };

  const handleToggleActive = async (userId: string, currentActive: boolean) => {
    try {
      await api.put(`/admin/users/${userId}`, { is_active: !currentActive });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update user status.');
    }
  };

  const handleTriggerBackup = async () => {
    try {
      const res = await api.post('/admin/backup');
      alert(`Local backup generated successfully!\nFile: ${res.data.filename}\nChecksum: ${res.data.checksum_sha256}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Backup trigger failed.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', profileForm);
      await refreshSettings();
      alert('Hospital settings updated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save settings.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '620px', margin: '3rem auto' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: '#fee2e2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.25rem auto'
        }}>
          <ShieldCheck size={36} color="#dc2626" />
        </div>
        <h2 style={{ fontSize: '1.4rem', color: '#0f172a', marginBottom: '0.5rem' }}>
          Administrator Privileges Required
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '1.5rem', lineHeight: '1.6' }}>
          You are currently signed in as <strong>{user?.full_name || user?.username}</strong> with role <strong>{user?.role}</strong>.<br />
          Under hospital governance and DPDP regulations, only the <strong>Administrator</strong> can add or manage staff accounts, role permissions, and disaster recovery backups.
        </p>
        <button
          className="btn btn-primary"
          onClick={() => logout()}
          style={{ padding: '0.65rem 1.75rem', fontSize: '0.95rem' }}
        >
          <LogIn size={18} /> Switch to Administrator Account
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Settings size={24} color="#0d9488" /> Hospital Administration & Governance
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            User credentials, role permissions, disaster recovery backups, and audit trails
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'users' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'users' ? 600 : 500,
            color: activeTab === 'users' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Staff User Management ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'profile' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'profile' ? 600 : 500,
            color: activeTab === 'profile' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Hospital Settings & Branding
        </button>
        <button
          onClick={() => setActiveTab('backups')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'backups' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'backups' ? 600 : 500,
            color: activeTab === 'backups' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Database Backups & Recovery ({backups.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'audit' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'audit' ? 600 : 500,
            color: activeTab === 'audit' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          System Audit Trail ({auditLogs.length})
        </button>
      </div>

      {/* Tab 1: User Management */}
      {activeTab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary btn-sm" onClick={() => setIsAddUserOpen(true)}>
              <UserPlus size={16} /> Add Staff Account
            </button>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Full Name</th>
                  <th>Assigned Role</th>
                  <th>Contact Email / Phone</th>
                  <th>Account Status</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td><strong>{u.username}</strong></td>
                    <td>{u.full_name}</td>
                    <td><span className="badge badge-info">{u.role?.name || 'Staff'}</span></td>
                    <td>{u.email || u.phone || '-'}</td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'Never'}
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ color: u.is_active ? '#dc2626' : '#166534', fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => handleToggleActive(u.id, u.is_active)}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Profile Settings */}
      {activeTab === 'profile' && (
        <div className="card" style={{ maxWidth: '650px', padding: '1.75rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1.25rem' }}>Hospital Profile Information</h3>
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Hospital Name</label>
              <input
                type="text"
                value={profileForm.hospital_name}
                onChange={e => setProfileForm({ ...profileForm, hospital_name: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Tagline</label>
              <input
                type="text"
                value={profileForm.tagline}
                onChange={e => setProfileForm({ ...profileForm, tagline: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Phone</label>
                <input
                  type="text"
                  value={profileForm.phone_primary}
                  onChange={e => setProfileForm({ ...profileForm, phone_primary: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="submit" className="btn btn-primary">
                Save Configuration Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Backups */}
      {activeTab === 'backups' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>On-Demand Database Backup</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                Generates a point-in-time compressed database dump with SHA-256 verification hash to local server storage
              </p>
            </div>
            <button className="btn btn-primary" onClick={handleTriggerBackup}>
              <Database size={16} /> Create Backup Snapshot
            </button>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Backup File</th>
                  <th>Size</th>
                  <th>SHA-256 Integrity Checksum</th>
                  <th>Type</th>
                  <th>Created At</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {backups.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No backup snapshots created yet. Click "Create Backup Snapshot" to initiate.
                    </td>
                  </tr>
                ) : (
                  backups.map(b => (
                    <tr key={b.id}>
                      <td><strong>{b.filename}</strong></td>
                      <td>{(b.file_size_bytes / 1024).toFixed(1)} KB</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#475569' }}>
                        {b.checksum_sha256 ? `${b.checksum_sha256.slice(0, 16)}...` : '-'}
                      </td>
                      <td><span className="badge badge-neutral">{b.backup_type}</span></td>
                      <td>{new Date(b.created_at).toLocaleString('en-IN')}</td>
                      <td><span className="badge badge-success">{b.status}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Audit Logs */}
      {activeTab === 'audit' && (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Operator</th>
                <th>Action Code</th>
                <th>Resource</th>
                <th>IP Address</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map(a => (
                <tr key={a.id}>
                  <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {new Date(a.created_at).toLocaleString('en-IN')}
                  </td>
                  <td><strong>{a.username || 'System'}</strong></td>
                  <td><span className="badge badge-info">{a.action}</span></td>
                  <td>{a.resource_type} ({a.resource_id || '-'})</td>
                  <td>{a.ip_address || 'Localhost'}</td>
                  <td style={{ fontSize: '0.8rem', color: '#475569', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {JSON.stringify(a.details || {})}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add User Modal */}
      {isAddUserOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Add Staff User</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsAddUserOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleCreateUser} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {userError && (
                <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                  {userError}
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={newUser.full_name}
                  onChange={e => setNewUser({ ...newUser, full_name: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Username *</label>
                <input
                  type="text"
                  required
                  value={newUser.username}
                  onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Initial Password *</label>
                <input
                  type="password"
                  required
                  value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Role *</label>
                <select
                  required
                  value={newUser.role_id}
                  onChange={e => setNewUser({ ...newUser, role_id: e.target.value })}
                >
                  <option value="">-- Choose Staff Role --</option>
                  {roles.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.name} - {r.description}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddUserOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Staff Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
