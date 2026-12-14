import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import {
  auth,
  consumeGoogleRedirectResult,
  loginWithGoogle as googleOAuthLogin,
  loginWithGoogleRedirect,
  logoutFromGoogle,
  subscribeAuthState,
  type AuthUser,
} from '../services/firebase';
import {
  djangoApi,
  getBackendSessionToken,
  isDjangoBackendEnabled,
  setBackendSessionToken,
} from '../services/djangoApi';
import { getArtistPhoto } from '../lib/sellerContact';
import { clearServiceWorkerApiCache } from '../hooks/useOnlineStatus';

export type User = AuthUser;

export type UserRole =
  | 'produtor'
  | 'colaborador'
  | 'gestor'
  | 'adm'
  | 'visitante'
  | 'aprendiz'
  | 'aprendiz_gestor'
  | null;

export interface UserProfile {
  uid: string;
  email: string | null;
  email_verified: boolean;
  first_name: string;
  last_name: string;
  display_name: string;
  picture: string;
  role: UserRole;
  cooperative_status?: 'ativo' | 'em_aprovacao' | 'treinamento' | null;
}

export type AuthSignInStage = 'popup' | 'verifying' | 'completed';

type AuthContextType = {
  role: UserRole;
  user: AuthUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isLoading: boolean;
  signInWithGoogle: (onStageChange?: (stage: AuthSignInStage) => void) => Promise<AuthUser>;
  loginWithGoogle: (onStageChange?: (stage: AuthSignInStage) => void) => Promise<AuthUser>;
  signInWithGoogleRedirect: () => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  setRole: (role: UserRole) => void;
  loginAsRole: (role: UserRole) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const normalizeUserRole = (rawRole: unknown): UserRole => {
  if (typeof rawRole !== 'string') return 'visitante';
  const cleaned = rawRole.trim().toLowerCase();
  if (cleaned === 'admin' || cleaned === 'adm') return 'adm';
  if (cleaned === 'gestor') return 'gestor';
  if (cleaned === 'produtor' || cleaned === 'colaborador') return 'produtor';
  if (cleaned === 'aprendiz') return 'aprendiz';
  if (cleaned === 'aprendiz_gestor') return 'aprendiz_gestor';
  if (cleaned === 'visitante') return 'visitante';
  return 'visitante';
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const useDjango = isDjangoBackendEnabled();
  const inflightSyncRef = useRef<Map<string, Promise<UserProfile>>>(new Map());

  const syncUserWithBackend = useCallback(
    async (currentUser: AuthUser): Promise<UserProfile> => {
      const existingSync = inflightSyncRef.current.get(currentUser.uid);
      if (existingSync) {
        return existingSync;
      }

      const syncPromise = (async () => {
        const googleProviderProfile =
          currentUser.providerData?.find((p) => p?.providerId === 'google.com') ||
          currentUser.providerData?.[0];
        const rawDisplayName = (
          currentUser.displayName ||
          googleProviderProfile?.displayName ||
          ''
        ).trim();
        const nameParts = rawDisplayName ? rawDisplayName.split(/\s+/) : [];
        const fallbackEmail = currentUser.email || googleProviderProfile?.email || null;
        const firstName =
          nameParts[0] || (fallbackEmail ? fallbackEmail.split('@')[0] : 'Usuário');
        const lastName = nameParts.slice(1).join(' ') || '';
        const picture =
          currentUser.photoURL ||
          googleProviderProfile?.photoURL ||
          getArtistPhoto(rawDisplayName || firstName);
        const emailVerified = Boolean(currentUser.emailVerified);

        let idToken = currentUser.idToken || '';
        if (!idToken && currentUser.getIdToken) {
          try {
            idToken = await currentUser.getIdToken();
          } catch {
            // Mantém vazio caso seja sessão local/dev
          }
        }

        const googlePayload = {
          uid: currentUser.uid,
          email: fallbackEmail,
          email_verified: emailVerified,
          first_name: firstName,
          last_name: lastName,
          display_name: rawDisplayName || `${firstName} ${lastName}`.trim(),
          picture,
          id_token: idToken,
        };

        let backendUser: Record<string, any> | null = null;
        let rawRole: unknown = null;
        let authRejected = false;

        if (useDjango) {
          try {
            const backendData = await djangoApi.syncGoogleUser(
              googlePayload,
              idToken || getBackendSessionToken() || null
            );
            backendUser = backendData?.user || null;
            rawRole = backendUser?.role || backendData?.role;
            const issuedJwt =
              backendData?.access ||
              backendData?.access_token ||
              backendData?.token ||
              backendData?.session_token ||
              null;
            if (typeof issuedJwt === 'string' && issuedJwt.trim()) {
              setBackendSessionToken(issuedJwt);
            }
          } catch (apiErr: any) {
            if (apiErr?.status === 401 || apiErr?.status === 403) {
              authRejected = true;
            } else {
              console.warn('Backend Django indisponível no momento:', apiErr);
              // Em ambiente DEV, permite continuar com sessão dev_* local mesmo com Django desligado
              if (import.meta.env.DEV && currentUser.uid.startsWith('dev_')) {
                rawRole = currentUser.uid.replace(/^dev_/, '');
              }
            }
          }
        } else {
          setBackendSessionToken(null);
          try {
            const saved = localStorage.getItem('potengi_current_user');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed?.profile?.uid === currentUser.uid) {
                backendUser = parsed.profile;
                rawRole = parsed.profile.role;
              }
            }
          } catch {
            // Ignora erro de leitura local
          }
        }

        if (authRejected) {
          setBackendSessionToken(null);
          localStorage.removeItem('potengi_current_user');
          try {
            await logoutFromGoogle();
          } catch {
            // Ignora erro secundário de logout
          }
          setUser(null);
          setRole(null);
          setUserProfile(null);
          setLoading(false);
          const sessionError = new Error(
            'Sua sessão Google expirou ou não pôde ser validada. Faça login novamente.'
          ) as Error & { code?: string };
          sessionError.code = 'auth/session-rejected';
          throw sessionError;
        }

        const resolvedRole = normalizeUserRole(rawRole);
        const coopStatus: UserProfile['cooperative_status'] =
          (backendUser?.cooperative_status as UserProfile['cooperative_status']) ?? null;
        const canonicalFirstName = String(backendUser?.first_name || '').trim() || firstName;
        const canonicalLastName = String(backendUser?.last_name ?? lastName).trim();
        const canonicalDisplayName =
          String(backendUser?.display_name || '').trim() ||
          rawDisplayName ||
          `${canonicalFirstName} ${canonicalLastName}`.trim();
        const canonicalPicture = String(backendUser?.picture || '').trim() || picture;
        const canonicalEmail =
          (backendUser?.email as string | null | undefined) ?? fallbackEmail;
        const canonicalEmailVerified = Boolean(
          backendUser?.email_verified ?? emailVerified
        );

        const fullProfile: UserProfile = {
          uid: String(backendUser?.uid || currentUser.uid),
          email: canonicalEmail,
          email_verified: canonicalEmailVerified,
          first_name: canonicalFirstName,
          last_name: canonicalLastName,
          display_name: canonicalDisplayName,
          picture: canonicalPicture,
          role: resolvedRole,
          cooperative_status: coopStatus,
        };

        setUser(currentUser);
        setRole(resolvedRole);
        setUserProfile(fullProfile);

        try {
          localStorage.setItem(
            'potengi_current_user',
            JSON.stringify({
              user: {
                uid: currentUser.uid,
                email: canonicalEmail,
                displayName: canonicalDisplayName,
                photoURL: canonicalPicture,
                emailVerified: canonicalEmailVerified,
                isAnonymous: false,
              },
              role: resolvedRole,
              profile: fullProfile,
            })
          );
        } catch {
          // Ignora erros de cota do armazenamento local
        }

        setLoading(false);
        return fullProfile;
      })();

      inflightSyncRef.current.set(currentUser.uid, syncPromise);
      try {
        return await syncPromise;
      } finally {
        inflightSyncRef.current.delete(currentUser.uid);
      }
    },
    [useDjango]
  );

  useEffect(() => {
    let active = true;
    let restoredUser: AuthUser | null = null;
    let isDevUid = false;

    setLoading(true);

    const savedSession = localStorage.getItem('potengi_current_user');
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        isDevUid =
          typeof parsed?.profile?.uid === 'string' &&
          parsed.profile.uid.startsWith('dev_');

        if (!import.meta.env.DEV && isDevUid) {
          localStorage.removeItem('potengi_current_user');
          isDevUid = false;
        } else if (parsed?.user && parsed?.role) {
          const restoredRole = normalizeUserRole(parsed.role);
          restoredUser = parsed.user as AuthUser;
          // Quando o Django está ativo em produção, o cargo definitivo será revalidado pelo JWT
          if (!useDjango || isDevUid || getBackendSessionToken()) {
            setUser(restoredUser);
            setRole(restoredRole);
            if (parsed.profile) {
              setUserProfile({ ...parsed.profile, role: restoredRole });
            }
          }
        }
      } catch (e) {
        console.error('Erro ao restaurar sessão:', e);
        localStorage.removeItem('potengi_current_user');
      }
    }

    void consumeGoogleRedirectResult().catch(() => {
      // Erros de redirect são tratados sem travar a inicialização
    });

    const unsubscribeAuth = subscribeAuthState(
      async (currentUser) => {
        if (!active) return;
        try {
          if (currentUser) {
            setUser(currentUser);
            await syncUserWithBackend(currentUser).catch((syncErr) => {
              console.warn('Não foi possível sincronizar sessão Google:', syncErr);
            });
          } else if (useDjango && getBackendSessionToken() && restoredUser && !isDevUid) {
            // Revalida cargo e status ativo diretamente no PostgreSQL via SimpleJWT salvo na aba
            try {
              const synced = await djangoApi.syncUser(getBackendSessionToken());
              if (!active) return;
              const serverRole = normalizeUserRole(synced?.user?.role || synced?.role);
              const issuedJwt = synced?.access || null;
              if (typeof issuedJwt === 'string' && issuedJwt.trim()) {
                setBackendSessionToken(issuedJwt);
              }
              setRole(serverRole);
              if (synced?.user) {
                setUserProfile((prev) => ({
                  uid: String(synced.user?.uid || restoredUser?.uid || ''),
                  email: synced.user?.email ?? restoredUser?.email ?? null,
                  email_verified: Boolean(synced.user?.email_verified ?? true),
                  first_name: String(synced.user?.first_name || prev?.first_name || 'Usuário'),
                  last_name: String(synced.user?.last_name || prev?.last_name || ''),
                  display_name: String(
                    synced.user?.display_name || restoredUser?.displayName || 'Usuário'
                  ),
                  picture: String(
                    synced.user?.picture ||
                      restoredUser?.photoURL ||
                      getArtistPhoto(restoredUser?.displayName || 'Usuário')
                  ),
                  role: serverRole,
                  cooperative_status: synced.user?.cooperative_status ?? 'ativo',
                }));
              }
            } catch {
              if (active) {
                setBackendSessionToken(null);
                localStorage.removeItem('potengi_current_user');
                setUser(null);
                setRole(null);
                setUserProfile(null);
              }
            }
          } else if (import.meta.env.DEV && isDevUid && restoredUser) {
            if (useDjango) {
              await syncUserWithBackend(restoredUser).catch(() => {
                // Mantém perfil dev local se servidor Django estiver desligado
              });
            }
          } else if (active && !useDjango && restoredUser) {
            // Modo standalone puramente local mantém sessão restaurada
          } else if (active) {
            setBackendSessionToken(null);
            localStorage.removeItem('potengi_current_user');
            setUser(null);
            setRole(null);
            setUserProfile(null);
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      },
      (authError) => {
        console.error('Erro ao observar estado de autenticação:', authError);
        if (active) {
          setLoading(false);
        }
      }
    );

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, [syncUserWithBackend, useDjango]);

  const signInWithGoogle = useCallback(
    async (onStageChange?: (stage: AuthSignInStage) => void): Promise<AuthUser> => {
      onStageChange?.('popup');
      const googleUser = await googleOAuthLogin();
      onStageChange?.('verifying');
      await syncUserWithBackend(googleUser);
      onStageChange?.('completed');
      return googleUser;
    },
    [syncUserWithBackend]
  );

  const signInWithGoogleRedirect = useCallback(async () => {
    await loginWithGoogleRedirect();
  }, []);

  const loginAsRole = useCallback(
    (targetRole: UserRole) => {
      if (!import.meta.env.DEV) {
        return;
      }
      if (!targetRole) {
        setBackendSessionToken(null);
        localStorage.removeItem('potengi_current_user');
        setUser(null);
        setRole(null);
        setUserProfile(null);
        setLoading(false);
        return;
      }

      const normalizedRole = normalizeUserRole(targetRole);
      let email = 'visitante@potengi.org';
      let displayName = 'Visitante';
      if (normalizedRole === 'aprendiz') {
        email = 'laura@potengi.org';
        displayName = 'Dona Laura (Aprendiz Artesã)';
      } else if (normalizedRole === 'aprendiz_gestor') {
        email = 'carlos@potengi.org';
        displayName = 'Carlos (Aprendiz de Gestão)';
      } else if (normalizedRole === 'produtor') {
        email = 'maria@potengi.org';
        displayName = 'Maria Artesã';
      } else if (normalizedRole === 'gestor') {
        email = 'ana@potengi.org';
        displayName = 'Ana Gestora';
      } else if (normalizedRole === 'adm') {
        email = 'admin@potengi.org';
        displayName = 'Administrador Geral';
      }

      const nameParts = displayName.split(/\s+/);
      const firstName = nameParts[0] || 'Usuário';
      const lastName = nameParts.slice(1).join(' ') || '';
      const picture = getArtistPhoto(displayName);

      const mockProfile: UserProfile = {
        uid: `dev_${normalizedRole}`,
        email,
        email_verified: true,
        first_name: firstName,
        last_name: lastName,
        display_name: displayName,
        picture,
        role: normalizedRole,
        cooperative_status:
          normalizedRole === 'aprendiz' || normalizedRole === 'aprendiz_gestor'
            ? 'treinamento'
            : 'ativo',
      };

      const mockUser: AuthUser = {
        uid: mockProfile.uid,
        email,
        displayName,
        photoURL: picture,
        emailVerified: true,
        isAnonymous: false,
      };

      setBackendSessionToken(null);
      setUser(mockUser);
      setRole(normalizedRole);
      setUserProfile(mockProfile);
      setLoading(false);

      localStorage.setItem(
        'potengi_current_user',
        JSON.stringify({
          user: mockUser,
          role: normalizedRole,
          profile: mockProfile,
        })
      );

      if (useDjango) {
        void syncUserWithBackend(mockUser).catch(() => {
          // Mantém simulação local caso o servidor Django não esteja rodando
        });
      }
    },
    [syncUserWithBackend, useDjango]
  );

  const logout = useCallback(async () => {
    setBackendSessionToken(null);
    localStorage.removeItem('potengi_current_user');
    clearServiceWorkerApiCache();
    try {
      await logoutFromGoogle();
    } catch (error) {
      console.error('Erro ao encerrar sessão:', error);
    }
    setUser(null);
    setRole(null);
    setUserProfile(null);
  }, []);

  const resolveActiveIdToken = useCallback(async () => {
    const activeDjangoJwt = getBackendSessionToken();
    if (activeDjangoJwt) {
      return activeDjangoJwt;
    }
    if (auth.currentUser?.getIdToken) {
      return await auth.currentUser.getIdToken();
    }
    if (auth.currentUser?.idToken) {
      return auth.currentUser.idToken;
    }
    if (user?.getIdToken) {
      return await user.getIdToken();
    }
    if (import.meta.env.DEV && userProfile?.uid?.startsWith('dev_')) {
      return userProfile.uid;
    }
    return null;
  }, [user, userProfile]);

  const contextValue = useMemo(
    () => ({
      role,
      user,
      userProfile,
      loading,
      isLoading: loading,
      signInWithGoogle,
      loginWithGoogle: signInWithGoogle,
      signInWithGoogleRedirect,
      logout,
      getIdToken: resolveActiveIdToken,
      setRole,
      loginAsRole,
    }),
    [
      role,
      user,
      userProfile,
      loading,
      signInWithGoogle,
      signInWithGoogleRedirect,
      logout,
      resolveActiveIdToken,
      loginAsRole,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
