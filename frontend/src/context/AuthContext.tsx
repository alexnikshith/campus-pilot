import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../lib/api';
import { AuthUser, UserLoginRequest, UserRegisterRequest, TokenResponse, ApiResponse } from '../types';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: UserLoginRequest) => Promise<void>;
  demoLogin: (role: 'student' | 'admin') => Promise<void>;
  register: (payload: UserRegisterRequest) => Promise<void>;
  logout: () => void;
  updateUser: (updates: Partial<AuthUser>) => void;
  refreshProfile: () => Promise<void>;
}

function normalizeAuthUser(payload: any): AuthUser {
  if (payload && payload.user && typeof payload.user === 'object') {
    return {
      ...payload.user,
      id: String(payload.user.id),
      profile: payload.profile ?? payload.user.profile ?? null,
    };
  }
  return {
    ...payload,
    id: String(payload.id),
  };
}

function getValidStoredToken(): string | null {
  const raw = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw || raw === 'undefined' || raw === 'null') {
    if (raw) sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
  return raw;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const savedUser = sessionStorage.getItem(USER_STORAGE_KEY);
      if (!savedUser || savedUser === 'undefined') return null;
      return normalizeAuthUser(JSON.parse(savedUser));
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => getValidStoredToken());

  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Validate or refresh active profile on mount if token exists
  const refreshProfile = useCallback(async () => {
    const activeToken = getValidStoredToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get<ApiResponse<any>>('/auth/me');
      if (response.data && response.data.data) {
        const normalized = normalizeAuthUser(response.data.data);
        setUser(normalized);
        sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized));
      }
    } catch {
      // In case token is invalid, clear credentials for this tab only
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();

    let lastFocusRefresh = Date.now();
    const handleFocus = () => {
      if (Date.now() - lastFocusRefresh < 15000) return;
      lastFocusRefresh = Date.now();
      if (getValidStoredToken()) {
        refreshProfile();
      }
    };

    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshProfile]);

  const hydrateSessionFromToken = async (accessToken: string) => {
    // Store session in tab-isolated sessionStorage so multiple tabs never overwrite each other
    sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(accessToken);

    const meResponse = await apiClient.get<ApiResponse<any>>('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const userData = normalizeAuthUser(meResponse.data.data);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (credentials: UserLoginRequest) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post<ApiResponse<TokenResponse>>('/auth/login', credentials);
      const accessToken = response.data.data?.access_token;
      if (!accessToken) {
        throw new Error('Login succeeded but no access token was returned by the server.');
      }
      await hydrateSessionFromToken(accessToken);
    } finally {
      setIsLoading(false);
    }
  };

  const demoLogin = async (role: 'student' | 'admin') => {
    setIsLoading(true);
    try {
      const response = await apiClient.post<ApiResponse<TokenResponse>>('/auth/demo-login', { role });
      const accessToken = response.data.data?.access_token;
      if (!accessToken) {
        throw new Error('Demo login succeeded but no access token was returned.');
      }
      await hydrateSessionFromToken(accessToken);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: UserRegisterRequest) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post<ApiResponse<any>>('/auth/register', payload);
      const maybeToken = response.data.data?.access_token;

      if (maybeToken) {
        await hydrateSessionFromToken(maybeToken);
        return;
      }

      // Backend /auth/register returns UserResponse; sign in immediately to obtain a real JWT
      const loginResp = await apiClient.post<ApiResponse<TokenResponse>>('/auth/login', {
        email: payload.email,
        password: payload.password,
      });
      const accessToken = loginResp.data.data?.access_token;
      if (!accessToken) {
        throw new Error('Account created! Please sign in on the login page.');
      }
      await hydrateSessionFromToken(accessToken);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    try {
      apiClient.post('/auth/logout').catch(() => {
        // Stateless logout; ignore network failure on teardown
      });
    } finally {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      setToken(null);
      setUser(null);
    }
  };

  const updateUser = (updates: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updates };
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        login,
        demoLogin,
        register,
        logout,
        updateUser,
        refreshProfile,
      }}
    >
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
