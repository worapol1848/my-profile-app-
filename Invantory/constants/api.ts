// API Configuration
export const API_CONFIG = {
  BASE_URL: process.env.EXPO_PUBLIC_BASE_URL || 'http://nindam.sytes.net:5001',
  API_URL: process.env.EXPO_PUBLIC_API_URL || 'http://nindam.sytes.net:5001/api',
  STATIC_URL: process.env.EXPO_PUBLIC_STATIC_URL || 'http://nindam.sytes.net:5001/~std6530251103',
};

// Helper function to get full API URL
export const getApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.API_URL}${endpoint}`;
};

// Helper function to get static file URL
export const getStaticUrl = (path: string): string => {
  return `${API_CONFIG.STATIC_URL}/${path}`;
};
