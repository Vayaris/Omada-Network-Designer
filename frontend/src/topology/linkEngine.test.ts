import { describe, expect, it } from 'vitest';
import { forcedLink, recommendLink } from './linkEngine';
import type { Product, TopologyNode } from '../types';

function product(reference: string, family: Product['family'], portProfiles: unknown[]): Product {
  return {
    id: Math.floor(Math.random() * 100000),
    reference,
    name: reference,
    family,
    category: '',
    description: '',
    status: 'active',
    specs: { port_profiles: portProfiles },
  };
}

function node(id: string, role: TopologyNode['role'], productId?: number): TopologyNode {
  return { id, role, product_id: productId, label: id, metadata: {} };
}

describe('linkEngine', () => {
  it('downgrades ER605 to SG3428X-M2 to copper 1G', () => {
    const er605 = product('ER605', 'router', [
      { id: 'wan-rj45-1g', label: 'WAN RJ45 1G', count: 1, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['wan'] },
      { id: 'lan-rj45-1g', label: 'LAN RJ45 1G', count: 4, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['lan', 'wan_lan'] },
    ]);
    const sg3428xm2 = product('SG3428X-M2', 'switch', [
      { id: 'downlink-rj45-2-5g', label: '24x RJ45 2.5G', count: 24, medium: 'copper', connector: 'rj45', speed_mbps: 2500, roles: ['lan', 'downlink', 'access'] },
      { id: 'uplink-sfp-plus-10g', label: '4x SFP+ 10G', count: 4, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['lan', 'uplink'] },
    ]);

    const option = recommendLink({ node: node('router', 'router', er605.id), product: er605 }, { node: node('switch', 'distribution', sg3428xm2.id), product: sg3428xm2 });

    expect(option?.type).toBe('copper_1g');
    expect(option?.sourcePort.id).toBe('lan-rj45-1g');
    expect(option?.targetPort.id).toBe('downlink-rj45-2-5g');
    expect(option?.label).toContain('limité par ER605');
  });

  it('uses 10G fiber when both endpoints have SFP+', () => {
    const er8411 = product('ER8411', 'router', [
      { id: 'lan-sfp-plus-10g', label: 'WAN/LAN SFP+ 10G', count: 1, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['lan', 'wan_lan', 'uplink'] },
      { id: 'lan-rj45-1g', label: 'LAN RJ45 1G', count: 8, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['lan'] },
    ]);
    const campus = product('SG5428XMPP', 'switch', [
      { id: 'downlink-rj45-1g-poepp', label: '24x RJ45 1G PoE++', count: 24, medium: 'copper', connector: 'rj45', speed_mbps: 1000, roles: ['lan', 'downlink', 'access', 'poe_out'], poe: 'poe++' },
      { id: 'uplink-sfp-plus-10g', label: '4x SFP+ 10G', count: 4, medium: 'fiber', connector: 'sfp+', speed_mbps: 10000, roles: ['lan', 'uplink'] },
    ]);

    const option = recommendLink({ node: node('router', 'router', er8411.id), product: er8411 }, { node: node('core', 'core', campus.id), product: campus });

    expect(option?.type).toBe('fiber_10g');
    expect(option?.sourcePort.connector).toBe('sfp+');
    expect(option?.targetPort.connector).toBe('sfp+');
  });

  it('limits a 2.5G AP on a 10G copper switch port to copper 2.5G', () => {
    const switch10g = product('SX3832MPP', 'switch', [
      { id: 'downlink-rj45-10g-poepp', label: '24x RJ45 10G PoE++', count: 24, medium: 'copper', connector: 'rj45', speed_mbps: 10000, roles: ['lan', 'downlink', 'access', 'poe_out'], poe: 'poe++' },
    ]);
    const eap772 = product('EAP772', 'access_point', [
      { id: 'eth-2-5g', label: 'Port Ethernet 2.5G', count: 1, medium: 'copper', connector: 'rj45', speed_mbps: 2500, roles: ['lan', 'uplink', 'poe_in'] },
    ]);

    const option = recommendLink({ node: node('switch', 'access', switch10g.id), product: switch10g }, { node: node('ap', 'ap', eap772.id), product: eap772 });

    expect(option?.type).toBe('copper_2_5g');
    expect(option?.label).toContain('limité par EAP772');
  });

  it('creates a forced link without port compatibility', () => {
    const link = forcedLink('forced-1', 'a', 'b', 'fiber_10g');

    expect(link.type).toBe('fiber_10g');
    expect(link.compatibility).toBe('forced');
    expect(link.label).toBe('Fibre 10G · forcé');
    expect(link.warnings?.[0]).toContain('compatibilité physique non validée');
  });
});
