
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import api from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [accessToken, setAccessToken] = useState(
    localStorage.getItem("access_token")
  );

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(
    Boolean(localStorage.getItem("access_token"))
  );

  useEffect(() => {
    const handleExpired = () => {
      setAccessToken(null);
      setUser(null);
      setAuthLoading(false);
    };

    window.addEventListener("auth-expired", handleExpired);

    return () => {
      window.removeEventListener("auth-expired", handleExpired);
    };
  }, []);

  // Load the authenticated user's identity when the app starts.
  useEffect(() => {
    let cancelled = false;

    const loadUser = async () => {
      if (!accessToken) {
        setUser(null);
        setAuthLoading(false);
        return;
      }

      // Login already fetched the profile.
      if (user) {
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);

      try {
        const response = await api.get("/auth/me/");

        if (!cancelled) {
          setUser(response.data);
        }
      } catch (error) {
        if (!cancelled) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("refresh_token");
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    loadUser();

    return () => {
      cancelled = true;
    };
  }, [accessToken, user]);

  const login = async (username, password) => {
    setLoading(true);

    try {
      const response = await api.post("/auth/login/", {
        username,
        password,
      });

      const { access, refresh } = response.data;

      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);

      // Retrieve the user's actual company role.
      const profileResponse = await api.get("/auth/me/");

      setUser(profileResponse.data);
      setAccessToken(access);

      return profileResponse.data;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");

    setAccessToken(null);
    setUser(null);
    setAuthLoading(false);
  };

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        user,
        role: user?.role || null,
        isAuthenticated: Boolean(accessToken),
        loading,
        authLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
