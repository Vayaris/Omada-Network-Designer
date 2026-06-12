export type ProductFamily = 'router' | 'switch' | 'access_point' | 'gpon' | 'controller' | 'accessory';

export interface Product {
  id: number;
  reference: string;
  name: string;
  family: ProductFamily;
  category: string;
  subcategory?: string | null;
  description: string;
  indicative_price?: number | null;
  release_date?: string | null;
  status: string;
  specs: Record<string, unknown>;
}

export interface Equivalence {
  id: number;
  tier: 'direct' | 'superior' | 'economic';
  rationale: string;
  omada_product: Product;
}

export interface CompetitorMatch {
  id: number;
  brand: string;
  reference: string;
  description: string;
  specs: Record<string, unknown>;
  equivalences: Equivalence[];
}

export interface TopologyNode {
  id: string;
  role: 'internet' | 'wan' | 'router' | 'core' | 'distribution' | 'access' | 'ap' | 'client' | 'controller' | 'gpon';
  product_id?: number | null;
  label: string;
  x?: number | null;
  y?: number | null;
  metadata: Record<string, unknown>;
}

export interface TopologyLink {
  id: string;
  source: string;
  target: string;
  type: 'copper_1g' | 'copper_2_5g' | 'copper_10g' | 'fiber_1g' | 'fiber_10g' | 'fiber_25g';
  label?: string | null;
  source_port?: string | null;
  target_port?: string | null;
  speed_mbps?: number | null;
  medium?: 'copper' | 'fiber' | null;
  compatibility?: 'ok' | 'warning' | 'incompatible' | 'forced' | null;
  warnings?: string[];
  manual?: boolean;
}

export interface TopologyGraph {
  nodes: TopologyNode[];
  links: TopologyLink[];
}

export interface PoeResult {
  required_watts: number;
  available_watts: number;
  remaining_watts: number;
  margin_percent: number;
  status: 'ok' | 'warning' | 'over_budget';
  lines: Array<{ product_id: number; reference: string; quantity: number; watts_each: number; watts_total: number }>;
  recommended_switches: Product[];
}

export interface BomResult {
  topology_id?: number | null;
  total_price?: number | null;
  lines: Array<{ product_id?: number | null; reference: string; description: string; quantity: number; unit_price?: number | null; total_price?: number | null }>;
}
