import type { Product, TopologyLink, TopologyNode } from '../types';

export type PortMedium = 'copper' | 'fiber';
export type PortConnector = 'rj45' | 'sfp' | 'sfp+' | 'sfp28';
export type PortRole = 'wan' | 'lan' | 'wan_lan' | 'uplink' | 'downlink' | 'access' | 'poe_in' | 'poe_out' | 'management';
export type PoeMode = 'poe' | 'poe+' | 'poe++';

export interface ProductPortProfile {
  id: string;
  label: string;
  count: number;
  medium: PortMedium;
  connector: PortConnector;
  speed_mbps: number;
  roles: PortRole[];
  poe?: PoeMode;
  notes?: string;
}

export interface LinkEndpoint {
  node: TopologyNode;
  product?: Product;
}

export interface LinkOption {
  id: string;
  type: TopologyLink['type'];
  label: string;
  sourcePort: ProductPortProfile;
  targetPort: ProductPortProfile;
  speed_mbps: number;
  medium: PortMedium;
  compatibility: 'ok' | 'warning';
  warnings: string[];
  score: number;
}

export const linkTypeLabel: Record<TopologyLink['type'], string> = {
  copper_1g: 'Cuivre 1G',
  copper_2_5g: 'Cuivre 2.5G',
  copper_10g: 'Cuivre 10G',
  fiber_1g: 'Fibre 1G',
  fiber_10g: 'Fibre 10G',
  fiber_25g: 'Fibre 25G',
};

function specString(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function specNumber(value: unknown) {
  return typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) || 0 : 0;
}

function speedFromString(value: unknown) {
  const text = specString(value).toLowerCase().replace(',', '.');
  if (text.includes('25g')) return 25000;
  if (text.includes('10g')) return 10000;
  if (text.includes('2.5g') || text.includes('2,5g')) return 2500;
  if (text.includes('5g')) return 5000;
  if (text.includes('100m')) return 100;
  return 1000;
}

function speedLabel(speed: number) {
  if (speed >= 25000) return '25G';
  if (speed >= 10000) return '10G';
  if (speed >= 5000) return '5G';
  if (speed >= 2500) return '2.5G';
  if (speed >= 1000) return '1G';
  return `${speed}M`;
}

function typeFor(medium: PortMedium, speed: number): TopologyLink['type'] {
  if (medium === 'fiber') {
    if (speed >= 25000) return 'fiber_25g';
    if (speed >= 10000) return 'fiber_10g';
    return 'fiber_1g';
  }
  if (speed >= 10000) return 'copper_10g';
  if (speed >= 2500) return 'copper_2_5g';
  return 'copper_1g';
}

function speedForType(type: TopologyLink['type']) {
  if (type.endsWith('25g')) return 25000;
  if (type.endsWith('10g')) return 10000;
  if (type.endsWith('2_5g')) return 2500;
  return 1000;
}

function labelForType(type: TopologyLink['type']) {
  return linkTypeLabel[type];
}

function normalizeRoles(value: unknown): PortRole[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is PortRole => typeof item === 'string');
}

function normalizePort(raw: unknown): ProductPortProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const medium = record.medium === 'fiber' ? 'fiber' : record.medium === 'copper' ? 'copper' : null;
  const connectorText = specString(record.connector).toLowerCase();
  const connector = connectorText === 'sfp28' || connectorText === 'sfp+' || connectorText === 'sfp' || connectorText === 'rj45' ? connectorText : null;
  const speed = specNumber(record.speed_mbps);
  if (!medium || !connector || speed <= 0) return null;
  const id = specString(record.id) || `${connector}-${speed}`;
  return {
    id,
    label: specString(record.label) || `${connector.toUpperCase()} ${speedLabel(speed)}`,
    count: Math.max(1, Math.round(specNumber(record.count) || 1)),
    medium,
    connector,
    speed_mbps: speed,
    roles: normalizeRoles(record.roles),
    poe: record.poe === 'poe++' || record.poe === 'poe+' || record.poe === 'poe' ? record.poe : undefined,
    notes: specString(record.notes) || undefined,
  };
}

