/**
 * Provedor leve de Autenticação Google OAuth 2.0 (OIDC ID Token) integrado ao Django SimpleJWT.
 *
 * Substitui o SDK pesado do Firebase (~158 KB) por OAuth 2.0 padrão web validado
 * criptograficamente no backend Django via `google-auth`, eliminando chamadas externas
 * desnecessárias no carregamento inicial e mantendo 100% de compatibilidade com os fluxos da UI.
 */

export interface AuthProviderInfo {
  providerId: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  providerData?: AuthProviderInfo[];
  idToken?: string;
  getIdToken?: (forceRefresh?: boolean) => Promise<string>;
}

type AuthStateListener = (user: AuthUser | null) => void;

const GOOGLE_OAUTH_NONCE_KEY = 'potengi_google_oauth_nonce';
const GOOGLE_SESSION_KEY = 'potengi_google_identity_v1';

const rawGoogleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const isGoogleAuthConfigured = Boolean(rawGoogleClientId.length > 10);
export const isFirebaseConfigured = isGoogleAuthConfigured;

const listeners = new Set<AuthStateListener>();

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join('')
    );
    return JSON.parse(jsonPayload) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildAuthUserFromIdToken(idToken: string): AuthUser {
  const claims = decodeJwtPayload(idToken);
  if (!claims) {
    const err = new Error('Token Google inválido.') as Error & { code?: string };
    err.code = 'auth/session-rejected';
    throw err;
  }

  const expectedNonce = sessionStorage.getItem(GOOGLE_OAUTH_NONCE_KEY);
  if (expectedNonce && claims.nonce && claims.nonce !== expectedNonce) {
    sessionStorage.removeItem(GOOGLE_OAUTH_NONCE_KEY);
    const err = new Error('Falha de verificação de segurança (nonce) na sessão Google.') as Error & {
      code?: string;
    };
    err.code = 'auth/session-rejected';
    throw err;
  }
  sessionStorage.removeItem(GOOGLE_OAUTH_NONCE_KEY);

  const uid = String(claims.sub || claims.user_id || '');
  const email = typeof claims.email === 'string' ? claims.email : null;
  const displayName =
    typeof claims.name === 'string'
      ? claims.name
      : [claims.given_name, claims.family_name].filter(Boolean).join(' ') || email;
  const photoURL = typeof claims.picture === 'string' ? claims.picture : null;
  const emailVerified = Boolean(claims.email_verified);

  const authUser: AuthUser = {
    uid,
    email,
    displayName: displayName || null,
    photoURL,
    emailVerified,
    isAnonymous: false,
    idToken,
    providerData: [
      {
        providerId: 'google.com',
        displayName: displayName || null,
        email,
        photoURL,
      },
    ],
    getIdToken: async () => idToken,
  };
  return authUser;
}

function loadPersistedGoogleUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(GOOGLE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (!parsed?.uid) return null;
    if (parsed.idToken) {
      const claims = decodeJwtPayload(parsed.idToken);
      const exp = typeof claims?.exp === 'number' ? claims.exp * 1000 : 0;
      if (exp > 0 && exp < Date.now()) {
        sessionStorage.removeItem(GOOGLE_SESSION_KEY);
        return null;
      }
      parsed.getIdToken = async () => parsed.idToken || '';
    }
    return parsed;
  } catch {
    return null;
  }
}

function savePersistedGoogleUser(user: AuthUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      sessionStorage.removeItem(GOOGLE_SESSION_KEY);
    } else {
      const { getIdToken: _ignored, ...serializable } = user;
      void _ignored;
      sessionStorage.setItem(GOOGLE_SESSION_KEY, JSON.stringify(serializable));
    }
  } catch {
    // Ignora restrições de sessionStorage
  }
}

export const firebaseApp = { name: 'potengi-google-oauth' };

export const auth: {
  app: typeof firebaseApp;
  currentUser: AuthUser | null;
} = {
  app: firebaseApp,
  currentUser: loadPersistedGoogleUser(),
};

export const googleProvider = { providerId: 'google.com' };

function notifyListeners(user: AuthUser | null): void {
  auth.currentUser = user;
  savePersistedGoogleUser(user);
  for (const listener of listeners) {
    try {
      listener(user);
    } catch (err) {
      console.error('Erro em listener de autenticação:', err);
    }
  }
}

