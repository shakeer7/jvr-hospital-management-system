import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import {
  LayoutDashboard,
  Users,
  Calendar,
  BedDouble,
  AlertTriangle,
  Pill,
  FlaskConical,
  Receipt,
  BarChart3,
  Settings,
  HeartPulse
} from 'lucide-react';

interface NavItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  permission?: string;
  moduleKey?: string;
  adminOnly?: boolean;
}

export const Sidebar: React.FC = () => {
  const { hasPermission, isAdmin } = useAuth();
  const { isModuleActive } = useHospital();

  const navItems: NavItem[] = [
    {
      name: 'Dashboard',
      path: '/',
      icon: <LayoutDashboard size={19} />
    },
    {
      name: 'Patients',
      path: '/patients',
      icon: <Users size={19} />,
      permission: 'patient:read',
      moduleKey: 'patients'
    },
    {
      name: 'Outpatient (OPD)',
      path: '/opd',
      icon: <Calendar size={19} />,
      permission: 'opd:queue',
      moduleKey: 'opd'
    },
    {
      name: 'Inpatient (IPD)',
      path: '/ipd',
      icon: <BedDouble size={19} />,
      permission: 'ipd:admit',
      moduleKey: 'ipd'
    },
    {
      name: 'Emergency',
      path: '/emergency',
      icon: <AlertTriangle size={19} />,
      permission: 'emergency:manage',
      moduleKey: 'emergency'
    },
    {
      name: 'Pharmacy',
      path: '/pharmacy',
      icon: <Pill size={19} />,
      permission: 'pharmacy:view',
      moduleKey: 'pharmacy'
    },
    {
      name: 'Laboratory',
      path: '/lab',
      icon: <FlaskConical size={19} />,
      permission: 'lab:order',
      moduleKey: 'laboratory'
    },
    {
      name: 'Billing & Cashier',
      path: '/billing',
      icon: <Receipt size={19} />,
      permission: 'billing:create',
      moduleKey: 'billing'
    },
    {
      name: 'Reports',
      path: '/reports',
      icon: <BarChart3 size={19} />,
      permission: 'reports:view',
      moduleKey: 'reports'
    },
    {
      name: 'Administration',
      path: '/admin',
      icon: <Settings size={19} />,
      adminOnly: true,
      moduleKey: 'admin'
    }
  ];

  const visibleItems = navItems.filter((item) => {
    // Check module active toggle
    if (item.moduleKey && !isModuleActive(item.moduleKey)) {
      return false;
    }
    // Check Admin Only
    if (item.adminOnly) {
      return isAdmin;
    }
    // Check permissions
    if (item.permission) {
      return hasPermission(item.permission);
    }
    return true;
  });

  return (
    <aside style={{
      width: '240px',
      backgroundColor: '#0f172a',
      color: '#94a3b8',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
      minHeight: 'calc(100vh - 64px)'
    }}>
      <div style={{ padding: '1.25rem 1rem 0.5rem 1rem', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
        Hospital Navigation
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', padding: '0.5rem 0.75rem', flex: 1 }}>
        {visibleItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              fontSize: '0.875rem',
              fontWeight: isActive ? 600 : 500,
              color: isActive ? '#ffffff' : '#94a3b8',
              backgroundColor: isActive ? '#0d9488' : 'transparent',
              textDecoration: 'none',
              transition: 'all 0.15s ease'
            })}
          >
            {item.icon}
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer Branding & Disclaimer */}
      <div style={{ padding: '1rem', borderTop: '1px solid #1e293b', fontSize: '0.72rem', color: '#64748b', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', marginBottom: '0.3rem', color: '#94a3b8' }}>
          <HeartPulse size={14} color="#0d9488" />
          <span>JVR Hospital v1.0.0</span>
        </div>
        <span>Local On-Premise System</span>
      </div>
    </aside>
  );
};
