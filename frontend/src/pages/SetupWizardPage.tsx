import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useHospital } from '../context/HospitalContext';
import { Building2, Layers, CheckCircle2, ShieldCheck, BedDouble, Stethoscope, ArrowRight, ArrowLeft } from 'lucide-react';

export const SetupWizardPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshSettings } = useHospital();
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Step 1: Hospital Profile
  const [profile, setProfile] = useState({
    hospital_name: 'JVR Hospital',
    tagline: 'Healthcare with Compassion and Excellence',
    address_line1: '123 Hospital Road, Central District',
    address_line2: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    phone_primary: '+91 80 2345 6789',
    phone_emergency: '+91 80 2345 9999',
    email: 'info@jvrhospital.local',
    currency_code: 'INR',
    currency_symbol: '₹',
    timezone: 'Asia/Kolkata',
    date_format: 'DD/MM/YYYY',
    tax_id: '29ABCDE1234F1Z5'
  });

  // Step 2: Departments
  const [departments, setDepartments] = useState([
    { name: 'General Medicine', code: 'GEN_MED', description: 'Primary outpatient and inpatient care' },
    { name: 'Emergency & Trauma', code: 'EMERGENCY', description: '24x7 acute emergency triage and resuscitation' },
    { name: 'General Surgery', code: 'SURGERY', description: 'Surgical consultations and post-op care' },
    { name: 'Pediatrics', code: 'PEDIATRICS', description: 'Infant and child healthcare' },
    { name: 'Obstetrics & Gynecology', code: 'OBGYN', description: 'Maternity and women healthcare' },
    { name: 'Orthopedics', code: 'ORTHO', description: 'Bone and joint care' },
    { name: 'Pharmacy Services', code: 'PHARMACY', description: 'Dispensing and clinical medicine inventory' },
    { name: 'Diagnostic Laboratory', code: 'LAB', description: 'Hematology, biochemistry, and pathology' }
  ]);

  // Step 3: Modules
  const [modules, setModules] = useState<Record<string, boolean>>({
    dashboard: true,
    patients: true,
    opd: true,
    ipd: true,
    emergency: true,
    pharmacy: true,
    laboratory: true,
    billing: true,
    reports: true,
    admin: true
  });

  // Step 5: Wards & Beds Configuration (25 beds total)
  const [wards, setWards] = useState([
    { name: 'General Ward - Male', ward_type: 'General', base_rate_per_day: 500, bed_count: 8 },
    { name: 'General Ward - Female', ward_type: 'General', base_rate_per_day: 500, bed_count: 8 },
    { name: 'Semi-Private Ward', ward_type: 'Semi-Private', base_rate_per_day: 1200, bed_count: 4 },
    { name: 'Private Deluxe Room', ward_type: 'Private', base_rate_per_day: 2500, bed_count: 2 },
    { name: 'Intensive Care Unit (ICU)', ward_type: 'ICU', base_rate_per_day: 4000, bed_count: 3 }
  ]);

  // Step 5: Service charges
  const [services] = useState([
    { service_code: 'OPD_CONSULT', service_name: 'General OPD Consultation', category: 'CONSULTATION', default_rate: 300 },
    { service_code: 'OPD_SPECIALIST', service_name: 'Specialist Doctor Consultation', category: 'CONSULTATION', default_rate: 500 },
    { service_code: 'EMERGENCY_TRIAGE', service_name: 'Emergency Room Triage Care', category: 'PROCEDURE', default_rate: 600 },
    { service_code: 'NURSING_CARE', service_name: 'Daily Nursing Care & Monitoring', category: 'NURSING', default_rate: 250 },
    { service_code: 'PATIENT_REG_CARD', service_name: 'Patient Registration & Health Card', category: 'SERVICE', default_rate: 50 }
  ]);

  // Step 6: Administrator Account
  const [adminAccount, setAdminAccount] = useState({
    username: 'admin',
    password: 'jvr_hospital_admin_2026',
    full_name: 'Dr. JVR Medical Administrator',
    email: 'admin@jvrhospital.local',
    phone: '+91 98765 43210'
  });

  const handleModuleToggle = (key: string) => {
    setModules(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFinalSubmit = async () => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await api.post('/setup/initialize', {
        profile,
        departments,
        modules,
        wards,
        service_charges: services,
        admin_account: adminAccount
      });
      await refreshSettings();
      navigate('/login?setup=success');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Hospital initialization failed. Please check inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      {/* Wizard Header */}
      <header style={{ backgroundColor: '#0f172a', color: '#fff', padding: '1.25rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.25rem' }}>
            +
          </div>
          <div>
            <h1 style={{ fontSize: '1.2rem', color: '#fff', margin: 0 }}>JVR Hospital Management System</h1>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>Administrator Initial Setup Wizard</p>
          </div>
        </div>
        <div style={{ fontSize: '0.85rem', color: '#cbd5e1', backgroundColor: '#1e293b', padding: '0.35rem 0.85rem', borderRadius: 'var(--radius-full)' }}>
          Step {currentStep} of 7
        </div>
      </header>

      {/* Step Indicators Bar */}
      <div style={{ backgroundColor: '#ffffff', borderBottom: '1px solid var(--border)', padding: '0.85rem 2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: '900px', margin: '0 auto' }}>
          {[
            { step: 1, label: 'Profile' },
            { step: 2, label: 'Departments' },
            { step: 3, label: 'Modules' },
            { step: 4, label: 'Staff Roles' },
            { step: 5, label: 'Wards & Beds' },
            { step: 6, label: 'Admin Security' },
            { step: 7, label: 'Review' }
          ].map(s => (
            <div key={s.step} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: currentStep === s.step ? '#0d9488' : currentStep > s.step ? '#10b981' : '#e2e8f0',
                color: currentStep >= s.step ? '#fff' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.8rem',
                fontWeight: 600
              }}>
                {s.step}
              </div>
              <span style={{ fontSize: '0.825rem', fontWeight: currentStep === s.step ? 600 : 400, color: currentStep === s.step ? '#0d9488' : '#64748b' }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Form Content */}
      <div style={{ flex: 1, maxWidth: '850px', width: '100%', margin: '2rem auto', padding: '0 1rem' }}>
        <div className="card" style={{ padding: '2rem' }}>
          {errorMsg && (
            <div style={{ backgroundColor: '#fee2e2', border: '1px solid #ef4444', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Profile */}
          {currentStep === 1 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <Building2 size={24} color="#0d9488" />
                <h2>Step 1: Hospital Profile & Localization</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Configure primary institutional details, currency, time zone, and address conventions for JVR Hospital.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Hospital Full Legal Name *</label>
                  <input
                    type="text"
                    value={profile.hospital_name}
                    onChange={e => setProfile({ ...profile, hospital_name: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Motto / Tagline</label>
                  <input
                    type="text"
                    value={profile.tagline}
                    onChange={e => setProfile({ ...profile, tagline: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Primary Phone / Landline</label>
                  <input
                    type="text"
                    value={profile.phone_primary}
                    onChange={e => setProfile({ ...profile, phone_primary: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>24x7 Emergency Helpline</label>
                  <input
                    type="text"
                    value={profile.phone_emergency}
                    onChange={e => setProfile({ ...profile, phone_emergency: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Official Email</label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={e => setProfile({ ...profile, email: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>City</label>
                  <input
                    type="text"
                    value={profile.city}
                    onChange={e => setProfile({ ...profile, city: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Currency Symbol & Code</label>
                  <input
                    type="text"
                    value={`${profile.currency_symbol} (${profile.currency_code})`}
                    disabled
                    style={{ backgroundColor: '#f8fafc' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Time Zone</label>
                  <input
                    type="text"
                    value={profile.timezone}
                    disabled
                    style={{ backgroundColor: '#f8fafc' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Departments */}
          {currentStep === 2 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <Stethoscope size={24} color="#0d9488" />
                <h2>Step 2: Clinical Departments & Services</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Review the core operational departments configured for JVR Hospital.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {departments.map((dept, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', backgroundColor: '#fff' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{dept.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{dept.description}</div>
                    </div>
                    <span className="badge badge-info">{dept.code}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Modules */}
          {currentStep === 3 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <Layers size={24} color="#0d9488" />
                <h2>Step 3: Modular Application Features</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Select the modules to activate initially. Modules can be enabled or disabled at any time later in Admin Settings without data loss.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                {Object.keys(modules).map(key => (
                  <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.85rem 1rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', backgroundColor: modules[key] ? '#f0fdf4' : '#fff' }}>
                    <input
                      type="checkbox"
                      checked={modules[key]}
                      onChange={() => handleModuleToggle(key)}
                      style={{ width: '18px', height: '18px', accentColor: '#0d9488' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', textTransform: 'capitalize' }}>{key} Module</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {modules[key] ? 'Active on launch' : 'Disabled initially'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: Staff Roles */}
          {currentStep === 4 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <ShieldCheck size={24} color="#0d9488" />
                <h2>Step 4: Staff Roles & Security Architecture</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                The system configures exactly three initial roles with strict server-side access control.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>Role 1: Administrator</span>
                    <span className="badge badge-danger">Full System Access</span>
                  </div>
                  <p style={{ fontSize: '0.825rem', color: '#475569' }}>
                    Hospital configuration, staff credentials, permission matrix, module toggle, database backups, audit logs inspection, financial override approval. Protected by safety latch against accidental lockout.
                  </p>
                </div>

                <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>Role 2: Receptionist</span>
                    <span className="badge badge-info">Intake & Billing</span>
                  </div>
                  <p style={{ fontSize: '0.825rem', color: '#475569' }}>
                    New patient registration, demographic updates, appointment booking, OPD queue tokens, invoice generation, payment receipts collection, patient slip printing. Strictly restricted from clinical diagnosis and system settings.
                  </p>
                </div>

                <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>Role 3: Clinical Staff</span>
                    <span className="badge badge-success">Medical & Operations</span>
                  </div>
                  <p style={{ fontSize: '0.825rem', color: '#475569' }}>
                    Doctors and clinical nursing personnel. Patient consultations, vital signs recording, clinical progress notes, IPD admissions, bed transfers, discharge summaries, emergency triage, lab test requests & result verification, pharmacy dispensing.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Wards & Beds */}
          {currentStep === 5 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <BedDouble size={24} color="#0d9488" />
                <h2>Step 5: Hospital Bed Capacity (Total: 25 Beds)</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Configure initial inpatient wards, bed counts, and daily rates for JVR Hospital.
              </p>

              <div className="table-container" style={{ marginBottom: '1.5rem' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Ward Name</th>
                      <th>Category</th>
                      <th>Bed Count</th>
                      <th>Base Rate / Day (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wards.map((w, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{w.name}</td>
                        <td><span className="badge badge-neutral">{w.ward_type}</span></td>
                        <td>{w.bed_count} Beds</td>
                        <td>₹{w.base_rate_per_day}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 6: Admin Security */}
          {currentStep === 6 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <ShieldCheck size={24} color="#0d9488" />
                <h2>Step 6: Administrator Account & Security</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Establish primary administrator credentials. These credentials will be used to log into JVR Hospital HMS.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Administrator Full Name *</label>
                  <input
                    type="text"
                    value={adminAccount.full_name}
                    onChange={e => setAdminAccount({ ...adminAccount, full_name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Username *</label>
                  <input
                    type="text"
                    value={adminAccount.username}
                    onChange={e => setAdminAccount({ ...adminAccount, username: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Password *</label>
                  <input
                    type="password"
                    value={adminAccount.password}
                    onChange={e => setAdminAccount({ ...adminAccount, password: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', fontWeight: 500 }}>Contact Phone</label>
                  <input
                    type="text"
                    value={adminAccount.phone}
                    onChange={e => setAdminAccount({ ...adminAccount, phone: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: Review & Confirm */}
          {currentStep === 7 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <CheckCircle2 size={24} color="#10b981" />
                <h2>Step 7: Review & Final Confirmation</h2>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Please review your configuration before initializing the database. This operation will save the configuration transactionally.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', backgroundColor: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Hospital</span>
                  <div style={{ fontWeight: 600 }}>{profile.hospital_name}</div>
                  <div style={{ fontSize: '0.85rem', color: '#475569' }}>{profile.city}, {profile.state}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Bed Capacity</span>
                  <div style={{ fontWeight: 600 }}>25 Inpatient Beds</div>
                  <div style={{ fontSize: '0.85rem', color: '#475569' }}>Across 5 Specialized Wards</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Currency & Time Zone</span>
                  <div style={{ fontWeight: 600 }}>₹ INR (Asia/Kolkata)</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Admin Account</span>
                  <div style={{ fontWeight: 600 }}>{adminAccount.username} ({adminAccount.full_name})</div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border)' }}>
            <button
              className="btn btn-secondary"
              disabled={currentStep === 1 || isSubmitting}
              onClick={() => setCurrentStep(prev => prev - 1)}
            >
              <ArrowLeft size={16} /> Previous
            </button>

            {currentStep < 7 ? (
              <button
                className="btn btn-primary"
                onClick={() => setCurrentStep(prev => prev + 1)}
              >
                Next Step <ArrowRight size={16} />
              </button>
            ) : (
              <button
                className="btn btn-primary"
                disabled={isSubmitting}
                onClick={handleFinalSubmit}
                style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
              >
                {isSubmitting ? 'Initializing Hospital System...' : 'Confirm & Initialize JVR Hospital'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
