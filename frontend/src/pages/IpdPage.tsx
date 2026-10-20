import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useHospital } from '../context/HospitalContext';
import { BedDouble, UserPlus, ArrowRightLeft, LogOut, CheckCircle2, AlertCircle, Printer } from 'lucide-react';

export const IpdPage: React.FC = () => {
  const { settings } = useHospital();
  const [wards, setWards] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'grid' | 'admissions'>('grid');

  // Admit Modal
  const [isAdmitOpen, setIsAdmitOpen] = useState<boolean>(false);
  const [targetBed, setTargetBed] = useState<any | null>(null);
  const [targetWardId, setTargetWardId] = useState<string>('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [admissionNotes, setAdmissionNotes] = useState<string>('');
  const [admitError, setAdmitError] = useState<string>('');

  // Print Admission Slip Modal
  const [isPrintAdmissionOpen, setIsPrintAdmissionOpen] = useState<boolean>(false);
  const [printAdmissionData, setPrintAdmissionData] = useState<any | null>(null);

  // Transfer Modal
  const [isTransferOpen, setIsTransferOpen] = useState<boolean>(false);
  const [transferAdmission, setTransferAdmission] = useState<any | null>(null);
  const [transferTargetBedId, setTransferTargetBedId] = useState<string>('');
  const [transferTargetWardId, setTransferTargetWardId] = useState<string>('');
  const [transferReason, setTransferReason] = useState<string>('');

  // Discharge Modal
  const [isDischargeOpen, setIsDischargeOpen] = useState<boolean>(false);
  const [dischargeAdmission, setDischargeAdmission] = useState<any | null>(null);
  const [dischargeSummary, setDischargeSummary] = useState<string>('');

  const fetchIPD = async () => {
    setLoading(true);
    try {
      const [wardsRes, admRes, ptsRes] = await Promise.all([
        api.get('/ipd/wards'),
        api.get('/ipd/admissions', { params: { status_filter: 'ADMITTED' } }),
        api.get('/patients', { params: { limit: 100 } })
      ]);
      setWards(wardsRes.data);
      setAdmissions(admRes.data);
      setPatients(ptsRes.data);
    } catch (err) {
      console.error('Failed to load IPD data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIPD();
  }, []);

  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdmitError('');
    if (!selectedPatientId || !targetBed) return;

    try {
      const res = await api.post('/ipd/admit', {
        patient_id: selectedPatientId,
        ward_id: targetWardId,
        bed_id: targetBed.id,
        admission_notes: admissionNotes
      });
      setIsAdmitOpen(false);
      const wardObj = wards.find(w => w.id === targetWardId);
      const pt = patients.find(p => p.id === selectedPatientId);

      setTargetBed(null);
      setSelectedPatientId('');
      setAdmissionNotes('');
      fetchIPD();

      // Immediately open printable Inpatient Admission Slip
      setPrintAdmissionData({
        ...res.data,
        ward_name: wardObj?.name || res.data.ward_name || 'Inpatient Ward',
        patient_name: pt ? `${pt.first_name} ${pt.last_name}` : res.data.patient_name,
        uhid: pt?.uhid || res.data.uhid,
        gender: pt?.gender || res.data.gender,
        age: pt?.age_years || res.data.age,
        phone: pt?.phone || res.data.phone,
        notes: admissionNotes,
        admission_date: res.data.admission_date || new Date().toISOString()
      });
      setIsPrintAdmissionOpen(true);
    } catch (err: any) {
      setAdmitError(err.response?.data?.detail || 'Failed to admit patient to bed.');
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferAdmission || !transferTargetBedId) return;

    try {
      await api.post(`/ipd/admissions/${transferAdmission.id}/transfer`, {
        target_ward_id: transferTargetWardId,
        target_bed_id: transferTargetBedId,
        reason: transferReason
      });
      setIsTransferOpen(false);
      setTransferAdmission(null);
      fetchIPD();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Bed transfer failed.');
    }
  };

  const handleDischargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischargeAdmission) return;

    try {
      await api.post(`/ipd/admissions/${dischargeAdmission.id}/discharge`, {
        discharge_summary: dischargeSummary,
        discharge_condition: 'Recovered / Stable'
      });
      setIsDischargeOpen(false);
      setDischargeAdmission(null);
      setDischargeSummary('');
      fetchIPD();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Discharge failed.');
    }
  };

  // Get all currently available beds across wards
  const availableBeds = wards.flatMap(w =>
    w.beds.filter((b: any) => b.status === 'AVAILABLE').map((b: any) => ({ ...b, wardName: w.name, wardId: w.id }))
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Inpatient Department (IPD) & Bed Grid</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Visual ward bed layout, admissions, bed transfers, and discharges
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span className="badge badge-success">● Available</span>
          <span className="badge badge-danger">● Occupied</span>
          <span className="badge badge-warning">● Maintenance</span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('grid')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'grid' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'grid' ? 600 : 500,
            color: activeTab === 'grid' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Visual Ward Bed Layout (25 Beds)
        </button>
        <button
          onClick={() => setActiveTab('admissions')}
          style={{
            padding: '0.65rem 1.25rem',
            border: 'none',
            borderBottom: activeTab === 'admissions' ? '3px solid #0d9488' : '3px solid transparent',
            backgroundColor: 'transparent',
            fontWeight: activeTab === 'admissions' ? 600 : 500,
            color: activeTab === 'admissions' ? '#0d9488' : '#64748b',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Current Admissions List ({admissions.length})
        </button>
      </div>

      {/* Visual Bed Grid Tab */}
      {activeTab === 'grid' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {wards.map(ward => (
            <div key={ward.id} className="card" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{ward.name}</h3>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Type: {ward.ward_type} • ₹{ward.base_rate_per_day} / day
                  </span>
                </div>
                <span className="badge badge-neutral">
                  {ward.beds.filter((b: any) => b.status === 'AVAILABLE').length} of {ward.beds.length} Available
                </span>
              </div>

              {/* Grid of Beds */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '1rem' }}>
                {ward.beds.map((bed: any) => {
                  const isAvailable = bed.status === 'AVAILABLE';
                  const isOccupied = bed.status === 'OCCUPIED';

                  return (
                    <div
                      key={bed.id}
                      className={`bed-card ${bed.status.toLowerCase()}`}
                      style={{
                        padding: '1rem',
                        borderRadius: '8px',
                        border: isAvailable ? '2px solid #10b981' : isOccupied ? '2px solid #ef4444' : '2px solid #f59e0b',
                        backgroundColor: isAvailable ? '#f0fdf4' : isOccupied ? '#fef2f2' : '#fffbeb'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>
                          {bed.bed_number}
                        </span>
                        <span className={`badge ${isAvailable ? 'badge-success' : isOccupied ? 'badge-danger' : 'badge-warning'}`}>
                          {bed.status}
                        </span>
                      </div>

                      {/* If Occupied, Show Patient */}
                      {isOccupied && bed.occupant ? (
                        <div style={{ fontSize: '0.825rem', marginBottom: '0.75rem' }}>
                          <div style={{ fontWeight: 600, color: '#991b1b' }}>{bed.occupant.name}</div>
                          <div style={{ color: '#7f1d1d' }}>{bed.occupant.uhid}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                            Adm: {bed.occupant.admission_number}
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.65rem' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ flex: 1, fontSize: '0.75rem', padding: '0.25rem 0.4rem' }}
                              onClick={() => {
                                setTransferAdmission({ id: bed.occupant.admission_id, patientName: bed.occupant.name, currentBed: bed.bed_number });
                                setIsTransferOpen(true);
                              }}
                            >
                              Transfer
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ flex: 1, fontSize: '0.75rem', padding: '0.25rem 0.4rem', color: '#dc2626' }}
                              onClick={() => {
                                setDischargeAdmission({ id: bed.occupant.admission_id, patientName: bed.occupant.name, bedNumber: bed.bed_number });
                                setIsDischargeOpen(true);
                              }}
                            >
                              Discharge
                            </button>
                          </div>
                        </div>
                      ) : isAvailable ? (
                        <div>
                          <div style={{ fontSize: '0.8rem', color: '#166534', marginBottom: '0.75rem' }}>
                            Ready for patient admission
                          </div>
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ width: '100%', fontSize: '0.8rem' }}
                            onClick={() => {
                              setTargetBed(bed);
                              setTargetWardId(ward.id);
                              setIsAdmitOpen(true);
                              setAdmitError('');
                            }}
                          >
                            <UserPlus size={13} /> Admit Patient
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.8rem', color: '#92400e' }}>
                          Under Sanitation / Maintenance
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admissions List Tab */}
      {activeTab === 'admissions' && (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Admission #</th>
                <th>UHID</th>
                <th>Patient Name</th>
                <th>Ward</th>
                <th>Bed #</th>
                <th>Admitted Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {admissions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No active inpatient admissions currently.
                  </td>
                </tr>
              ) : (
                admissions.map(adm => (
                  <tr key={adm.id}>
                    <td><span className="badge badge-info">{adm.admission_number}</span></td>
                    <td>{adm.uhid}</td>
                    <td style={{ fontWeight: 600 }}>{adm.patient_name}</td>
                    <td>{adm.ward_name}</td>
                    <td><strong>{adm.bed_number}</strong></td>
                    <td>{new Date(adm.admission_date).toLocaleString('en-IN')}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="Print Inpatient Admission Slip"
                          onClick={() => {
                            setPrintAdmissionData({
                              admission_number: adm.admission_number,
                              uhid: adm.uhid,
                              patient_name: adm.patient_name,
                              ward_name: adm.ward_name,
                              bed_number: adm.bed_number,
                              admission_date: adm.admission_date,
                              notes: adm.admission_notes || ''
                            });
                            setIsPrintAdmissionOpen(true);
                          }}
                        >
                          <Printer size={13} /> Print Slip
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#dc2626' }}
                          onClick={() => {
                            setDischargeAdmission({ id: adm.id, patientName: adm.patient_name, bedNumber: adm.bed_number });
                            setIsDischargeOpen(true);
                          }}
                        >
                          <LogOut size={13} /> Discharge
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Admit Modal */}
      {isAdmitOpen && targetBed && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className="badge badge-success">Bed: {targetBed.bed_number}</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Admit Patient to Inpatient Bed</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsAdmitOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleAdmitSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {admitError && (
                <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                  {admitError}
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={e => setSelectedPatientId(e.target.value)}
                >
                  <option value="">-- Choose Registered Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.uhid} - {p.first_name} {p.last_name} ({p.gender}, {p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Admission Clinical Notes</label>
                <textarea
                  rows={3}
                  placeholder="Admission diagnosis, attending physician advice, care instructions..."
                  value={admissionNotes}
                  onChange={e => setAdmissionNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAdmitOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Admission & Lock Bed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bed Transfer Modal */}
      {isTransferOpen && transferAdmission && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Transfer Patient Bed</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsTransferOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleTransferSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                Patient: <strong>{transferAdmission.patientName}</strong> (Current: Bed {transferAdmission.currentBed})
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Available Target Bed *</label>
                <select
                  required
                  value={transferTargetBedId}
                  onChange={e => {
                    const sel = availableBeds.find(b => b.id === e.target.value);
                    setTransferTargetBedId(e.target.value);
                    if (sel) setTransferTargetWardId(sel.wardId);
                  }}
                >
                  <option value="">-- Choose Available Bed --</option>
                  {availableBeds.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.wardName} - Bed {b.bed_number}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Reason for Transfer</label>
                <input
                  type="text"
                  placeholder="e.g. Upgraded to Private Deluxe / Step-down from ICU"
                  value={transferReason}
                  onChange={e => setTransferReason(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsTransferOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Transfer Bed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discharge Modal */}
      {isDischargeOpen && dischargeAdmission && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Discharge Summary & Release Bed</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsDischargeOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleDischargeSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                Discharging: <strong>{dischargeAdmission.patientName}</strong> from <strong>Bed {dischargeAdmission.bedNumber}</strong>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Discharge Summary & Advice *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Clinical recovery notes, discharge medications, follow-up advice..."
                  value={dischargeSummary}
                  onChange={e => setDischargeSummary(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsDischargeOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ backgroundColor: '#dc2626' }}>
                  Sign Off & Release Bed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Inpatient Admission Slip Modal */}
      {isPrintAdmissionOpen && printAdmissionData && (
        <div className="modal-overlay print-modal">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div className="no-print" style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Printer size={20} color="#0d9488" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Inpatient Admission Slip</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsPrintAdmissionOpen(false)}>✕</button>
            </div>

            {/* Slip Paper Container */}
            <div style={{ padding: '1.25rem' }}>
              <div className="printable-slip" style={{
                border: '2px dashed #0d9488',
                borderRadius: '8px',
                padding: '1.25rem',
                backgroundColor: '#ffffff',
                fontFamily: 'system-ui, -apple-system, sans-serif'
              }}>
                {/* Hospital Header */}
                <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                    {settings?.hospital_name || 'JVR HOSPITAL'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.15rem' }}>
                    Inpatient Department (IPD) Admission Record
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Emergency Helpline: +91 80 2345 9999 • Ph: +91 80 2345 6789
                  </div>
                  <div style={{
                    display: 'inline-block',
                    marginTop: '0.5rem',
                    padding: '0.2rem 0.75rem',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    borderRadius: '4px',
                    letterSpacing: '0.05em'
                  }}>
                    INPATIENT ADMISSION SLIP
                  </div>
                </div>

                {/* Admission & Bed Box */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#f0fdfa',
                  border: '1px solid #ccfbf1',
                  borderRadius: '6px',
                  padding: '0.75rem 1rem',
                  marginBottom: '1rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#0f766e', textTransform: 'uppercase', fontWeight: 700 }}>Assigned Bed</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0d9488', lineHeight: 1.1 }}>
                      {printAdmissionData.bed_number}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                      {printAdmissionData.ward_name}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Admission #</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                      {printAdmissionData.admission_number}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                      {new Date(printAdmissionData.admission_date || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </div>
                  </div>
                </div>

                {/* Patient Information Table */}
                <table style={{ width: '100%', fontSize: '0.85rem', marginBottom: '1rem', borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b', width: '38%' }}>Patient UHID:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0f172a' }}>{printAdmissionData.uhid}</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Patient Name:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0f172a' }}>{printAdmissionData.patient_name}</td>
                    </tr>
                    {(printAdmissionData.gender || printAdmissionData.age) && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Gender / Age:</td>
                        <td style={{ padding: '0.4rem 0', color: '#0f172a' }}>
                          {printAdmissionData.gender || '-'} / {printAdmissionData.age ? `${printAdmissionData.age} Yrs` : '-'}
                        </td>
                      </tr>
                    )}
                    {printAdmissionData.phone && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Contact Phone:</td>
                        <td style={{ padding: '0.4rem 0', color: '#0f172a' }}>{printAdmissionData.phone}</td>
                      </tr>
                    )}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Admission Status:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#166534' }}>ADMITTED (ACTIVE)</td>
                    </tr>
                    {printAdmissionData.notes && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Admission Notes:</td>
                        <td style={{ padding: '0.4rem 0', color: '#334155' }}>{printAdmissionData.notes}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Ward & Nursing Notice */}
                <div style={{
                  backgroundColor: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '6px',
                  padding: '0.65rem 0.85rem',
                  fontSize: '0.75rem',
                  color: '#475569',
                  marginBottom: '1rem',
                  lineHeight: '1.4'
                }}>
                  <strong>Inpatient Instructions:</strong><br />
                  • Please accompany the patient to <strong>{printAdmissionData.ward_name}</strong>, Bed <strong>{printAdmissionData.bed_number}</strong>.<br />
                  • The duty nursing officer will conduct initial vital signs recording upon arrival.<br />
                  • Keep this admission slip in the patient bedside medical chart file.
                </div>

                {/* Footer */}
                <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#94a3b8', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem' }}>
                  Printed on-premise • JVR Hospital Information System • Bed Allocation Record
                </div>
              </div>

              {/* Action Buttons (Hidden when printing) */}
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsPrintAdmissionOpen(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => window.print()}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <Printer size={18} /> Print Admission Slip Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
