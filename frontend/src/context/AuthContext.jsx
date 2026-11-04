import React, { createContext, useState, useEffect } from 'react';
import authApi from '../api/authApi';
import toast from 'react-hot-toast';

export const AuthContext = createContext(null);

// Simple JWT payload parser without external dependency
function parseJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (storedToken) {
        setToken(storedToken);

        // Check if stored user JSON exists
        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            localStorage.removeItem('user');
          }
        } else {
          // Attempt decoding JWT payload
          const decoded = parseJwt(storedToken);
          if (decoded) {
            setUser({
              id: decoded.id || decoded.sub,
              username: decoded.username || decoded.sub,
              fullName: decoded.fullName || decoded.name || decoded.username,
              role: decoded.role || 'USER',
            });
          }
        }

        // Validate or refresh with /auth/me if available
        try {
          const profileRes = await authApi.getProfile();
          if (profileRes?.data || profileRes?.user) {
            const userData = profileRes.data || profileRes.user;
            setUser(userData);
            localStorage.setItem('user', JSON.stringify(userData));
          }
        } catch {
          // If token was invalid, interceptor handles 401
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  const login = async (username, password) => {
    try {
      setIsLoading(true);
      const res = await authApi.login({ username, password });
      
      // Support different backend payload formats: { token, user } or { data: { token, user } }
      const authToken = res.token || res.accessToken || res.data?.token || res.data?.accessToken;
      let userData = res.user || res.data?.user;

      if (!authToken) {
        throw new Error('ไม่พบ Token จากการตอบกลับของเซิร์ฟเวอร์');
      }

      if (!userData) {
        const decoded = parseJwt(authToken);
        userData = {
          id: decoded?.id || decoded?.sub || 1,
          username: decoded?.username || username,
          fullName: decoded?.fullName || decoded?.name || username,
          role: decoded?.role || 'USER',
        };
      }

      localStorage.setItem('token', authToken);
      localStorage.setItem('user', JSON.stringify(userData));
      setToken(authToken);
      setUser(userData);

      toast.success(`ยินดีต้อนรับคุณ ${userData.fullName || userData.username}`);
      return { success: true, user: userData };
    } catch (error) {
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบชื่อผู้ใช้และรหัสผ่าน';
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore API errors on logout
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setToken(null);
      setUser(null);
      toast.success('ออกจากระบบเรียบร้อยแล้ว');
    }
  };

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        isAdmin,
        isLoading,
        login,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

