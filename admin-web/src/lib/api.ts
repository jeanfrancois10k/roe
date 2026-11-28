const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.'));

// Permet de changer l'URL du backend à la volée (sans rebuild) via la console :
//   localStorage.setItem('roe_api_base_url', 'https://votre-backend');
//   location.reload();
export function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const override = localStorage.getItem('roe_api_base_url');
    if (override && override.trim()) {
      return override.trim();
    }
  }
  const rawBaseUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    (!isLocalhost && typeof window !== 'undefined'
      ? 'https://roe-bolet-backend-v2.fly.dev'
      : 'http://localhost:4000');
  return rawBaseUrl.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

const API_BASE_URL = resolveApiBaseUrl();

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('roe_access_token') : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err: any) {
    throw new Error(
      'Impossible de contacter le serveur API (' +
        API_BASE_URL +
        '). Vérifiez votre connexion ou l’état du backend. Détail: ' +
        (err?.message || String(err)),
    );
  }

  const isLoginEndpoint = endpoint.includes('/auth/login') || endpoint.includes('/auth/vendor-pin');

  if (response.status === 401 && !isLoginEndpoint) {
    if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('roe_access_token');
      localStorage.removeItem('roe_user');
      window.location.href = '/login';
    }
    throw new Error('Session expirée. Veuillez vous reconnecter.');
  }

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Une erreur est survenue';
    throw new Error(errorMsg);
  }

  return data;
}

export const api = {
  get: <T = any>(url: string) => apiRequest<T>(url, { method: 'GET' }),
  post: <T = any>(url: string, body?: any) =>
    apiRequest<T>(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T = any>(url: string, body?: any) =>
    apiRequest<T>(url, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: <T = any>(url: string) => apiRequest<T>(url, { method: 'DELETE' }),
};