function fallbackPorts(product: Product): ProductPortProfile[] {
  const s = product.specs;
  if (product.family === 'router') {
    const ports: ProductPortProfile[] = [];
    const sfpPlus = specNumber(s.sfp_plus_ports);
    const sfp = specNumber(s.sfp_ports);
    const wanPorts = specNumber(s.wan_ports);
    const lanPorts = specNumber(s.lan_ports);
    const wanSpeed = speedFromString(s.wan_speed);
    if (sfpPlus) ports.push({ id: 'sfp-plus-10g', label: 'SFP+ 10G', count: sfpPlus, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['wan', 'lan', 'uplink'] });
    if (sfp) ports.push({ id: 'sfp-1g', label: 'SFP 1G', count: sfp, medium: 'fiber', connector: 'sfp', speed_mbps: 1000, roles: ['wan', 'lan', 'uplink'] });
    if (wanPorts) ports.push({ id: `wan-rj45-${wanSpeed}`, label: `WAN RJ45 ${speedLabel(wanSpeed)}`, count: wanPorts, medium: 'copper', connector: 'rj45', speed_mbps: wanSpeed, roles: ['wan', 'wan_lan'] });
    if (lanPorts) ports.push({ id: 'lan-rj45-1g', label: 'LAN RJ45 1G', count: lanPorts, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['lan', 'wan_lan'] });
    return ports;
  }
  if (product.family === 'switch') {
    const downlinkSpeed = speedFromString(s.downlink_speed);
    const ports = specNumber(s.ports);
    const sfpPlus = specNumber(s.sfp_plus_ports);
    const sfp = specNumber(s.sfp_ports);
    const poe = s.poe_plus_plus ? 'poe++' : s.poe_plus ? 'poe+' : s.poe ? 'poe' : undefined;
    const profiles: ProductPortProfile[] = [];
    if (ports) profiles.push({ id: `rj45-${downlinkSpeed}`, label: `RJ45 ${speedLabel(downlinkSpeed)}`, count: ports, medium: 'copper', connector: 'rj45', speed_mbps: downlinkSpeed, roles: ['lan', 'downlink', 'access'], poe: poe as PoeMode | undefined });
    if (sfp) profiles.push({ id: 'sfp-1g', label: 'SFP 1G', count: sfp, medium: 'fiber', connector: 'sfp', speed_mbps: 1000, roles: ['lan', 'uplink'] });
    if (sfpPlus) profiles.push({ id: 'sfp-plus-10g', label: 'SFP+ 10G', count: sfpPlus, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['lan', 'uplink'] });
    return profiles;
  }
  if (product.family === 'access_point') {
    const speed = speedFromString(s.network_port);
    return [{ id: `eth-${speed}`, label: `Port Ethernet ${speedLabel(speed)}`, count: 1, medium: 'copper', connector: 'rj45', speed_mbps: speed, roles: ['lan', 'uplink', 'poe_in'] }];
  }
  return [{ id: 'rj45-1g', label: 'RJ45 1G', count: 1, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['lan'] }];
}

export function portProfilesFor(endpoint: LinkEndpoint): ProductPortProfile[] {
  if (!endpoint.product) {
    if (endpoint.node.role === 'internet' || endpoint.node.role === 'wan') {
      return [
        { id: 'wan-rj45-10g', label: 'WAN opérateur RJ45 10G', count: 1, medium: 'copper', connector: 'rj45', speed_mbps: 10000, roles: ['wan'] },
        { id: 'wan-sfp-plus-10g', label: 'WAN opérateur SFP+ 10G', count: 1, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['wan'] },
      ];
    }
    return [];
  }
  const rawProfiles = endpoint.product.specs.port_profiles;
  if (Array.isArray(rawProfiles)) {
    const profiles = rawProfiles.map(normalizePort).filter((profile): profile is ProductPortProfile => Boolean(profile));
    if (profiles.length > 0) return profiles;
  }
  return fallbackPorts(endpoint.product);
}

function connectorCompatible(source: ProductPortProfile, target: ProductPortProfile) {
  if (source.medium !== target.medium) return false;
  if (source.medium === 'copper') return source.connector === 'rj45' && target.connector === 'rj45';
  return source.connector.startsWith('sfp') && target.connector.startsWith('sfp');
}

function roleScore(port: ProductPortProfile, endpoint: LinkEndpoint, other: LinkEndpoint) {
  const roles = new Set(port.roles);
  let score = 0;
  if (endpoint.node.role === 'router' && ['core', 'distribution', 'access', 'gpon', 'controller'].includes(other.node.role)) {
    if (roles.has('lan') || roles.has('wan_lan')) score += 45;
    if (roles.has('uplink')) score += 25;
    if (roles.has('wan') && !roles.has('lan') && !roles.has('wan_lan')) score -= 30;
  }
  if (endpoint.node.role === 'router' && other.node.role === 'wan') {
    if (roles.has('wan') || roles.has('wan_lan')) score += 45;
  }
  if (['core', 'distribution', 'access'].includes(endpoint.node.role) && ['core', 'distribution', 'access', 'router', 'gpon', 'controller'].includes(other.node.role)) {
    if (roles.has('uplink')) score += 35;
    if (roles.has('lan')) score += 20;
  }
  if (['core', 'distribution', 'access'].includes(endpoint.node.role) && ['ap', 'client'].includes(other.node.role)) {
    if (roles.has('downlink') || roles.has('access')) score += 45;
    if (roles.has('poe_out')) score += 15;
  }
  if (endpoint.node.role === 'ap') {
    if (roles.has('uplink') || roles.has('poe_in')) score += 45;
  }
  if (endpoint.node.role === 'wan') {
    if (roles.has('wan')) score += 35;
  }
  return score;
}

