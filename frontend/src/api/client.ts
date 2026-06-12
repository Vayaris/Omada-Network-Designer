import type { BomResult, CompetitorMatch, PoeResult, Product, ProductFamily, TopologyGraph } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

let token = localStorage.getItem('omada_token') ?? '';

export function setToken(nextToken: string) {
  token = nextToken;
  localStorage.setItem('omada_token', nextToken);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Erreur API ${response.status}`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function login(email: string, password: string) {
  const payload = await request<{ access_token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setToken(payload.access_token);
}

export function listProducts(params: {
  q?: string;
  family?: ProductFamily | '';
  min_ports?: string;
  poe?: string;
  min_poe_budget?: string;
  min_sfp_plus?: string;
  wifi_standard?: string;
  mounting?: string;
}): Promise<Product[]> {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, value);
  });
  return request<Product[]>(`/products?${search.toString()}`);
}

export function createProduct(product: Partial<Product>): Promise<Product> {
  return request<Product>('/products', { method: 'POST', body: JSON.stringify(product) });
}

export function searchCompetitors(reference: string, brand?: string): Promise<CompetitorMatch[]> {
  const params = new URLSearchParams({ reference });
  if (brand) params.set('brand', brand);
  return request<CompetitorMatch[]>(`/competitors/search?${params.toString()}`);
}

export function calculatePoe(graph: TopologyGraph): Promise<PoeResult> {
  return request<PoeResult>('/tools/poe', { method: 'POST', body: JSON.stringify(graph) });
}

export function generateBom(graph: TopologyGraph): Promise<BomResult> {
  return request<BomResult>('/tools/bom', { method: 'POST', body: JSON.stringify(graph) });
}
