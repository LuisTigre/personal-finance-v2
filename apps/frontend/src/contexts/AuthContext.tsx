import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import type { ReactNode } from 'react';
import Keycloak from 'keycloak-js';
import api, { setAuthToken } from '../api/client';

interface AuthContextType {
  isAuthenticated: boolean;
  user: any;
  token: string | undefined;
  login: () => void;
  register: () => void;
  loginWithGoogle: () => void;
  isGoogleLoginEnabled: boolean;
  logout: () => void;
  loading: boolean;
}

const GOOGLE_IDP_ALIAS = 'google';
const GOOGLE_LOGIN_ENABLED =
  (import.meta.env.VITE_ENABLE_GOOGLE_LOGIN ?? 'false') === 'true';

const keycloakConfig = {
  url: import.meta.env.VITE_KEYCLOAK_URL || `${window.location.origin}`,
  realm: 'PersonalFinance',
  clientId: 'persfin-frontend'
};

const keycloak = new Keycloak(keycloakConfig);
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const isInitialized = useRef(false);

  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;

    console.log("Initializing Keycloak with config:", keycloakConfig);
    const initPromise = keycloak.init({ 
      onLoad: 'check-sso',
      silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html',
      pkceMethod: 'S256',
      checkLoginIframe: false,
      enableLogging: true
    });
    
    console.log("Keycloak.init() promise created. Waiting...");
    
    initPromise.then(authenticated => {
      console.log("Keycloak initialized. Authenticated:", authenticated);
      setIsAuthenticated(authenticated);
      if (authenticated) {
        setToken(keycloak.token);
        // Apply the token to the axios client immediately so the very first
        // request below carries the Authorization header (avoids a race with
        // the setAuthToken useEffect, which only runs after re-render).
        setAuthToken(keycloak.token);

        // Use info from the token immediately (avoids extra round-trip / CORS issues
        // with Keycloak's /account endpoint which is not exposed to SPAs by default).
        const profileData = keycloak.tokenParsed;
        if (profileData) {
          setUser({
            username: profileData.preferred_username || profileData.sub,
            email: profileData.email,
            firstName: profileData.given_name,
            lastName: profileData.family_name,
            picture: profileData.picture,
          });
        }

        // Provision user in backend and capture environments
        api.get('/api/me')
          .then(res => {
            if (res.data?.environments) {
              setUser((prev: any) => prev ? { ...prev, environments: res.data.environments } : prev);
            }
          })
          .catch(err => console.error("User provisioning failed", err))
          .finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    }).catch(err => {
      console.error("Keycloak initialization failed", err);
      setLoading(false);
    });

    // Token refresh logic
    keycloak.onTokenExpired = () => {
      keycloak.updateToken(30).then(refreshed => {
        if (refreshed) {
          setToken(keycloak.token);
          setAuthToken(keycloak.token);
        }
      });
    };
  }, []);

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const login = () => keycloak.login();
  const register = () => keycloak.register({ redirectUri: `${window.location.origin}/signup` });
  const loginWithGoogle = () => {
    if (!GOOGLE_LOGIN_ENABLED) {
      console.warn('Google login is disabled. Set VITE_ENABLE_GOOGLE_LOGIN=true after configuring Keycloak Google IdP credentials.');
      return;
    }
    keycloak.login({ idpHint: GOOGLE_IDP_ALIAS });
  };
  const logout = () => {
    keycloak.logout({ redirectUri: window.location.origin }).catch(err => console.error("Logout failed", err));
  };

  const value = {
    isAuthenticated,
    user,
    token,
    login,
    register,
    loginWithGoogle,
    isGoogleLoginEnabled: GOOGLE_LOGIN_ENABLED,
    logout,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