export function subscribeAuthState(
  onNext: AuthStateListener,
  onError?: (err: Error) => void
): () => void {
  listeners.add(onNext);
  queueMicrotask(() => {
    try {
      if (listeners.has(onNext)) {
        onNext(auth.currentUser);
      }
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  });
  return () => {
    listeners.delete(onNext);
  };
}

function generateNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

function buildGoogleAuthorizeUrl(): string {
  if (!isGoogleAuthConfigured) {
    const err = new Error('VITE_GOOGLE_CLIENT_ID não configurado.') as Error & { code?: string };
    err.code = 'auth/operation-not-allowed';
    throw err;
  }

  const nonce = generateNonce();
  try {
    sessionStorage.setItem(GOOGLE_OAUTH_NONCE_KEY, nonce);
  } catch {
    // Ignora erro de sessionStorage
  }

  const redirectUri = `${window.location.origin}/login`;
  const params = new URLSearchParams({
    client_id: rawGoogleClientId,
    redirect_uri: redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    nonce,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function loginWithGoogle(): Promise<AuthUser> {
  const authorizeUrl = buildGoogleAuthorizeUrl();
  const width = 520;
  const height = 640;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

  const popup = window.open(
    authorizeUrl,
    'potengi_google_oauth',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    const blockedError = new Error('Pop-up bloqueado pelo navegador.') as Error & { code?: string };
    blockedError.code = 'auth/popup-blocked';
    throw blockedError;
  }

  return new Promise<AuthUser>((resolve, reject) => {
    const intervalId = window.setInterval(() => {
      if (popup.closed) {
        window.clearInterval(intervalId);
        const closedErr = new Error('Janela de login fechada pelo usuário.') as Error & {
          code?: string;
        };
        closedErr.code = 'auth/popup-closed-by-user';
        reject(closedErr);
        return;
      }

      try {
        if (popup.location.origin !== window.location.origin) {
          return;
        }
        const hash = popup.location.hash.startsWith('#')
          ? popup.location.hash.slice(1)
          : popup.location.hash;
        const search = popup.location.search.startsWith('?')
          ? popup.location.search.slice(1)
          : popup.location.search;
        const params = new URLSearchParams(hash || search);
        const idToken = params.get('id_token');
        const oauthError = params.get('error');

        if (idToken) {
          window.clearInterval(intervalId);
          popup.close();
          const user = buildAuthUserFromIdToken(idToken);
          notifyListeners(user);
          resolve(user);
        } else if (oauthError) {
          window.clearInterval(intervalId);
          popup.close();
          const err = new Error(`Erro OAuth Google: ${oauthError}`) as Error & { code?: string };
          err.code =
            oauthError === 'access_denied'
              ? 'auth/popup-closed-by-user'
              : 'auth/unauthorized-domain';
          reject(err);
        }
      } catch {
        // Cross-origin enquanto o usuário está em accounts.google.com — esperado
      }
    }, 250);
  });
}

export async function loginWithGoogleRedirect(): Promise<void> {
  const authorizeUrl = buildGoogleAuthorizeUrl();
  window.location.assign(authorizeUrl);
}

export async function consumeGoogleRedirectResult(): Promise<AuthUser | null> {
  if (typeof window === 'undefined') return null;
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : '';
  if (!rawHash || !rawHash.includes('id_token=')) {
    return null;
  }

  const params = new URLSearchParams(rawHash);
  const idToken = params.get('id_token');
  if (!idToken) return null;

  window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
  const user = buildAuthUserFromIdToken(idToken);
  notifyListeners(user);
  return user;
}

export async function logoutFromGoogle(): Promise<void> {
  sessionStorage.removeItem(GOOGLE_OAUTH_NONCE_KEY);
  notifyListeners(null);
}

export function getFriendlyGoogleAuthErrorMessage(
  error: unknown,
  language: 'pt' | 'en' = 'pt'
): string {
  const code = (error as { code?: string } | null)?.code;
  const isPt = language === 'pt';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return isPt
        ? 'A janela de login do Google foi fechada antes de concluir. Toque em "Entrar com Google" para tentar novamente.'
        : 'The Google sign-in window was closed before finishing. Tap "Sign in with Google" to try again.';
    case 'auth/popup-blocked':
      return isPt
        ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.'
        : 'Your browser blocked the Google window. Please allow pop-ups for this site and try again.';
    case 'auth/network-request-failed':
      return isPt
        ? 'Não foi possível conectar. Verifique sua internet e tente novamente mais tarde.'
        : 'Could not connect. Please check your internet connection and try again later.';
    case 'auth/too-many-requests':
      return isPt
        ? 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.'
        : 'Too many attempts in a row. Please wait a moment and try again.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
      return isPt
        ? 'O acesso com Google precisa ser configurado (VITE_GOOGLE_CLIENT_ID) ou liberado para este domínio. Procure a equipe da associação.'
        : 'Google sign-in needs configuration (VITE_GOOGLE_CLIENT_ID) or domain authorization. Please contact the association team.';
    case 'auth/account-exists-with-different-credential':
    case 'auth/user-disabled':
      return isPt
        ? 'Não foi possível usar esta conta Google no momento. Procure a equipe da associação para conferir seu cadastro.'
        : 'This Google account cannot be used right now. Please contact the association team to verify your account.';
    case 'auth/session-rejected':
      return isPt
        ? 'Não foi possível validar sua sessão Google com segurança. Tente entrar novamente.'
        : 'Could not securely validate your Google session. Please sign in again.';
    default:
      return isPt
        ? 'Não foi possível conectar. Tente novamente mais tarde.'
        : 'Could not connect. Please try again later.';
  }
}
