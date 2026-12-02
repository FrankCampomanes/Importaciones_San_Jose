import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext();

function isJwtExpired(token) {
  if (!token || typeof token !== 'string') return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (!payload.exp) return false;
    // Considerar expirado si falta menos de 30 segundos
    return payload.exp * 1000 <= Date.now() + 30000;
  } catch {
    return true;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedToken = localStorage.getItem('sj_token');
    if (isJwtExpired(savedToken)) {
      localStorage.removeItem('sj_user');
      localStorage.removeItem('sj_token');
      return null;
    }
    const saved = localStorage.getItem('sj_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [token, setToken] = useState(() => {
    const savedToken = localStorage.getItem('sj_token');
    return isJwtExpired(savedToken) ? null : savedToken;
  });

  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const login = useCallback((userData, jwtToken) => {
    setUser(userData);
    setToken(jwtToken);
    setSessionExpiredNotice(false);
    localStorage.setItem('sj_user', JSON.stringify(userData));
    localStorage.setItem('sj_token', jwtToken);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('sj_user');
    localStorage.removeItem('sj_token');
  }, []);

  useEffect(() => {
    const onAuthExpired = () => {
      logout();
      setSessionExpiredNotice(true);
    };
    window.addEventListener('sj-auth-expired', onAuthExpired);
    return () => window.removeEventListener('sj-auth-expired', onAuthExpired);
  }, [logout]);

  // Verificar expiración periódica cada minuto mientras la pestaña está abierta
  useEffect(() => {
    if (!token) return;
    if (isJwtExpired(token)) {
      logout();
      setSessionExpiredNotice(true);
      return;
    }
    const interval = setInterval(() => {
      if (isJwtExpired(token)) {
        logout();
        setSessionExpiredNotice(true);
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [token, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        isAdmin: user?.rol === 'Admin',
        sessionExpiredNotice,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(false)
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
