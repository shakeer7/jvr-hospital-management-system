import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { FlaskConical, Plus, CheckCircle2, Clock, FileText, Printer, ShieldCheck } from 'lucide-react';

export const LabPage: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Test Order Modal
  const [isOrderOpen, setIsOrderOpen] = useState<boolean>(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedTestId, setSelectedTestId] = useState<string>('');

  // Result Entry Modal
  const [selectedReq, setSelectedReq] = useState<any | null>(null);
  const [resultParam1, setResultParam1] = useState<string>('14.2');
  const [resultParam2, setResultParam2] = useState<string>('Normal');
  const [remarks, setRemarks] = useState<string>('All measured parameters within standard reference ranges.');

  const fetchLab = async () => {
    setLoading(true);
    try {
      const [reqRes, testsRes, ptsRes] = await Promise.all([
        api.get('/lab/requests'),
        api.get('/lab/tests'),
        api.get('/patients', { params: { limit: 100 } })
      ]);
      setRequests(reqRes.data);
      setTests(testsRes.data);
      setPatients(ptsRes.data);
    } catch (err) {
      console.error('Failed to load lab data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLab();
  }, []);

  const handleOrderTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !selectedTestId) return;

    try {
      // Find or create a dummy encounter
      await api.post('/lab/requests', {
        encounter_id: 'default-lab-encounter',
        patient_id: selectedPatientId,
        test_id: selectedTestId
      });
      setIsOrderOpen(false);
      fetchLab();
    } catch (err) {
      alert('Failed to order lab test.');
    }
  };

  const handleCollectSample = async (id: string) => {
    try {
      await api.post(`/lab/requests/${id}/collect-sample`);
      fetchLab();
    } catch (err) {
      alert('Failed to log sample collection.');
    }
  };

  const handleSaveResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;

    try {
      await api.post(`/lab/requests/${selectedReq.id}/results`, {
        result_values: {
          primary_value: resultParam1,
          secondary_status: resultParam2
        },
        clinical_remarks: remarks
      });
      setSelectedReq(null);
      fetchLab();
    } catch (err) {
      alert('Failed to save laboratory results.');
    }
  };

  const handleVerify = async (id: string) => {
    try {
      await api.post(`/lab/requests/${id}/verify`, { verified: true });
      fetchLab();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Verification failed.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FlaskConical size={24} color="#0284c7" /> Diagnostic Laboratory & Pathology
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Test catalogue, phlebotomy sample tracking, result entry, and pathologist sign-off
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsOrderOpen(true)}>
          <Plus size={16} /> Order Diagnostic Test
        </button>
      </div>

      {/* Requests Table */}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Request #</th>
              <th>UHID</th>
              <th>Patient Name</th>
              <th>Test Ordered</th>
              <th>Sample Type</th>
              <th>Status</th>
              <th>Ordered At</th>
              <th>Workflow Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  Loading diagnostic requests...
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                  No active laboratory test requests recorded. Click "Order Diagnostic Test" to begin.
                </td>
              </tr>
            ) : (
              requests.map(r => (
                <tr key={r.id}>
                  <td><span className="badge badge-info">{r.request_number}</span></td>
                  <td>{r.uhid}</td>
                  <td style={{ fontWeight: 600 }}>{r.patient_name}</td>
                  <td><strong>{r.test_name}</strong> ({r.test_code})</td>
                  <td><span className="badge badge-neutral">{r.sample_type}</span></td>
                  <td>
                    <span className={`badge ${
                      r.status === 'VERIFIED' ? 'badge-success' :
                      r.status === 'RESULTED' ? 'badge-info' :
                      r.status === 'SAMPLE_COLLECTED' ? 'badge-warning' : 'badge-neutral'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td>{new Date(r.created_at).toLocaleDateString('en-IN')}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      {r.status === 'ORDERED' && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleCollectSample(r.id)}
                        >
                          Collect Sample
                        </button>
                      )}
                      {(r.status === 'SAMPLE_COLLECTED' || r.status === 'RESULTED') && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setSelectedReq(r);
                            setResultParam1(r.result?.values?.primary_value || '14.0');
                            setRemarks(r.result?.remarks || 'Parameters within normal physiological range.');
                          }}
                        >
                          Enter Results
                        </button>
                      )}
                      {r.status === 'RESULTED' && (
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#059669', borderColor: '#10b981' }}
                          onClick={() => handleVerify(r.id)}
                        >
                          <ShieldCheck size={14} /> Verify
                        </button>
                      )}
                      {r.status === 'VERIFIED' && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => window.print()}
                        >
                          <Printer size={14} /> Print
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Test Modal */}
      {isOrderOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Order Diagnostic Test</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsOrderOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleOrderTest} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={e => setSelectedPatientId(e.target.value)}
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.uhid} - {p.first_name} {p.last_name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Diagnostic Test *</label>
                <select
                  required
                  value={selectedTestId}
                  onChange={e => setSelectedTestId(e.target.value)}
                >
                  <option value="">-- Choose Test --</option>
                  {tests.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.test_name} ({t.test_code}) - Sample: {t.sample_type} • ₹{t.standard_rate}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOrderOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit Lab Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enter Result Modal */}
      {selectedReq && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className="badge badge-info">{selectedReq.request_number}</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Result Entry: {selectedReq.test_name}</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedReq(null)}>✕</button>
            </div>

            <form onSubmit={handleSaveResults} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                Patient: <strong>{selectedReq.patient_name}</strong> ({selectedReq.uhid})
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Measured Primary Value *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 13.8 g/dL or 98 mg/dL"
                  value={resultParam1}
                  onChange={e => setResultParam1(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Pathologist / Technologist Clinical Remarks</label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedReq(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Results
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
