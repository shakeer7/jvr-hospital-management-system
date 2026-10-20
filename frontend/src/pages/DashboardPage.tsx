import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import {
  Users,
  Calendar,
  BedDouble,
  AlertTriangle,
  Receipt,
  FlaskConical,
  Pill,
  Clock,
  ArrowRight,
  TrendingUp,
  UserPlus
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { settings } = useHospital();
  const [stats, setStats] = useState<any>({
    total_patients: 0,
    today_appointments: 0,
    opd_waiting: 0,
    active_admissions: 0,
    total_beds: 25,
    occupied_beds: 0,
    available_beds: 25,
    emergency_active: 0,
    today_collections: 0,
    pending_labs: 0,
    low_stock_count: 0
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/reports/dashboard-stats');
        setStats(res.data);
      } catch (err) {
        console.error('Failed to load dashboard statistics', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const occupancyRate = stats.total_beds > 0
    ? Math.round((stats.occupied_beds / stats.total_beds) * 100)
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Welcome Hero Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        borderRadius: 'var(--radius-lg)',
        padding: '1.75rem 2rem',
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: 'var(--shadow-md)'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
            <span style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              Welcome back, {user?.full_name}
            </span>
            <span className="badge badge-info" style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: '#fff' }}>
              {user?.role}
            </span>
          </div>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0 }}>
            {settings?.hospital_name} • Operational Overview • Local Hospital Network
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <Link to="/patients" className="btn btn-primary" style={{ fontSize: '0.85rem' }}>
            <UserPlus size={16} /> Register Patient
          </Link>
          <Link to="/opd" className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
            <Calendar size={16} /> OPD Queue
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1.1rem' }}>
        {/* Total Patients */}
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
            <Users size={24} />
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>{stats.total_patients}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Registered Patients</div>
          </div>
        </div>

        {/* OPD Waiting */}
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
            <Clock size={24} />
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>{stats.opd_waiting}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>OPD Queue Waiting</div>
          </div>
        </div>

        {/* Inpatient Beds Occupancy */}
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#d1fae5', color: '#059669' }}>
            <BedDouble size={24} />
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>
              {stats.occupied_beds} / {stats.total_beds}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Beds Occupied ({occupancyRate}%)</div>
          </div>
        </div>

        {/* Emergency Active Cases */}
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#fee2e2', color: '#dc2626' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>{stats.emergency_active}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Active Emergency Triage</div>
          </div>
        </div>

        {/* Today's Financial Collections */}
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#ccfbf1', color: '#0f766e' }}>
            <Receipt size={24} />
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>
              ₹{stats.today_collections.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Today's Cashier Collections</div>
          </div>
        </div>
      </div>

      {/* Middle Section: Bed Capacity & Operational Focus */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '1.5rem' }}>
        {/* Inpatient Bed Status Breakdown */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.05rem', margin: 0 }}>Inpatient Bed Occupancy Status</h3>
            <Link to="/ipd" style={{ fontSize: '0.85rem', color: '#0d9488', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              View Bed Grid <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Visual Progress Bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <span style={{ fontWeight: 500 }}>Overall Bed Occupancy</span>
                <span style={{ fontWeight: 600 }}>{occupancyRate}% ({stats.occupied_beds} occupied, {stats.available_beds} available)</span>
              </div>
              <div style={{ height: '10px', backgroundColor: '#e2e8f0', borderRadius: '5px', overflow: 'hidden' }}>
                <div style={{ width: `${occupancyRate}%`, height: '100%', backgroundColor: occupancyRate > 80 ? '#ef4444' : '#0d9488', transition: 'width 0.4s ease' }} />
              </div>
            </div>

            {/* Ward Summary Pills */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginTop: '0.5rem' }}>
              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#166534' }}>{stats.available_beds}</div>
                <div style={{ fontSize: '0.75rem', color: '#15803d', fontWeight: 500 }}>Available Beds</div>
              </div>

              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#991b1b' }}>{stats.occupied_beds}</div>
                <div style={{ fontSize: '0.75rem', color: '#b91c1c', fontWeight: 500 }}>Occupied Beds</div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#334155' }}>{stats.active_admissions}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>Active Admissions</div>
              </div>
            </div>
          </div>
        </div>

        {/* Operational Attention Alerts */}
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: '1.25rem' }}>Clinical & Operational Tasks</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <Link to="/lab" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: stats.pending_labs > 0 ? '#eff6ff' : '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <FlaskConical size={18} color="#0284c7" />
                  <div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Diagnostic Laboratory</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Pending tests awaiting processing / sign-off</div>
                  </div>
                </div>
                <span className="badge badge-info">{stats.pending_labs} Pending</span>
              </div>
            </Link>

            <Link to="/pharmacy" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: stats.low_stock_count > 0 ? '#fffbeb' : '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <Pill size={18} color="#d97706" />
                  <div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Pharmacy Inventory</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Medicines below minimum reorder threshold</div>
                  </div>
                </div>
                <span className="badge badge-warning">{stats.low_stock_count} Low Stock</span>
              </div>
            </Link>

            <Link to="/emergency" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: stats.emergency_active > 0 ? '#fef2f2' : '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <AlertTriangle size={18} color="#dc2626" />
                  <div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Emergency Triage</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Immediate stabilization and disposition</div>
                  </div>
                </div>
                <span className="badge badge-danger">{stats.emergency_active} Active</span>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
