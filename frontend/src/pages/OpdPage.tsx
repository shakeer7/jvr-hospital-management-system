import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { Calendar, UserPlus, Clock, Stethoscope, CheckCircle2, ChevronRight, FileText } from 'lucide-react';

export const OpdPage: React.FC = () => {
  const [queue, setQueue] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'queue' | 'appointments'>('queue');
  const [loading, setLoading] = useState<boolean>(true);

  // Walk-in Register Modal
  const [isWalkinOpen, setIsWalkinOpen] = useState<boolean>(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [consultationFee, setConsultationFee] = useState<number>(300);
  const [symptomsInput, setSymptomsInput] = useState<string>('');

  // Consultation Modal
  const [selectedVisit, setSelectedVisit] = useState<any | null>(null);
  const [diagnosis, setDiagnosis] = useState<string>('');
  const [treatmentPlan, setTreatmentPlan] = useState<string>('');
  const [queueStatus, setQueueStatus] = useState<string>('COMPLETED');

  const fetchOPD = async () => {
    setLoading(true);
    try {
      const [queueRes, apptRes, ptsRes] = await Promise.all([
        api.get('/opd/queue'),
        api.get('/opd/appointments'),
        api.get('/patients', { params: { limit: 100 } })
      ]);
      setQueue(queueRes.data);
      setAppointments(apptRes.data);
      setPatients(ptsRes.data);
    } catch (err) {
      console.error('Failed to load OPD data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOPD();
  }, []);

  const handleRegisterWalkin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    try {
      await api.post('/opd/register-visit', {
        patient_id: selectedPatientId,
        consultation_fee: consultationFee,
        symptoms: symptomsInput
      });
      setIsWalkinOpen(false);
      setSelectedPatientId('');
      setSymptomsInput('');
      fetchOPD();
    } catch (err) {
      alert('Failed to register walk-in patient.');
    }
  };

  const handleSaveConsultation = async () => {
    if (!selectedVisit) return;
    try {
      await api.put(`/opd/visits/${selectedVisit.visit_id}/consultation`, {
        diagnosis,
        treatment_plan: treatmentPlan,
        queue_status: queueStatus
      });
      setSelectedVisit(null);
      fetchOPD();
    } catch (err) {
      alert('Failed to update consultation record.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Outpatient Department (OPD)</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Live outpatient queue management, tokens, appointments, and consultation notes
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setIsWalkinOpen(true)}
        >
          <UserPlus size={18} /> Register Walk-in OPD Token
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('queue')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'queue' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'queue' ? 600 : 500,
            color: activeTab === 'queue' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Today's Waiting Queue ({queue.filter(q => q.queue_status !== 'COMPLETED').length})
        </button>
        <button
          onClick={() => setActiveTab('appointments')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'appointments' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'appointments' ? 600 : 500,
            color: activeTab === 'appointments' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Scheduled Appointments ({appointments.length})
        </button>
      </div>

      {/* Tab 1: Queue */}
      {activeTab === 'queue' && (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Token #</th>
                <th>Patient UHID</th>
                <th>Patient Name</th>
                <th>Gender / Age</th>
                <th>Reported Symptoms</th>
                <th>Queue Status</th>
                <th>Fee</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading OPD queue...
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    No patients currently waiting in today's OPD queue.
                  </td>
                </tr>
              ) : (
                queue.map(q => (
                  <tr key={q.visit_id}>
                    <td>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: '#0d9488',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '0.9rem'
                      }}>
                        {q.token_number}
                      </span>
                    </td>
                    <td><span className="badge badge-info">{q.uhid}</span></td>
                    <td style={{ fontWeight: 600 }}>{q.name}</td>
                    <td>{q.gender}, {q.age} yrs</td>
                    <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {q.symptoms || '-'}
                    </td>
                    <td>
                      <span className={`badge ${
                        q.queue_status === 'WAITING' ? 'badge-warning' :
                        q.queue_status === 'IN_CONSULTATION' ? 'badge-info' : 'badge-success'
                      }`}>
                        {q.queue_status}
                      </span>
                    </td>
                    <td>₹{q.consultation_fee}</td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSelectedVisit(q);
                          setDiagnosis(q.diagnosis || '');
                          setTreatmentPlan(q.treatment_plan || '');
                          setQueueStatus(q.queue_status === 'WAITING' ? 'IN_CONSULTATION' : q.queue_status);
                        }}
                      >
                        <Stethoscope size={14} /> Consult
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Appointments */}
      {activeTab === 'appointments' && (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Appt Date</th>
                <th>Slot</th>
                <th>UHID</th>
                <th>Patient Name</th>
                <th>Contact</th>
                <th>Reason for Visit</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No appointments scheduled.
                  </td>
                </tr>
              ) : (
                appointments.map(a => (
                  <tr key={a.id}>
                    <td>{a.appointment_date}</td>
                    <td>{a.time_slot}</td>
                    <td><span className="badge badge-info">{a.patient_uhid}</span></td>
                    <td style={{ fontWeight: 600 }}>{a.patient_name}</td>
                    <td>{a.patient_phone}</td>
                    <td>{a.visit_reason || 'General Checkup'}</td>
                    <td><span className="badge badge-neutral">{a.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Register Walkin Modal */}
      {isWalkinOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Generate OPD Walk-in Token</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsWalkinOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleRegisterWalkin} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Registered Patient *</label>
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

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Standard Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={consultationFee}
                  onChange={e => setConsultationFee(parseFloat(e.target.value) || 0)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Presenting Symptoms</label>
                <textarea
                  rows={3}
                  placeholder="e.g., Fever, headache for 3 days, cough"
                  value={symptomsInput}
                  onChange={e => setSymptomsInput(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsWalkinOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Issue Token & Add to Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Consultation Record Modal */}
      {selectedVisit && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className="badge badge-info" style={{ marginBottom: '0.2rem' }}>Token #{selectedVisit.token_number}</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Consultation: {selectedVisit.name} ({selectedVisit.uhid})</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedVisit(null)}>✕</button>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                <strong>Presenting Symptoms:</strong> {selectedVisit.symptoms || 'None recorded at intake.'}
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Clinical Diagnosis / Findings *</label>
                <textarea
                  rows={3}
                  placeholder="Enter medical diagnosis (e.g. Acute Upper Respiratory Tract Infection)"
                  value={diagnosis}
                  onChange={e => setDiagnosis(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Treatment Plan & Prescription Advice</label>
                <textarea
                  rows={4}
                  placeholder="Medications, dosages, dietary instructions, tests advised..."
                  value={treatmentPlan}
                  onChange={e => setTreatmentPlan(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Queue Status</label>
                <select
                  value={queueStatus}
                  onChange={e => setQueueStatus(e.target.value)}
                >
                  <option value="IN_CONSULTATION">In Consultation (Hold)</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
            </div>

            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button className="btn btn-secondary" onClick={() => setSelectedVisit(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSaveConsultation}>
                Save Consultation & Sign Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
