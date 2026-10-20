import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useHospital } from '../context/HospitalContext';
import { Calendar, UserPlus, Clock, Stethoscope, CheckCircle2, ChevronRight, FileText, Printer, BedDouble } from 'lucide-react';

export const OpdPage: React.FC = () => {
  const { settings } = useHospital();
  const [queue, setQueue] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'queue' | 'appointments'>('queue');
  const [loading, setLoading] = useState<boolean>(true);

  // Walk-in Register Modal
  const [isWalkinOpen, setIsWalkinOpen] = useState<boolean>(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [consultationFee, setConsultationFee] = useState<number>(300);
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [symptomsInput, setSymptomsInput] = useState<string>('');

  // Print OPD Token Slip Modal
  const [isPrintSlipOpen, setIsPrintSlipOpen] = useState<boolean>(false);
  const [printSlipData, setPrintSlipData] = useState<any | null>(null);

  // Consultation Modal
  const [selectedVisit, setSelectedVisit] = useState<any | null>(null);
  const [diagnosis, setDiagnosis] = useState<string>('');
  const [treatmentPlan, setTreatmentPlan] = useState<string>('');
  const [queueStatus, setQueueStatus] = useState<string>('COMPLETED');

  // Admit OPD to IPD Modal
  const [isAdmitIpdOpen, setIsAdmitIpdOpen] = useState<boolean>(false);
  const [admitPatientData, setAdmitPatientData] = useState<any | null>(null);
  const [wards, setWards] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const [selectedBedId, setSelectedBedId] = useState<string>('');
  const [ipdAdmissionNotes, setIpdAdmissionNotes] = useState<string>('');
  const [ipdAdmitError, setIpdAdmitError] = useState<string>('');
  const [isAdmittingIpd, setIsAdmittingIpd] = useState<boolean>(false);

  // Print Inpatient Admission Slip Modal
  const [isPrintAdmissionOpen, setIsPrintAdmissionOpen] = useState<boolean>(false);
  const [printAdmissionData, setPrintAdmissionData] = useState<any | null>(null);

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

  const handleOpenAdmitIpd = async (item: any) => {
    setAdmitPatientData(item);
    setIpdAdmissionNotes(item.diagnosis || item.symptoms ? `Admitted from OPD: ${item.diagnosis || item.symptoms}` : '');
    setIpdAdmitError('');
    setIsAdmitIpdOpen(true);
    try {
      const res = await api.get('/ipd/wards');
      setWards(res.data);
      if (res.data.length > 0) {
        setSelectedWardId(res.data[0].id);
        const availBeds = res.data[0].beds.filter((b: any) => b.status === 'AVAILABLE');
        if (availBeds.length > 0) {
          setSelectedBedId(availBeds[0].id);
        } else {
          setSelectedBedId('');
        }
      }
    } catch (err) {
      console.error('Failed to load wards for IPD admission', err);
    }
  };

  const handleWardChange = (wardId: string) => {
    setSelectedWardId(wardId);
    const ward = wards.find(w => w.id === wardId);
    const availBeds = ward ? ward.beds.filter((b: any) => b.status === 'AVAILABLE') : [];
    if (availBeds.length > 0) {
      setSelectedBedId(availBeds[0].id);
    } else {
      setSelectedBedId('');
    }
  };

  const handleConfirmIpdAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admitPatientData || !selectedWardId || !selectedBedId) return;
    setIsAdmittingIpd(true);
    setIpdAdmitError('');
    try {
      const res = await api.post('/ipd/admit', {
        patient_id: admitPatientData.patient_id,
        ward_id: selectedWardId,
        bed_id: selectedBedId,
        admission_notes: ipdAdmissionNotes
      });

      // Mark OPD visit as COMPLETED
      try {
        await api.put(`/opd/visits/${admitPatientData.visit_id}/consultation`, {
          diagnosis: admitPatientData.diagnosis || 'Admitted to Inpatient Department',
          treatment_plan: `Transferred to IPD ${res.data.ward_name}, Bed ${res.data.bed_number}`,
          queue_status: 'COMPLETED'
        });
      } catch (e) {
        // non-blocking
      }

      setIsAdmitIpdOpen(false);
      fetchOPD();

      // Immediately open printable Inpatient Admission Slip
      const wardObj = wards.find(w => w.id === selectedWardId);
      setPrintAdmissionData({
        ...res.data,
        ward_name: wardObj?.name || res.data.ward_name || 'Inpatient Ward',
        patient_name: admitPatientData.name || res.data.patient_name,
        uhid: admitPatientData.uhid || res.data.uhid,
        gender: admitPatientData.gender || res.data.gender,
        age: admitPatientData.age || res.data.age,
        phone: admitPatientData.phone || res.data.phone,
        notes: ipdAdmissionNotes,
        admission_date: res.data.admission_date || new Date().toISOString()
      });
      setIsPrintAdmissionOpen(true);
    } catch (err: any) {
      setIpdAdmitError(err.response?.data?.detail || 'Failed to admit patient to inpatient bed.');
    } finally {
      setIsAdmittingIpd(false);
    }
  };

  useEffect(() => {
    fetchOPD();
  }, []);

  const handleRegisterWalkin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    try {
      const res = await api.post('/opd/register-visit', {
        patient_id: selectedPatientId,
        consultation_fee: consultationFee,
        symptoms: symptomsInput,
        payment_method: paymentMethod,
        payment_reference: paymentReference
      });
      setIsWalkinOpen(false);
      const pt = patients.find(p => p.id === selectedPatientId);
      setSelectedPatientId('');
      setSymptomsInput('');
      setPaymentReference('');
      fetchOPD();

      // Immediately open the printable OPD Bill & Token Slip
      setPrintSlipData({
        ...res.data,
        fee: consultationFee,
        phone: pt?.phone || res.data.phone || '',
        gender: pt?.gender || res.data.gender || '',
        age: pt?.age_years || res.data.age || '',
        symptoms: symptomsInput,
        payment_method: paymentMethod,
        payment_reference: paymentReference,
        invoice_number: res.data.invoice_number || `INV-${new Date().getFullYear()}-00001`,
        receipt_number: res.data.receipt_number || `RCP-${new Date().getFullYear()}-00001`
      });
      setIsPrintSlipOpen(true);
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
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="Print OPD Bill & Token Slip"
                          onClick={() => {
                            setPrintSlipData({
                              token_number: q.token_number,
                              uhid: q.uhid,
                              patient_name: q.name,
                              gender: q.gender,
                              age: q.age,
                              phone: q.phone || '',
                              symptoms: q.symptoms,
                              consultation_fee: q.consultation_fee,
                              start_time: q.start_time,
                              invoice_number: q.invoice_number,
                              receipt_number: q.receipt_number,
                              payment_method: q.payment_method
                            });
                            setIsPrintSlipOpen(true);
                          }}
                        >
                          <Printer size={14} /> Print Bill
                        </button>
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
                        <button
                          className="btn btn-secondary btn-sm"
                          title="Admit Patient to Inpatient (IPD) Bed"
                          onClick={() => handleOpenAdmitIpd(q)}
                          style={{ color: '#0d9488', borderColor: '#0d9488' }}
                        >
                          <BedDouble size={14} /> Admit to IPD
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Consultation Fee (₹)</label>
                  <input
                    type="number"
                    value={consultationFee}
                    onChange={e => setConsultationFee(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Payment Mode *</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                  >
                    <option value="UPI">UPI / QR Code / GPay / PhonePe</option>
                    <option value="CASH">Cash (Cashier Desk)</option>
                    <option value="CARD">Debit / Credit Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Payment Reference / Transaction ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. UPI-9876543210 or Card Auth Code"
                  value={paymentReference}
                  onChange={e => setPaymentReference(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Presenting Symptoms</label>
                <textarea
                  rows={2}
                  placeholder="e.g., Fever, headache for 3 days, cough"
                  value={symptomsInput}
                  onChange={e => setSymptomsInput(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsWalkinOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Printer size={16} /> Pay, Issue Token & Print Bill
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

            <div style={{ padding: '1rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setPrintSlipData({
                      token_number: selectedVisit.token_number,
                      uhid: selectedVisit.uhid,
                      patient_name: selectedVisit.name,
                      gender: selectedVisit.gender,
                      age: selectedVisit.age,
                      phone: selectedVisit.phone || '',
                      symptoms: selectedVisit.symptoms,
                      consultation_fee: selectedVisit.consultation_fee,
                      start_time: selectedVisit.start_time,
                      invoice_number: selectedVisit.invoice_number,
                      receipt_number: selectedVisit.receipt_number,
                      payment_method: selectedVisit.payment_method
                    });
                    setIsPrintSlipOpen(true);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <Printer size={15} /> Print OPD Bill
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const v = selectedVisit;
                    setSelectedVisit(null);
                    handleOpenAdmitIpd(v);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0d9488', borderColor: '#0d9488' }}
                >
                  <BedDouble size={15} /> Admit to IPD Bed
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button className="btn btn-secondary" onClick={() => setSelectedVisit(null)}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSaveConsultation}>
                  Save Consultation & Sign Off
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official OPD Bill & Token Receipt Modal */}
      {isPrintSlipOpen && printSlipData && (
        <div className="modal-overlay print-modal">
          <div className="modal-content" style={{ maxWidth: '540px' }}>
            <div className="no-print" style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Printer size={20} color="#0d9488" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Official OPD Bill & Token Receipt</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsPrintSlipOpen(false)}>✕</button>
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
                <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', marginBottom: '0.85rem' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                    {settings?.hospital_name || 'JVR HOSPITAL'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.15rem' }}>
                    Healthcare with Compassion & Clinical Excellence
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Ph: +91 80 2345 6789 • Emergency Helpline: +91 80 2345 9999
                  </div>
                  <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '0.1rem' }}>
                    GSTIN / Hospital Reg ID: 29ABCDE1234F1Z5
                  </div>
                  <div style={{
                    display: 'inline-block',
                    marginTop: '0.5rem',
                    padding: '0.25rem 0.85rem',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    borderRadius: '4px',
                    letterSpacing: '0.06em'
                  }}>
                    OPD TAX INVOICE & CASH RECEIPT
                  </div>
                </div>

                {/* Metadata & Token Grid */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#f0fdfa',
                  border: '1px solid #ccfbf1',
                  borderRadius: '6px',
                  padding: '0.75rem 1rem',
                  marginBottom: '0.85rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.725rem', color: '#0f766e', textTransform: 'uppercase', fontWeight: 700 }}>Queue Token #</div>
                    <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#0d9488', lineHeight: 1.1 }}>
                      #{String(printSlipData.token_number).padStart(2, '0')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                    <div><span style={{ color: '#64748b' }}>Bill No:</span> <strong>{printSlipData.invoice_number || 'INV-2026-OPD'}</strong></div>
                    <div><span style={{ color: '#64748b' }}>Receipt:</span> <strong>{printSlipData.receipt_number || 'RCP-2026-OPD'}</strong></div>
                    <div style={{ color: '#64748b', marginTop: '0.15rem' }}>
                      {new Date(printSlipData.start_time || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} • {new Date(printSlipData.start_time || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>

                {/* Patient Information Table */}
                <table style={{ width: '100%', fontSize: '0.825rem', marginBottom: '0.85rem', borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.35rem 0', color: '#64748b', width: '35%' }}>Patient UHID:</td>
                      <td style={{ padding: '0.35rem 0', fontWeight: 700, color: '#0f172a' }}>{printSlipData.uhid}</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.35rem 0', color: '#64748b' }}>Patient Name:</td>
                      <td style={{ padding: '0.35rem 0', fontWeight: 700, color: '#0f172a' }}>{printSlipData.patient_name || printSlipData.name}</td>
                    </tr>
                    {(printSlipData.gender || printSlipData.age) && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.35rem 0', color: '#64748b' }}>Gender / Age:</td>
                        <td style={{ padding: '0.35rem 0', color: '#0f172a' }}>
                          {printSlipData.gender || '-'} / {printSlipData.age ? `${printSlipData.age} Yrs` : '-'}
                        </td>
                      </tr>
                    )}
                    {printSlipData.phone && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.35rem 0', color: '#64748b' }}>Contact Phone:</td>
                        <td style={{ padding: '0.35rem 0', color: '#0f172a' }}>{printSlipData.phone}</td>
                      </tr>
                    )}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.35rem 0', color: '#64748b' }}>Department:</td>
                      <td style={{ padding: '0.35rem 0', fontWeight: 600, color: '#0f172a' }}>General OPD Consultation</td>
                    </tr>
                    {printSlipData.symptoms && (
                      <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.35rem 0', color: '#64748b' }}>Reported Symptoms:</td>
                        <td style={{ padding: '0.35rem 0', color: '#334155' }}>{printSlipData.symptoms}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Itemized Bill Particulars */}
                <div style={{ borderTop: '1px solid #0f172a', borderBottom: '1px solid #0f172a', padding: '0.5rem 0', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                    <span>Service Description</span>
                    <span>Amount</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#0f172a', fontWeight: 600 }}>
                    <span>1. General OPD Consultation & Intake</span>
                    <span>₹{Number(printSlipData.consultation_fee ?? printSlipData.fee ?? 300).toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem', paddingTop: '0.35rem', borderTop: '1px dashed #e2e8f0' }}>
                    <span>Payment Mode: <strong>{printSlipData.payment_method || 'UPI'}</strong> {printSlipData.payment_reference ? `(${printSlipData.payment_reference})` : ''}</span>
                    <span style={{ color: '#166534', fontWeight: 700 }}>PAID IN FULL</span>
                  </div>
                </div>

                {/* Total Box */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '0.6rem 0.85rem',
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  marginBottom: '0.85rem'
                }}>
                  <span>TOTAL AMOUNT PAID</span>
                  <span style={{ fontSize: '1.15rem', color: '#0d9488' }}>
                    ₹{Number(printSlipData.consultation_fee ?? printSlipData.fee ?? 300).toFixed(2)}
                  </span>
                </div>

                {/* Patient Instructions */}
                <div style={{
                  backgroundColor: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '6px',
                  padding: '0.6rem 0.85rem',
                  fontSize: '0.725rem',
                  color: '#475569',
                  marginBottom: '0.85rem',
                  lineHeight: '1.4'
                }}>
                  <strong>Patient Instructions:</strong><br />
                  • Please proceed to the OPD consultation waiting lounge.<br />
                  • Token <strong>#{printSlipData.token_number}</strong> will be announced on the digital queue display.<br />
                  • Present this bill & slip to the consulting physician upon entry.
                </div>

                {/* Authorized Signatory */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '1.5rem', paddingTop: '0.75rem', borderTop: '1px solid #cbd5e1' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    Cashier / Reception Desk<br />
                    System Computer Generated Bill
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.75rem', color: '#0f172a', fontWeight: 600 }}>
                    <div style={{ borderBottom: '1px solid #0f172a', width: '140px', marginBottom: '0.25rem' }}></div>
                    Authorized Signature
                  </div>
                </div>
              </div>

              {/* Action Buttons (Hidden when printing) */}
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsPrintSlipOpen(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => window.print()}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <Printer size={18} /> Print Official Bill Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admit OPD Patient to IPD Modal */}
      {isAdmitIpdOpen && admitPatientData && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BedDouble size={20} color="#0d9488" />
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Admit OPD Patient to Inpatient Bed</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsAdmitIpdOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleConfirmIpdAdmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {ipdAdmitError && (
                <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '0.75rem', borderRadius: '6px', color: '#b91c1c', fontSize: '0.85rem' }}>
                  {ipdAdmitError}
                </div>
              )}

              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                <div>Patient: <strong>{admitPatientData.name}</strong> ({admitPatientData.uhid})</div>
                <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                  Token #{admitPatientData.token_number} • {admitPatientData.gender}, {admitPatientData.age} yrs
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Inpatient Ward *</label>
                <select
                  required
                  value={selectedWardId}
                  onChange={e => handleWardChange(e.target.value)}
                >
                  <option value="">-- Choose Ward --</option>
                  {wards.map(w => {
                    const availCount = w.beds.filter((b: any) => b.status === 'AVAILABLE').length;
                    return (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.ward_type}) - ₹{w.base_rate_per_day}/day ({availCount} beds available)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Select Available Bed *</label>
                <select
                  required
                  value={selectedBedId}
                  onChange={e => setSelectedBedId(e.target.value)}
                >
                  <option value="">-- Choose Available Bed --</option>
                  {wards.find(w => w.id === selectedWardId)?.beds
                    .filter((b: any) => b.status === 'AVAILABLE')
                    .map((b: any) => (
                      <option key={b.id} value={b.id}>
                        Bed {b.bed_number}
                      </option>
                    ))
                  }
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Admission Clinical Notes</label>
                <textarea
                  rows={3}
                  placeholder="Admission diagnosis, care instructions, attending physician advice..."
                  value={ipdAdmissionNotes}
                  onChange={e => setIpdAdmissionNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAdmitIpdOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isAdmittingIpd} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Printer size={16} /> {isAdmittingIpd ? 'Admitting...' : 'Confirm Admission & Print Slip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Inpatient Admission Slip Modal */}
      {isPrintAdmissionOpen && printAdmissionData && (
        <div className="modal-overlay print-modal">
          <div className="modal-content" style={{ maxWidth: '540px' }}>
            <div className="no-print" style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Printer size={20} color="#0d9488" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Inpatient Admission Slip</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsPrintAdmissionOpen(false)}>✕</button>
            </div>

            {/* Printable Slip Paper */}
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
                    Healthcare with Compassion & Clinical Excellence
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Emergency Helpline: +91 80 2345 9999 • Ph: +91 80 2345 6789 • Main Road Campus
                  </div>
                </div>

                {/* Slip Title & Details */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0d9488', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      INPATIENT ADMISSION SLIP & BED ALLOCATION
                    </span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                      Adm #{printAdmissionData.admission_number || 'IPD-ACTIVE'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#64748b' }}>
                    <div>Date: <strong>{new Date(printAdmissionData.admission_date || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></div>
                    <div>Time: <strong>{new Date(printAdmissionData.admission_date || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></div>
                  </div>
                </div>

                {/* Patient Information Table */}
                <table style={{ width: '100%', fontSize: '0.85rem', marginBottom: '1rem', borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b', width: '35%' }}>Patient UHID:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0f172a' }}>{printAdmissionData.uhid}</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Patient Name:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0f172a' }}>{printAdmissionData.patient_name}</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Allocated Ward:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0d9488' }}>{printAdmissionData.ward_name}</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.4rem 0', color: '#64748b' }}>Allocated Bed:</td>
                      <td style={{ padding: '0.4rem 0', fontWeight: 700, color: '#0d9488' }}>Bed {printAdmissionData.bed_number}</td>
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
