import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { AlertTriangle, UserPlus, CheckCircle2, ArrowRight } from 'lucide-react';

export const EmergencyPage: React.FC = () => {
  const [queue, setQueue] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Intake Modal
  const [isIntakeOpen, setIsIntakeOpen] = useState<boolean>(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [triageLevel, setTriageLevel] = useState<string>('RED_RESUSCITATION');
  const [arrivalMode, setArrivalMode] = useState<string>('Ambulance');
  const [primaryComplaint, setPrimaryComplaint] = useState<string>('');
  const [triageNotes, setTriageNotes] = useState<string>('');

  // Disposition Modal
  const [selectedEmergency, setSelectedEmergency] = useState<any | null>(null);
  const [disposition, setDisposition] = useState<string>('ADMIT_IPD');

  const fetchEmergency = async () => {
    setLoading(true);
    try {
      const [emRes, ptsRes] = await Promise.all([
        api.get('/emergency/queue'),
        api.get('/patients', { params: { limit: 100 } })
      ]);
      setQueue(emRes.data);
      setPatients(ptsRes.data);
    } catch (err) {
      console.error('Failed to load emergency queue', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmergency();
  }, []);

  const handleIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !primaryComplaint) return;

    try {
      await api.post('/emergency/intake', {
        patient_id: selectedPatientId,
        triage_level: triageLevel,
        arrival_mode: arrivalMode,
        primary_complaint: primaryComplaint,
        triage_notes: triageNotes
      });
      setIsIntakeOpen(false);
      setSelectedPatientId('');
      setPrimaryComplaint('');
      setTriageNotes('');
      fetchEmergency();
    } catch (err) {
      alert('Failed to register emergency triage.');
    }
  };

  const handleDispositionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmergency) return;

    try {
      await api.put(`/emergency/cases/${selectedEmergency.emergency_id}/disposition`, {
        disposition
      });
      setSelectedEmergency(null);
      fetchEmergency();
    } catch (err) {
      alert('Failed to update case disposition.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={24} /> Emergency Department & Triage
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            24x7 acute patient triage queue, rapid intake, and transfer disposition
          </p>
        </div>
        <button
          className="btn btn-danger"
          onClick={() => setIsIntakeOpen(true)}
        >
          <UserPlus size={18} /> Rapid Emergency Intake
        </button>
      </div>

      {/* Triage Priority Legend */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '0.85rem 1rem', borderRadius: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#991b1b', fontSize: '0.9rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444' }}></span>
            RED (Resuscitation)
          </div>
          <div style={{ fontSize: '0.75rem', color: '#b91c1c', marginTop: '0.2rem' }}>Immediate life threat • Zero waiting time</div>
        </div>

        <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '0.85rem 1rem', borderRadius: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#92400e', fontSize: '0.9rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b' }}></span>
            YELLOW (Emergent)
          </div>
          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.2rem' }}>Potential life/limb threat • Urgent clinical care</div>
        </div>

        <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.85rem 1rem', borderRadius: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#166534', fontSize: '0.9rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981' }}></span>
            GREEN (Non-Urgent)
          </div>
          <div style={{ fontSize: '0.75rem', color: '#15803d', marginTop: '0.2rem' }}>Minor trauma or illness • Route to OPD when stable</div>
        </div>
      </div>

      {/* Emergency Active Cases Table */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Priority Level</th>
              <th>UHID</th>
              <th>Patient Name</th>
              <th>Gender / Age</th>
              <th>Arrival Mode</th>
              <th>Chief Complaint</th>
              <th>Intake Time</th>
              <th>Disposition Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  Loading emergency queue...
                </td>
              </tr>
            ) : queue.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                  No active emergency cases in triage.
                </td>
              </tr>
            ) : (
              queue.map(q => {
                const isRed = q.triage_level.includes('RED');
                const isYellow = q.triage_level.includes('YELLOW');

                return (
                  <tr key={q.emergency_id} style={{ backgroundColor: isRed ? '#fff5f5' : isYellow ? '#fffdf5' : '#fff' }}>
                    <td>
                      <span className={`badge ${isRed ? 'badge-danger' : isYellow ? 'badge-warning' : 'badge-success'}`}>
                        {q.triage_level.replace('_', ' ')}
                      </span>
                    </td>
                    <td><span className="badge badge-info">{q.uhid}</span></td>
                    <td style={{ fontWeight: 700 }}>{q.name}</td>
                    <td>{q.gender}, {q.age} yrs</td>
                    <td>{q.arrival_mode}</td>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{q.primary_complaint}</td>
                    <td>{new Date(q.start_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedEmergency(q)}
                      >
                        Set Disposition <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Rapid Intake Modal */}
      {isIntakeOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '550px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#dc2626' }}>Rapid Emergency Intake</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsIntakeOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleIntakeSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={e => setSelectedPatientId(e.target.value)}
                >
                  <option value="">-- Choose Patient by Name or UHID --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.uhid} - {p.first_name} {p.last_name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Triage Urgency Level *</label>
                  <select
                    value={triageLevel}
                    onChange={e => setTriageLevel(e.target.value)}
                  >
                    <option value="RED_RESUSCITATION">RED (Resuscitation / Immediate)</option>
                    <option value="YELLOW_EMERGENT">YELLOW (Emergent / Urgent)</option>
                    <option value="GREEN_NON_URGENT">GREEN (Non-Urgent)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Arrival Mode</label>
                  <select
                    value={arrivalMode}
                    onChange={e => setArrivalMode(e.target.value)}
                  >
                    <option value="Ambulance">Ambulance (108 / Private)</option>
                    <option value="Walk-in">Walk-in / Relative</option>
                    <option value="Police">Police / Road Accident</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Primary Chief Complaint *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Severe chest pain radiating to left arm, trauma, acute breathlessness"
                  value={primaryComplaint}
                  onChange={e => setPrimaryComplaint(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Triage Clinical Notes</label>
                <textarea
                  rows={3}
                  placeholder="Initial vitals, conscious level (GCS), active bleeding..."
                  value={triageNotes}
                  onChange={e => setTriageNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsIntakeOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Admit to Triage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disposition Modal */}
      {selectedEmergency && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Update Case Disposition</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedEmergency(null)}>✕</button>
            </div>

            <form onSubmit={handleDispositionSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                Patient: <strong>{selectedEmergency.name}</strong> ({selectedEmergency.uhid})
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Disposition Destination *</label>
                <select
                  value={disposition}
                  onChange={e => setDisposition(e.target.value)}
                >
                  <option value="ADMIT_IPD">Admit to Inpatient Department (IPD / ICU)</option>
                  <option value="TRANSFER_OPD">Stabilized - Transfer to OPD Clinic</option>
                  <option value="DISCHARGED">Stabilized & Discharged Home</option>
                  <option value="REFERRED">Referred to Higher Tertiary Center</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedEmergency(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Finalize Disposition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
