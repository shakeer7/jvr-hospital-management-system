import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Search, UserPlus, Phone, Calendar, AlertCircle, FileText, Printer, CheckCircle2 } from 'lucide-react';

export const PatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Register Modal State
  const [isRegisterOpen, setIsRegisterOpen] = useState<boolean>(false);
  const [isDuplicateWarning, setIsDuplicateWarning] = useState<boolean>(false);
  const [duplicateMatches, setDuplicateMatches] = useState<any[]>([]);
  const [newPatient, setNewPatient] = useState({
    first_name: '',
    last_name: '',
    gender: 'Male',
    age_years: 30,
    phone: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    blood_group: 'O+',
    address: '',
    city: 'Bengaluru',
    pincode: '560001',
    allergies: 'None',
    medical_history: 'None'
  });
  const [registerError, setRegisterError] = useState<string>('');

  // View Details Modal State
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const fetchPatients = async (query = '') => {
    setLoading(true);
    try {
      const res = await api.get('/patients', { params: { query: query || undefined } });
      setPatients(res.data);
    } catch (err) {
      console.error('Failed to load patients', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPatients(searchQuery);
  };

  const checkDuplicate = async () => {
    if (newPatient.phone.trim().length >= 10 && newPatient.first_name.trim().length >= 2) {
      try {
        const res = await api.post('/patients/check-duplicate', null, {
          params: { phone: newPatient.phone.trim(), first_name: newPatient.first_name.trim() }
        });
        if (res.data.is_duplicate_suspected) {
          setIsDuplicateWarning(true);
          setDuplicateMatches(res.data.matches);
        } else {
          setIsDuplicateWarning(false);
        }
      } catch (err) {
        // ignore check failure
      }
    }
  };

  const handleRegister = async (force = false) => {
    setRegisterError('');
    try {
      await api.post('/patients', newPatient, { params: { force_duplicate: force } });
      setIsRegisterOpen(false);
      setIsDuplicateWarning(false);
      setNewPatient({
        first_name: '',
        last_name: '',
        gender: 'Male',
        age_years: 30,
        phone: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
        blood_group: 'O+',
        address: '',
        city: 'Bengaluru',
        pincode: '560001',
        allergies: 'None',
        medical_history: 'None'
      });
      fetchPatients();
    } catch (err: any) {
      if (err.response?.status === 409) {
        setIsDuplicateWarning(true);
      } else {
        setRegisterError(err.response?.data?.detail || 'Failed to register patient.');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Patient Directory & Registration</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Search registered patients by UHID, full name, or mobile number
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setIsRegisterOpen(true);
            setIsDuplicateWarning(false);
            setRegisterError('');
          }}
        >
          <UserPlus size={18} /> Register New Patient
        </button>
      </div>

      {/* Search Bar */}
      <div className="card" style={{ padding: '0.85rem 1.25rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              placeholder="Search by UHID (e.g. JVR-2026-00001), patient name, or phone..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.4rem' }}
            />
            <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
          </div>
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
          {searchQuery && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                fetchPatients('');
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Patient Table */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>UHID Number</th>
              <th>Patient Name</th>
              <th>Gender / Age</th>
              <th>Blood Group</th>
              <th>Contact Phone</th>
              <th>City</th>
              <th>Registered On</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  Loading patient records...
                </td>
              </tr>
            ) : patients.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                  No patients found matching your search. Click "Register New Patient" to enroll a patient.
                </td>
              </tr>
            ) : (
              patients.map(p => (
                <tr key={p.id}>
                  <td>
                    <span className="badge badge-info" style={{ fontWeight: 700, letterSpacing: '0.04em' }}>
                      {p.uhid}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{p.first_name} {p.last_name}</td>
                  <td>{p.gender}, {p.age_years || '-'} yrs</td>
                  <td><span className="badge badge-neutral">{p.blood_group || 'N/A'}</span></td>
                  <td>{p.phone}</td>
                  <td>{p.city || 'Local'}</td>
                  <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {new Date(p.created_at).toLocaleDateString('en-IN')}
                  </td>
                  <td>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedPatient(p)}
                    >
                      <FileText size={14} /> Profile
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Register Patient Modal */}
      {isRegisterOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>New Patient Intake & UHID Generation</h3>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setIsRegisterOpen(false)}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {registerError && (
                <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                  {registerError}
                </div>
              )}

              {/* Duplicate Suspected Warning */}
              {isDuplicateWarning && (
                <div style={{ backgroundColor: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', padding: '1rem', borderRadius: '8px', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    <AlertCircle size={18} /> Potential Duplicate Patient Detected
                  </div>
                  <p style={{ margin: 0, marginBottom: '0.65rem' }}>
                    A patient with the same phone number ({newPatient.phone}) is already registered:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '0.75rem' }}>
                    {duplicateMatches.map(m => (
                      <div key={m.id} style={{ backgroundColor: '#fff', padding: '0.4rem 0.6rem', borderRadius: '4px', border: '1px solid #fde68a' }}>
                        <strong>{m.uhid}</strong> - {m.name} ({m.gender}, {m.age_years} yrs)
                      </div>
                    ))}
                  </div>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleRegister(true)}
                  >
                    Confirm & Register as New Person Anyway
                  </button>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>First Name *</label>
                  <input
                    type="text"
                    required
                    value={newPatient.first_name}
                    onChange={e => setNewPatient({ ...newPatient, first_name: e.target.value })}
                    onBlur={checkDuplicate}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newPatient.last_name}
                    onChange={e => setNewPatient({ ...newPatient, last_name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Gender *</label>
                  <select
                    value={newPatient.gender}
                    onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Age (Years) *</label>
                  <input
                    type="number"
                    min="0"
                    max="125"
                    value={newPatient.age_years}
                    onChange={e => setNewPatient({ ...newPatient, age_years: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={newPatient.phone}
                    onChange={e => setNewPatient({ ...newPatient, phone: e.target.value })}
                    onBlur={checkDuplicate}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Blood Group</label>
                  <select
                    value={newPatient.blood_group}
                    onChange={e => setNewPatient({ ...newPatient, blood_group: e.target.value })}
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Emergency Contact Name</label>
                  <input
                    type="text"
                    value={newPatient.emergency_contact_name}
                    onChange={e => setNewPatient({ ...newPatient, emergency_contact_name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Emergency Contact Phone</label>
                  <input
                    type="tel"
                    value={newPatient.emergency_contact_phone}
                    onChange={e => setNewPatient({ ...newPatient, emergency_contact_phone: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Residential Address</label>
                  <input
                    type="text"
                    value={newPatient.address}
                    onChange={e => setNewPatient({ ...newPatient, address: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Known Drug / Food Allergies</label>
                  <input
                    type="text"
                    value={newPatient.allergies}
                    onChange={e => setNewPatient({ ...newPatient, allergies: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Past Medical History</label>
                  <input
                    type="text"
                    value={newPatient.medical_history}
                    onChange={e => setNewPatient({ ...newPatient, medical_history: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setIsRegisterOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => handleRegister(false)}
              >
                Save & Generate UHID
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Patient Profile View Modal */}
      {selectedPatient && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="badge badge-info" style={{ fontSize: '0.85rem' }}>{selectedPatient.uhid}</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{selectedPatient.first_name} {selectedPatient.last_name}</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedPatient(null)}>✕</button>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Gender & Age</span>
                  <div style={{ fontWeight: 600 }}>{selectedPatient.gender}, {selectedPatient.age_years} Years</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Blood Group</span>
                  <div style={{ fontWeight: 600 }}>{selectedPatient.blood_group || 'Not recorded'}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Phone Number</span>
                  <div style={{ fontWeight: 600 }}>{selectedPatient.phone}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Emergency Contact</span>
                  <div style={{ fontWeight: 600 }}>{selectedPatient.emergency_contact_name || '-'} ({selectedPatient.emergency_contact_phone || '-'})</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Address</span>
                  <div style={{ fontWeight: 500 }}>{selectedPatient.address || '-'}, {selectedPatient.city || 'Bengaluru'}</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={{ fontSize: '0.75rem', color: '#dc2626', textTransform: 'uppercase', fontWeight: 700 }}>Known Allergies</span>
                  <div style={{ fontWeight: 600, color: '#991b1b' }}>{selectedPatient.allergies || 'No known drug allergies'}</div>
                </div>
              </div>
            </div>

            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print Registration Slip
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedPatient(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
