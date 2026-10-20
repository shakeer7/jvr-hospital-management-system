import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';

export interface HospitalSettings {
  is_setup_completed: boolean;
  hospital_name: string;
  currency_symbol: string;
  active_modules: Record<string, boolean>;
}

interface HospitalContextType {
  settings: HospitalSettings | null;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  isModuleActive: (moduleKey: string) => boolean;
}

const HospitalContext = createContext<HospitalContextType>({} as HospitalContextType);

export const HospitalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<HospitalSettings | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStatus = async () => {
    try {
      const res = await api.get('/setup/status');
      setSettings(res.data);
    } catch (err) {
      console.error('Failed to load hospital settings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const isModuleActive = (moduleKey: string): boolean => {
    if (!settings?.active_modules) return true;
    return settings.active_modules[moduleKey] !== false;
  };

  return (
    <HospitalContext.Provider value={{ settings, loading, refreshSettings: fetchStatus, isModuleActive }}>
      {children}
    </HospitalContext.Provider>
  );
};

export const useHospital = () => useContext(HospitalContext);
