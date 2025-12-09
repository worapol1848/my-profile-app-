import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../constants/api';

interface User {
  user_id: number;
  username: string;
  email: string;
  role: string;
  address?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; user?: User }>;
  logout: () => Promise<void>;
  isAdmin: () => boolean;
  updateUser: (updatedUser: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const API_BASE_URL = API_CONFIG.API_URL;

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = await AsyncStorage.getItem('user');
      
      console.log('🔍 Loading stored auth...');
      console.log('🔍 Stored token:', storedToken ? 'Present' : 'Missing');
      console.log('🔍 Stored user:', storedUser);
      
      if (storedToken && storedUser) {
        const parsedUser = JSON.parse(storedUser);
        console.log('🔍 Parsed user data:', parsedUser);
        setToken(storedToken);
        setUser(parsedUser);
      } else {
        console.log('🔍 No stored auth data found');
      }
    } catch (error) {
      console.error('Error loading stored auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (username: string, password: string): Promise<{ success: boolean; user?: User }> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        console.log('🔍 Login response data:', data);
        console.log('🔍 User data from API:', data.user);
        setUser(data.user);
        setToken(data.token);
        
        await AsyncStorage.setItem('token', data.token);
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
        
        console.log('🔍 User data stored in context:', data.user);
        return { success: true, user: data.user };
      } else {
        console.error('Login failed:', data.error);
        throw new Error(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      setUser(null);
      setToken(null);
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const isAdmin = () => {
    console.log('🔍 isAdmin() called - user:', user);
    console.log('🔍 isAdmin() called - user.role:', user?.role);
    console.log('🔍 isAdmin() result:', user?.role === 'admin');
    return user?.role === 'admin';
  };

  const updateUser = (updatedUser: Partial<User>) => {
    if (user) {
      const newUser = { ...user, ...updatedUser };
      setUser(newUser);
      AsyncStorage.setItem('user', JSON.stringify(newUser));
    }
  };

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    login,
    logout,
    isAdmin,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};





























