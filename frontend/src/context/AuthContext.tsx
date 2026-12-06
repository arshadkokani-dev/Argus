import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

export interface UserProfile {
  id: string;
  email: string;
  plan_tier: 'FREE' | 'PRO' | 'AGENCY';
  subscription_status: string;
  created_at: string;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('argus_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<UserProfile>('/api/v1/auth/me');
      setUser(res.data);
    } catch {
      localStorage.removeItem('argus_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ access_token: string }>('/api/v1/auth/login', {
      email,
      password,
    });
    localStorage.setItem('argus_token', res.data.access_token);
    await refreshUser();
  };

  const register = async (email: string, password: string) => {
    await api.post('/api/v1/auth/register', { email, password });
    await login(email, password);
  };

  const logout = () => {
    localStorage.removeItem('argus_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};