function productName(endpoint: LinkEndpoint) {
  return endpoint.product?.reference ?? endpoint.node.label;
}

function buildWarnings(source: LinkEndpoint, target: LinkEndpoint, sourcePort: ProductPortProfile, targetPort: ProductPortProfile, speed: number) {
  const warnings: string[] = [];
  if (sourcePort.speed_mbps !== targetPort.speed_mbps) {
    const limiter = sourcePort.speed_mbps < targetPort.speed_mbps ? productName(source) : productName(target);
    warnings.push(`Débit limité par ${limiter} (${speedLabel(speed)})`);
  }
  const targetNeedsPoe = target.node.role === 'ap' && Boolean(target.product?.specs.poe || target.product?.specs.poe_plus || target.product?.specs.poe_plus_plus);
  const sourceProvidesPoe = Boolean(sourcePort.poe || sourcePort.roles.includes('poe_out'));
  if (targetNeedsPoe && !sourceProvidesPoe) warnings.push(`${productName(source)} ne fournit pas de PoE sur ce port`);
  return warnings;
}

export function getCompatibleLinkOptions(source: LinkEndpoint, target: LinkEndpoint): LinkOption[] {
  const sourcePorts = portProfilesFor(source);
  const targetPorts = portProfilesFor(target);
  const options: LinkOption[] = [];

  for (const sourcePort of sourcePorts) {
    for (const targetPort of targetPorts) {
      if (!connectorCompatible(sourcePort, targetPort)) continue;
      const speed = Math.min(sourcePort.speed_mbps, targetPort.speed_mbps);
      if (speed <= 0) continue;
      const medium = sourcePort.medium;
      const type = typeFor(medium, speed);
      const warnings = buildWarnings(source, target, sourcePort, targetPort, speed);
      const switchToSwitch = ['core', 'distribution', 'access'].includes(source.node.role) && ['core', 'distribution', 'access'].includes(target.node.role);
      const fiberBonus = switchToSwitch && medium === 'fiber' ? 500 : 0;
      const score = speed + fiberBonus + roleScore(sourcePort, source, target) + roleScore(targetPort, target, source) - warnings.length * 80;
      const limiter = warnings.find((warning) => warning.startsWith('Débit limité par '))?.replace('Débit limité par ', '').replace(/\s+\(.+\)$/, '');
      const label = limiter ? `${labelForType(type)} · limité par ${limiter}` : labelForType(type);
      options.push({
        id: `${sourcePort.id}--${targetPort.id}--${type}`,
        type,
        label,
        sourcePort,
        targetPort,
        speed_mbps: speed,
        medium,
        compatibility: warnings.length ? 'warning' : 'ok',
        warnings,
        score,
      });
    }
  }

  return options.sort((a, b) => b.score - a.score || b.speed_mbps - a.speed_mbps || a.label.localeCompare(b.label));
}

export function recommendLink(source: LinkEndpoint, target: LinkEndpoint): LinkOption | null {
  return getCompatibleLinkOptions(source, target)[0] ?? null;
}

export function applyLinkOption(link: Pick<TopologyLink, 'id' | 'source' | 'target'>, option: LinkOption, manual = false): TopologyLink {
  return {
    ...link,
    type: option.type,
    label: option.label,
    source_port: option.sourcePort.id,
    target_port: option.targetPort.id,
    speed_mbps: option.speed_mbps,
    medium: option.medium,
    compatibility: option.compatibility,
    warnings: option.warnings,
    manual,
  };
}

export function incompatibleLink(id: string, source: string, target: string, reason: string): TopologyLink {
  return {
    id,
    source,
    target,
    type: 'copper_1g',
    label: 'Liaison incompatible',
    compatibility: 'incompatible',
    warnings: [reason],
    manual: false,
  };
}

export function forcedLink(id: string, source: string, target: string, type: TopologyLink['type'] = 'copper_1g'): TopologyLink {
  return {
    id,
    source,
    target,
    type,
    label: `${linkTypeLabel[type]} · forcé`,
    source_port: null,
    target_port: null,
    speed_mbps: speedForType(type),
    medium: type.startsWith('fiber') ? 'fiber' : 'copper',
    compatibility: 'forced',
    warnings: ['Liaison forcée: compatibilité physique non validée.'],
    manual: true,
  };
}
