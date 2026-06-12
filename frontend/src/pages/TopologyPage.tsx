import { Alert, Box, Button, Card, CardContent, Chip, Divider, MenuItem, Stack, TextField, Typography } from '@mui/material';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, { Background, Connection, Controls, Edge, EdgeChange, Handle, Node, NodeChange, Position, type NodeProps, type ReactFlowInstance } from 'reactflow';
import { calculatePoe, generateBom, listProducts } from '../api/client';
import { applyLinkOption, forcedLink, getCompatibleLinkOptions, incompatibleLink, linkTypeLabel, recommendLink } from '../topology/linkEngine';
import type { BomResult, PoeResult, Product, ProductFamily, TopologyGraph, TopologyLink, TopologyNode } from '../types';

const roleOrder: TopologyNode['role'][] = ['internet', 'wan', 'router', 'core', 'distribution', 'access', 'gpon', 'controller', 'ap', 'client'];
const linkTypeChoices: Array<{ type: TopologyLink['type']; label: string }> = [
  { type: 'copper_1g', label: 'Cuivre 1G' },
  { type: 'copper_2_5g', label: 'Cuivre 2.5G' },
  { type: 'copper_10g', label: 'Cuivre 10G' },
  { type: 'fiber_1g', label: 'Fibre 1G' },
  { type: 'fiber_10g', label: 'Fibre 10G' },
  { type: 'fiber_25g', label: 'Fibre 25G' },
];

const yByRole: Record<TopologyNode['role'], number> = {
  internet: 0,
  wan: 88,
  router: 178,
  core: 342,
  distribution: 492,
  access: 630,
  gpon: 492,
  controller: 408,
  ap: 780,
  client: 780,
};
const layoutCenterX = 420;
const layerSpacingX = 280;

const familyLabels: Record<ProductFamily | 'all', string> = {
  all: 'Tous',
  router: 'Routeurs',
  switch: 'Switches',
  access_point: 'AP',
  gpon: 'GPON',
  controller: 'Contrôleurs',
  accessory: 'Accessoires',
};

function specString(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function getDesignerRole(product?: Product): TopologyNode['role'] {
  if (!product) return 'client';
  const explicit = specString(product.specs.designer_role) as TopologyNode['role'];
  if (explicit) return explicit;
  if (product.family === 'router') return 'router';
  if (product.family === 'access_point') return 'ap';
  if (product.family === 'gpon') return 'gpon';
  if (product.family === 'controller') return 'controller';
  if (product.family === 'switch') {
    const layer = specString(product.specs.network_layer);
    if (layer === 'core' || layer === 'distribution' || layer === 'access') return layer;
    const sub = `${product.subcategory ?? ''} ${product.description}`.toLowerCase();
    if (sub.includes('campus') || sub.includes('aggregation') || sub.includes('agrégation')) return 'core';
    if (sub.includes('access max') || sub.includes('access pro') || sub.includes('access plus')) return 'distribution';
    return 'access';
  }
  return 'client';
}

function labelFor(product?: Product, fallback = 'Internet') {
  if (!product) return fallback;
  const s = product.specs;
  if (product.family === 'switch') {
    const poe = s.poe_budget_w ? ` · ${s.poe_budget_w}W PoE` : '';
    return `${product.reference}\n${s.ports ?? '-'} ports · ${s.sfp_plus_ports ?? 0} SFP+${poe}`;
  }
  if (product.family === 'access_point') return `${product.reference}\n${s.wifi_standard ?? ''} ${s.wifi_rate ?? ''}\n${s.network_port ?? '1G'} · ${s.mounting ?? ''}`;
  if (product.family === 'router') return `${product.reference}\n${s.wan_speed ?? '1G'}`;
  if (product.family === 'gpon') return `${product.reference}\n${product.subcategory ?? 'GPON'}`;
  return product.reference;
}

function roleLabel(role: TopologyNode['role']) {
  const labels: Record<TopologyNode['role'], string> = {
    internet: 'Internet',
    wan: 'WAN',
    router: 'Routeur',
    core: 'Core',
    distribution: 'Distribution',
    access: 'Accès',
    gpon: 'GPON',
    controller: 'Contrôleur',
    ap: 'AP',
    client: 'Client',
  };
  return labels[role];
}

function roleColor(role: TopologyNode['role']) {
  const colors: Record<TopologyNode['role'], { border: string; bg: string; chip: string }> = {
    internet: { border: '#64748b', bg: '#ffffff', chip: '#e2e8f0' },
    wan: { border: '#64748b', bg: '#ffffff', chip: '#e2e8f0' },
    router: { border: '#005da8', bg: '#edf7ff', chip: '#bfe4ff' },
    core: { border: '#0f766e', bg: '#ecfdf5', chip: '#bbf7d0' },
    distribution: { border: '#2563eb', bg: '#eff6ff', chip: '#bfdbfe' },
    access: { border: '#7c3aed', bg: '#f5f3ff', chip: '#ddd6fe' },
    gpon: { border: '#b45309', bg: '#fffbeb', chip: '#fde68a' },
    controller: { border: '#475569', bg: '#f8fafc', chip: '#e2e8f0' },
    ap: { border: '#ea580c', bg: '#fff7ed', chip: '#fed7aa' },
    client: { border: '#64748b', bg: '#f8fafc', chip: '#e2e8f0' },
  };
  return colors[role];
}

type DesignerNodeData = {
  role: TopologyNode['role'];
  roleText: string;
  label: string;
  draftSource: boolean;
  selected: boolean;
  wanText?: string;
  lanText?: string;
};

const handleStyle = {
  width: 10,
  height: 10,
  background: '#0073c8',
  border: '2px solid #ffffff',
};

function NodeHandles() {
  return (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
      <Handle type="target" position={Position.Left} style={handleStyle} />
      <Handle type="source" position={Position.Right} style={handleStyle} />
    </>
  );
}

function DeviceNode({ data }: NodeProps<DesignerNodeData>) {
  const colors = roleColor(data.role);
  const border = data.draftSource ? '#f97316' : data.selected ? '#111827' : colors.border;
  return (
    <Box
      sx={{
        width: 220,
        minHeight: 74,
        border: `2px solid ${border}`,
        borderRadius: 4,
        background: colors.bg,
        color: '#172033',
        padding: 1.25,
        boxShadow: '0 16px 34px rgba(23,32,51,0.10)',
      }}
    >
      <NodeHandles />
      <Stack spacing={0.5}>
        <Chip size="small" label={data.roleText} sx={{ alignSelf: 'flex-start', bgcolor: colors.chip, height: 20, fontWeight: 800 }} />
        <Typography sx={{ whiteSpace: 'pre-line', fontWeight: 800, fontSize: 13, lineHeight: 1.18 }}>{data.label}</Typography>
      </Stack>
    </Box>
  );
}

function AnnotationNode({ data }: NodeProps<DesignerNodeData>) {
  return (
    <Box sx={{ px: 1.5, py: 0.5, color: '#475569', fontWeight: 900, letterSpacing: '0.08em' }}>
      <NodeHandles />
      {data.label}
    </Box>
  );
}

function InternetNode({ data }: NodeProps<DesignerNodeData>) {
  const stroke = data.draftSource ? '#f97316' : data.selected ? '#111827' : '#64748b';
  return (
    <Box sx={{ position: 'relative', width: 280, height: 140, color: '#172033', overflow: 'visible' }}>
      <NodeHandles />
      <svg viewBox="0 0 320 170" width="280" height="140" aria-label="Internet cloud" style={{ overflow: 'visible' }}>
        <path
          d="M86 129C52 129 29 109 29 82C29 59 49 41 76 39C91 17 122 10 151 18C173 24 190 40 198 60C207 56 218 55 229 57C259 62 283 85 283 113C283 143 256 158 220 158H86Z"
          fill={data.draftSource ? '#fff7ed' : '#ffffff'}
          stroke={stroke}
          strokeWidth="4"
        />
      </svg>
      <Typography sx={{ position: 'absolute', inset: '62px 0 auto', textAlign: 'center', fontWeight: 900 }}>Internet</Typography>
    </Box>
  );
}

function RouterNode({ data }: NodeProps<DesignerNodeData>) {
  const border = data.draftSource ? '#f97316' : data.selected ? '#111827' : '#005da8';
  return (
    <Box sx={{ position: 'relative', width: 230, minHeight: 92, pt: 1.8, pb: 1.8 }}>
      <Box
        sx={{
          position: 'absolute',
          top: -18,
          left: 16,
          right: 16,
          textAlign: 'center',
          color: '#005da8',
          fontWeight: 900,
          letterSpacing: '0.06em',
        }}
      >
        {data.wanText ?? 'WAN'}
      </Box>
      <Box
        sx={{
          border: `2px solid ${border}`,
          borderRadius: 4,
          background: '#edf7ff',
          color: '#172033',
          p: 1.4,
          boxShadow: '0 16px 34px rgba(23,32,51,0.10)',
          minHeight: 78,
        }}
      >
        <NodeHandles />
        <Stack spacing={0.5}>
          <Chip size="small" label="Routeur" sx={{ alignSelf: 'flex-start', bgcolor: '#bfe4ff', height: 20, fontWeight: 800 }} />
          <Typography sx={{ whiteSpace: 'pre-line', textAlign: 'center', fontWeight: 900, fontSize: 14, lineHeight: 1.15 }}>{data.label}</Typography>
        </Stack>
      </Box>
      <Box
        sx={{
          position: 'absolute',
          bottom: -18,
          left: 16,
          right: 16,
          textAlign: 'center',
          color: '#005da8',
          fontWeight: 900,
          letterSpacing: '0.06em',
        }}
      >
        {data.lanText ?? 'LAN'}
      </Box>
    </Box>
  );
}

function AccessPointNode({ data }: NodeProps<DesignerNodeData>) {
  const colors = roleColor(data.role);
  const border = data.draftSource ? '#f97316' : data.selected ? '#111827' : colors.border;
  return (
    <Box
      sx={{
        position: 'relative',
        width: 138,
        height: 138,
        borderRadius: '50%',
        border: `3px solid ${border}`,
        background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fff7ed 55%, #fed7aa 100%)',
        color: '#172033',
        boxShadow: '0 18px 40px rgba(234,88,12,0.16)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 1.5,
        textAlign: 'center',
      }}
    >
      <NodeHandles />
      <Stack spacing={0.5} alignItems="center">
        <Chip size="small" label="EAP" sx={{ bgcolor: colors.chip, height: 20, fontWeight: 900 }} />
        <Typography sx={{ whiteSpace: 'pre-line', fontWeight: 900, fontSize: 12.5, lineHeight: 1.12 }}>{data.label}</Typography>
      </Stack>
    </Box>
  );
}

const designerNodeTypes = {
  device: DeviceNode,
  annotation: AnnotationNode,
  internet: InternetNode,
  router: RouterNode,
  ap: AccessPointNode,
};

function nodeSizeForRole(role: TopologyNode['role']) {
  if (role === 'internet') return { width: 280, height: 140 };
  if (role === 'ap') return { width: 138, height: 138 };
  if (role === 'router') return { width: 230, height: 118 };
  return { width: 220, height: 74 };
}

function nextPosition(role: TopologyNode['role'], nodes: TopologyNode[]) {
  const sameLayer = nodes.filter((node) => node.role === role);
  const slot = sameLayer.length;
  const direction = slot % 2 === 0 ? 1 : -1;
  const distance = Math.ceil(slot / 2);
  return { x: layoutCenterX + direction * distance * layerSpacingX, y: yByRole[role] };
}

function positionNearParent(role: TopologyNode['role'], nodes: TopologyNode[], parent: TopologyNode) {
  const childSize = nodeSizeForRole(role);
  const parentSize = nodeSizeForRole(parent.role);
  const siblings = nodes.filter((node) => node.role === role && node.metadata.parent_id === parent.id);
  const slot = siblings.length;
  const direction = slot % 2 === 0 ? 1 : -1;
  const distance = Math.ceil(slot / 2);
  const offset = direction * distance * Math.max(childSize.width + 60, 210);
  const verticalGap = role === 'ap' || role === 'client' ? 120 : 105;
  return {
    x: (parent.x ?? layoutCenterX) + (parentSize.width - childSize.width) / 2 + offset,
    y: (parent.y ?? yByRole[parent.role]) + parentSize.height + verticalGap,
  };
}

function createBaseGraph(): TopologyGraph {
  return {
    nodes: [
      { id: 'internet', role: 'internet', label: 'Internet', x: layoutCenterX, y: yByRole.internet, metadata: { locked: true } },
    ],
    links: [],
  };
}

function findParent(role: TopologyNode['role'], nodes: TopologyNode[]) {
  const byRole = (candidate: TopologyNode['role']) => [...nodes].reverse().find((node) => node.role === candidate);
  if (role === 'router') return byRole('internet') ?? byRole('wan');
  if (role === 'core') return byRole('router') ?? byRole('wan');
  if (role === 'distribution') return byRole('core') ?? byRole('router');
  if (role === 'access') return byRole('distribution') ?? byRole('core') ?? byRole('router');
  if (role === 'ap') return byRole('access') ?? byRole('distribution') ?? byRole('core');
  if (role === 'gpon') return byRole('distribution') ?? byRole('core') ?? byRole('router');
  if (role === 'controller') return byRole('core') ?? byRole('router');
  return byRole('access') ?? byRole('router');
}

function realignGraph(graph: TopologyGraph): TopologyGraph {
  const grouped = new Map<TopologyNode['role'], TopologyNode[]>();
  graph.nodes.forEach((node) => grouped.set(node.role, [...(grouped.get(node.role) ?? []), node]));
  const nodes = graph.nodes.map((node) => {
    const layerNodes = grouped.get(node.role) ?? [];
    const index = layerNodes.findIndex((item) => item.id === node.id);
    const total = layerNodes.length;
    return {
      ...node,
      x: layoutCenterX + (index - (total - 1) / 2) * layerSpacingX,
      y: yByRole[node.role],
      metadata: { ...node.metadata, auto_position: true, manual_position: false },
    };
  });
  return { ...graph, nodes };
}

function removeNodeAndConnectedLinks(graph: TopologyGraph, nodeId: string): TopologyGraph {
  const node = graph.nodes.find((item) => item.id === nodeId);
  if (!node || node.role === 'internet' || node.metadata.locked) return graph;
  return {
    nodes: graph.nodes.filter((item) => item.id !== nodeId),
    links: graph.links.filter((link) => link.source !== nodeId && link.target !== nodeId),
  };
}

function routerWanText(product?: Product) {
  if (!product) return 'WAN';
  const speed = specString(product.specs.wan_speed) || '1G';
  const count = specString(product.specs.wan_ports);
  return count ? `WAN · ${count} port${count === '1' ? '' : 's'} · ${speed}` : `WAN · ${speed}`;
}

function routerLanText(product?: Product) {
  if (!product) return 'LAN';
  const count = specString(product.specs.lan_ports);
  return count ? `LAN · ${count} port${count === '1' ? '' : 's'}` : 'LAN';
}

export default function TopologyPage() {
  const topologyExportRef = useRef<HTMLDivElement | null>(null);
  const flowInstanceRef = useRef<ReactFlowInstance | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [graph, setGraph] = useState<TopologyGraph>(() => createBaseGraph());
  const [poe, setPoe] = useState<PoeResult | null>(null);
  const [bom, setBom] = useState<BomResult | null>(null);
  const [family, setFamily] = useState<ProductFamily | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [linkCreateMode, setLinkCreateMode] = useState(false);
  const [linkDraftSourceId, setLinkDraftSourceId] = useState<string | null>(null);
  const [designerMessage, setDesignerMessage] = useState<string | null>(null);

  useEffect(() => {
    listProducts({}).then(setProducts).catch(console.error);
  }, []);

  useEffect(() => {
    calculatePoe(graph).then(setPoe).catch(console.error);
    generateBom(graph).then(setBom).catch(console.error);
  }, [graph]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => family === 'all' || product.family === family)
      .filter((product) => `${product.reference} ${product.description} ${product.subcategory ?? ''}`.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => roleOrder.indexOf(getDesignerRole(a)) - roleOrder.indexOf(getDesignerRole(b)) || a.reference.localeCompare(b.reference));
  }, [products, family, query]);

  const productsById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const nodesById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);

  function productForNode(node?: TopologyNode) {
    return node?.product_id ? productsById.get(node.product_id) : undefined;
  }

  function fitCanvas() {
    window.setTimeout(() => flowInstanceRef.current?.fitView({ padding: 0.28, duration: 180, includeHiddenNodes: true }), 140);
  }

  function getVisibleCanvasBounds(role: TopologyNode['role']) {
    const instance = flowInstanceRef.current;
    const canvas = topologyExportRef.current?.querySelector('.react-flow') as HTMLElement | null;
    if (!instance || !canvas) return null;
    const viewport = instance.getViewport();
    const zoom = viewport.zoom || 1;
    const size = nodeSizeForRole(role);
    const margin = 32;
    const minX = (-viewport.x) / zoom + margin;
    const maxX = (canvas.clientWidth - viewport.x) / zoom - size.width - margin;
    const minY = (-viewport.y) / zoom + margin;
    const maxY = (canvas.clientHeight - viewport.y) / zoom - size.height - margin;
    if (maxX < minX || maxY < minY) return null;
    return { minX, maxX, minY, maxY };
  }

  function clampToBounds(position: { x: number; y: number }, bounds: { minX: number; maxX: number; minY: number; maxY: number }) {
    return {
      x: Math.min(Math.max(position.x, bounds.minX), bounds.maxX),
      y: Math.min(Math.max(position.y, bounds.minY), bounds.maxY),
    };
  }

  function isInsideBounds(position: { x: number; y: number }, bounds: { minX: number; maxX: number; minY: number; maxY: number }) {
    return position.x >= bounds.minX && position.x <= bounds.maxX && position.y >= bounds.minY && position.y <= bounds.maxY;
  }

  function nodeRect(position: { x: number; y: number }, role: TopologyNode['role'], padding = 0) {
    const size = nodeSizeForRole(role);
    return {
      left: position.x - padding,
      right: position.x + size.width + padding,
      top: position.y - padding,
      bottom: position.y + size.height + padding,
    };
  }

  function rectsOverlap(a: ReturnType<typeof nodeRect>, b: ReturnType<typeof nodeRect>) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function overlapsExistingNode(position: { x: number; y: number }, role: TopologyNode['role']) {
    const candidate = nodeRect(position, role, 24);
    return graph.nodes.some((node) => rectsOverlap(candidate, nodeRect({ x: node.x ?? 0, y: node.y ?? 0 }, node.role, 24)));
  }

  function resolveManualPosition(position: { x: number; y: number }, role: TopologyNode['role'], parent?: TopologyNode) {
    const bounds = getVisibleCanvasBounds(role);
    if (!bounds) return position;
    const candidates = [position];
    if (parent) {
      const childSize = nodeSizeForRole(role);
      const parentSize = nodeSizeForRole(parent.role);
      const parentX = parent.x ?? layoutCenterX;
      const parentY = parent.y ?? yByRole[parent.role];
      const centeredX = parentX + (parentSize.width - childSize.width) / 2;
      const centeredY = parentY + (parentSize.height - childSize.height) / 2;
      candidates.push(
        { x: parentX + parentSize.width + 90, y: centeredY },
        { x: parentX - childSize.width - 90, y: centeredY },
        { x: centeredX, y: parentY + parentSize.height + 90 },
        { x: centeredX, y: parentY - childSize.height - 90 },
      );
    }
    const validCandidate = candidates.find((candidate) => isInsideBounds(candidate, bounds) && !overlapsExistingNode(candidate, role));
    if (validCandidate) return validCandidate;
    const clampedCandidate = candidates.map((candidate) => clampToBounds(candidate, bounds)).find((candidate) => !overlapsExistingNode(candidate, role));
    return clampedCandidate ?? clampToBounds(position, bounds);
  }

  function orderedEndpoints(source: TopologyNode, target: TopologyNode) {
    const sourceIndex = roleOrder.indexOf(source.role);
    const targetIndex = roleOrder.indexOf(target.role);
    return sourceIndex <= targetIndex ? [source, target] : [target, source];
  }

  function buildCompatibleLink(source: TopologyNode, target: TopologyNode, id: string, targetProduct?: Product, manual = false): TopologyLink {
    const option = recommendLink(
      { node: source, product: productForNode(source) },
      { node: target, product: targetProduct ?? productForNode(target) },
    );
    if (!option && manual) return forcedLink(id, source.id, target.id, 'copper_1g');
    if (!option) return incompatibleLink(id, source.id, target.id, `${source.label} et ${target.label}: aucun port compatible`);
    return applyLinkOption({ id, source: source.id, target: target.id }, option, manual);
  }

  function buildAutoLink(parent: TopologyNode, child: TopologyNode, childProduct?: Product): TopologyLink {
    return buildCompatibleLink(parent, child, `${parent.id}-${child.id}`, childProduct, false);
  }

  function addProduct(product: Product) {
    const role = getDesignerRole(product);
    const parent = findParent(role, graph.nodes);
    const hasManualPositions = graph.nodes.some((item) => item.metadata.manual_position);
    const proposedPosition = hasManualPositions && parent ? positionNearParent(role, graph.nodes, parent) : nextPosition(role, graph.nodes);
    const position = hasManualPositions ? resolveManualPosition(proposedPosition, role, parent) : proposedPosition;
    const id = `${role}-${product.reference}-${Date.now()}`;
    const node: TopologyNode = {
      id,
      role,
      product_id: product.id,
      label: labelFor(product),
      x: position.x,
      y: position.y,
      metadata: { reference: product.reference, parent_id: parent?.id, auto_position: true },
    };
    const links = parent ? [...graph.links, buildAutoLink(parent, node, product)] : graph.links;
    const nextGraph = { nodes: [...graph.nodes, node], links };
    setGraph(nextGraph);
    setSelectedNodeId(node.id);
    setSelectedLinkId(null);
    if (!hasManualPositions) fitCanvas();
  }

  function createManualLink(sourceId: string, targetId: string) {
    if (sourceId === targetId) {
      setDesignerMessage('Impossible de créer une liaison vers le même équipement.');
      return;
    }
    const sourceNode = nodesById.get(sourceId);
    const targetNode = nodesById.get(targetId);
    if (!sourceNode || !targetNode) {
      setDesignerMessage('Sélection de liaison invalide.');
      return;
    }
    const [source, target] = orderedEndpoints(sourceNode, targetNode);
    const existingLink = graph.links.find((link) => link.source === source.id && link.target === target.id);
    if (existingLink) {
      setSelectedLinkId(existingLink.id);
      setDesignerMessage('Cette liaison existe déjà: elle est sélectionnée.');
      return;
    }
    const link = buildCompatibleLink(source, target, `manual-${source.id}-${target.id}-${Date.now()}`, undefined, true);
    setGraph({ ...graph, links: [...graph.links, link] });
    setSelectedLinkId(link.id);
    setDesignerMessage('Liaison créée avec calcul automatique des ports.');
  }

  function deleteLink(linkId: string) {
    setGraph((current) => ({ ...current, links: current.links.filter((link) => link.id !== linkId) }));
    if (selectedLinkId === linkId) setSelectedLinkId(null);
    setDesignerMessage('Liaison supprimée.');
  }

  function deleteSelectedLink() {
    if (selectedLinkId) deleteLink(selectedLinkId);
  }

  function deleteNode(nodeId: string) {
    const node = graph.nodes.find((item) => item.id === nodeId);
    if (!node || node.role === 'internet' || node.metadata.locked) {
      setDesignerMessage('Le nœud Internet ne peut pas être supprimé.');
      return;
    }
    setGraph((current) => removeNodeAndConnectedLinks(current, nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (selectedLinkId && graph.links.some((link) => link.id === selectedLinkId && (link.source === nodeId || link.target === nodeId))) setSelectedLinkId(null);
    setDesignerMessage('Équipement supprimé avec ses liaisons.');
  }

  function deleteSelectedItem() {
    if (selectedLinkId) {
      deleteLink(selectedLinkId);
      return;
    }
    if (selectedNodeId) deleteNode(selectedNodeId);
  }

  function onDragStart(event: DragEvent, product: Product) {
    event.dataTransfer.setData('application/omada-product-id', String(product.id));
    event.dataTransfer.effectAllowed = 'move';
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    const productId = event.dataTransfer.getData('application/omada-product-id');
    const product = products.find((item) => String(item.id) === productId);
    if (product) addProduct(product);
  }

  function onNodesChange(changes: NodeChange[]) {
    const removeIds = changes.filter((change) => change.type === 'remove').map((change) => change.id);
    if (removeIds.length > 0) {
      setGraph((current) => removeIds.reduce((next, id) => removeNodeAndConnectedLinks(next, id), current));
      if (selectedNodeId && removeIds.includes(selectedNodeId)) setSelectedNodeId(null);
      if (selectedLinkId && graph.links.some((link) => removeIds.includes(link.source) || removeIds.includes(link.target))) setSelectedLinkId(null);
      setDesignerMessage('Équipement supprimé avec ses liaisons.');
      return;
    }
    const positionChanges = changes.filter((change): change is Extract<NodeChange, { type: 'position' }> => change.type === 'position' && Boolean(change.position));
    if (positionChanges.length === 0) return;
    const positions = new Map(positionChanges.map((change) => [change.id, change.position]));
    setGraph((current) => ({
      ...current,
      nodes: current.nodes.map((node) => {
        const position = positions.get(node.id);
        return position ? { ...node, x: position.x, y: position.y, metadata: { ...node.metadata, manual_position: true } } : node;
      }),
    }));
  }

  function onEdgesChange(changes: EdgeChange[]) {
    const removeIds = changes.filter((change) => change.type === 'remove').map((change) => change.id);
    const selectedChange = [...changes].reverse().find((change): change is Extract<EdgeChange, { type: 'select' }> => change.type === 'select' && change.selected);
    if (selectedChange) {
      setSelectedLinkId(selectedChange.id);
      setSelectedNodeId(null);
    }
    if (removeIds.length > 0) {
      setGraph((current) => ({ ...current, links: current.links.filter((link) => !removeIds.includes(link.id)) }));
      if (selectedLinkId && removeIds.includes(selectedLinkId)) setSelectedLinkId(null);
      setDesignerMessage('Liaison supprimée.');
    }
  }

  function onConnect(connection: Connection) {
    if (!connection.source || !connection.target) return;
    createManualLink(connection.source, connection.target);
  }

  function onNodeClick(nodeId: string) {
    if (!linkCreateMode) {
      setSelectedNodeId(nodeId);
      setSelectedLinkId(null);
      return;
    }
    if (!linkDraftSourceId) {
      setLinkDraftSourceId(nodeId);
      setDesignerMessage('Source sélectionnée. Cliquez maintenant sur la destination.');
      return;
    }
    createManualLink(linkDraftSourceId, nodeId);
    setLinkCreateMode(false);
    setLinkDraftSourceId(null);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isEditing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (isEditing) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedLinkId) {
        event.preventDefault();
        deleteLink(selectedLinkId);
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && selectedNodeId) {
        event.preventDefault();
        deleteNode(selectedNodeId);
      }
      if (event.key === 'Escape' && linkCreateMode) {
        setLinkCreateMode(false);
        setLinkDraftSourceId(null);
        setDesignerMessage('Création de liaison annulée.');
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [linkCreateMode, selectedLinkId, selectedNodeId]);

  const selectedLink = selectedLinkId ? graph.links.find((link) => link.id === selectedLinkId) : undefined;
  const selectedNode = selectedNodeId ? graph.nodes.find((node) => node.id === selectedNodeId) : undefined;
  const selectedNodeProduct = productForNode(selectedNode);
  const selectedSourceNode = selectedLink ? nodesById.get(selectedLink.source) : undefined;
  const selectedTargetNode = selectedLink ? nodesById.get(selectedLink.target) : undefined;
  const selectedLinkOptions = selectedSourceNode && selectedTargetNode
    ? getCompatibleLinkOptions(
        { node: selectedSourceNode, product: productForNode(selectedSourceNode) },
        { node: selectedTargetNode, product: productForNode(selectedTargetNode) },
      )
    : [];
  const selectedOptionId = selectedLinkOptions.find((option) => option.sourcePort.id === selectedLink?.source_port && option.targetPort.id === selectedLink?.target_port && option.type === selectedLink.type)?.id ?? '';

  function updateSelectedLink(optionId: string) {
    const option = selectedLinkOptions.find((item) => item.id === optionId);
    if (!selectedLink || !option) return;
    setGraph({
      ...graph,
      links: graph.links.map((link) => (link.id === selectedLink.id ? applyLinkOption({ id: link.id, source: link.source, target: link.target }, option, true) : link)),
    });
  }

  function recalculateSelectedLink() {
    if (!selectedLink || !selectedSourceNode || !selectedTargetNode) return;
    const option = recommendLink(
      { node: selectedSourceNode, product: productForNode(selectedSourceNode) },
      { node: selectedTargetNode, product: productForNode(selectedTargetNode) },
    );
    const nextLink = option
      ? applyLinkOption({ id: selectedLink.id, source: selectedLink.source, target: selectedLink.target }, option, false)
      : incompatibleLink(selectedLink.id, selectedLink.source, selectedLink.target, `${selectedSourceNode.label} et ${selectedTargetNode.label}: aucun port compatible`);
    setGraph({ ...graph, links: graph.links.map((link) => (link.id === selectedLink.id ? nextLink : link)) });
  }

  function forceSelectedLink(type: TopologyLink['type']) {
    if (!selectedLink) return;
    setGraph({
      ...graph,
      links: graph.links.map((link) => (link.id === selectedLink.id ? forcedLink(link.id, link.source, link.target, type) : link)),
    });
    setDesignerMessage(`Liaison forcée en ${linkTypeLabel[type]}.`);
  }

  const nodes: Node<DesignerNodeData>[] = graph.nodes.map((node) => {
    const product = productForNode(node);
    const type = node.role === 'internet' ? 'internet' : node.role === 'router' ? 'router' : node.role === 'ap' ? 'ap' : node.role === 'wan' ? 'annotation' : 'device';
    const size = nodeSizeForRole(node.role);
    return {
      id: node.id,
      type,
      position: { x: node.x ?? 0, y: node.y ?? 0 },
      selected: linkDraftSourceId === node.id || selectedNodeId === node.id,
      deletable: node.role !== 'internet' && !node.metadata.locked,
      width: size.width,
      height: size.height,
      data: {
        role: node.role,
        roleText: roleLabel(node.role),
        label: node.label,
        draftSource: linkDraftSourceId === node.id,
        selected: selectedNodeId === node.id,
        wanText: routerWanText(product),
        lanText: routerLanText(product),
      },
      style: {
        width: size.width,
        minHeight: size.height,
        background: 'transparent',
        border: 0,
        padding: 0,
        visibility: 'visible',
        cursor: linkCreateMode ? 'crosshair' : 'grab',
      },
    };
  });

  const edges: Edge[] = graph.links.map((link) => {
    const selected = link.id === selectedLinkId;
    const stroke = link.compatibility === 'forced' ? '#f97316' : link.compatibility === 'incompatible' ? '#dc2626' : link.type.includes('fiber') ? '#0067b1' : '#5d6b7a';
    return {
      id: link.id,
      source: link.source,
      target: link.target,
      selected,
      deletable: true,
      focusable: true,
      interactionWidth: 18,
      label: link.manual && link.compatibility !== 'forced' ? `${link.label} · manuel` : link.label,
      animated: link.type.includes('fiber'),
      style: { stroke, strokeWidth: selected ? 4 : 2.5, strokeDasharray: link.compatibility === 'forced' ? '10 6' : link.compatibility === 'warning' ? '7 5' : undefined },
      labelStyle: { fill: '#172033', fontWeight: 800, fontSize: 12 },
      labelBgStyle: { fill: '#ffffff', fillOpacity: 0.92 },
      labelBgPadding: [8, 4],
      labelBgBorderRadius: 8,
    };
  });

  function downloadBlob(blob: Blob, filename: string) {
    const anchor = document.createElement('a');
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function captureTopology(backgroundColor: string | null) {
    if (!topologyExportRef.current) throw new Error('Canvas topologie introuvable');
    return html2canvas(topologyExportRef.current, {
      backgroundColor,
      scale: 2,
      useCORS: true,
      logging: false,
      onclone: (documentClone) => {
        const root = documentClone.querySelector('[data-export-root="topology-canvas"]') as HTMLElement | null;
        root?.style.setProperty('border', '0');
        root?.style.setProperty('box-shadow', 'none');
        root?.style.setProperty('background', backgroundColor ?? 'transparent');
        root?.querySelector('.react-flow__controls')?.remove();
        root?.querySelector('.react-flow__attribution')?.remove();
        root?.querySelector('.react-flow__background')?.remove();
        root?.querySelectorAll('.react-flow__handle').forEach((element) => {
          (element as HTMLElement).style.setProperty('display', 'none', 'important');
        });
        root?.querySelectorAll('.react-flow__nodesselection, .react-flow__selection').forEach((element) => element.remove());
      },
    });
  }

  async function withCleanExportCanvas<T>(operation: () => Promise<T>) {
    const previousNodeId = selectedNodeId;
    const previousLinkId = selectedLinkId;
    const previousDraftSourceId = linkDraftSourceId;
    setSelectedNodeId(null);
    setSelectedLinkId(null);
    setLinkDraftSourceId(null);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
    try {
      return await operation();
    } finally {
      setSelectedNodeId(previousNodeId);
      setSelectedLinkId(previousLinkId);
      setLinkDraftSourceId(previousDraftSourceId);
    }
  }

  async function exportPngTransparent() {
    const canvas = await withCleanExportCanvas(() => captureTopology(null));
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'topologie-omada.png');
    }, 'image/png');
  }

  async function exportJpegWhite() {
    const canvas = await withCleanExportCanvas(() => captureTopology('#ffffff'));
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'topologie-omada.jpg');
    }, 'image/jpeg', 0.92);
  }

  async function exportPdf() {
    const canvas = await withCleanExportCanvas(() => captureTopology('#ffffff'));
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const imageWidth = pageWidth - margin * 2;
    const imageHeight = Math.min(pageHeight - margin * 2, imageWidth * (canvas.height / canvas.width));
    pdf.setFont('helvetica', 'bold');
    pdf.text('Topologie Omada', margin, 8);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, 14, imageWidth, imageHeight);
    pdf.save('topologie-omada.pdf');
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Designer réseau Omada</Typography>
        <Typography color="text.secondary">Glissez un produit: son type, sa couche réseau et son parent logique sont détectés automatiquement.</Typography>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '300px minmax(720px, 1fr) 310px' },
          gap: 2.5,
          alignItems: 'start',
        }}
      >
        <Box>
          <Card sx={{ height: { xs: 520, lg: 'calc(100vh - 155px)' }, minHeight: { lg: 760 } }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Stack spacing={0.5}>
                <Typography variant="h6">Palette produits</Typography>
                <Typography variant="caption" color="text.secondary">
                  Double-clic ou glisser-déposer vers le canvas.
                </Typography>
              </Stack>
              <TextField select label="Famille" value={family} onChange={(event) => setFamily(event.target.value as ProductFamily | 'all')}>
                {Object.entries(familyLabels).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField label="Recherche référence" value={query} onChange={(event) => setQuery(event.target.value)} />
              <Stack spacing={1} sx={{ overflow: 'auto', pr: 0.5, minHeight: 0 }}>
                {filteredProducts.map((product) => (
                  <Box
                    key={product.id}
                    draggable
                    onDragStart={(event) => onDragStart(event, product)}
                    onDoubleClick={() => addProduct(product)}
                    sx={{
                      cursor: 'grab',
                      border: '1px solid #d7e5ef',
                      borderLeft: `5px solid ${roleColor(getDesignerRole(product)).border}`,
                      bgcolor: '#fbfdff',
                      borderRadius: 2.5,
                      px: 1.5,
                      py: 1.15,
                      transition: '140ms ease',
                      '&:hover': { bgcolor: '#eef7ff', transform: 'translateX(2px)', boxShadow: '0 8px 20px rgba(23,32,51,0.08)' },
                    }}
                  >
                    <Stack spacing={0.5}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                        <Typography fontWeight={900} sx={{ letterSpacing: '-0.02em' }}>
                          {product.reference}
                        </Typography>
                        <Chip size="small" label={roleLabel(getDesignerRole(product))} sx={{ height: 20, fontWeight: 700 }} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {product.subcategory ?? product.category}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {product.description}
                      </Typography>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Box>
        <Box>
          <Card
            ref={topologyExportRef}
            data-export-root="topology-canvas"
            sx={{
              height: { xs: 680, lg: 'calc(100vh - 155px)' },
              minHeight: { lg: 760 },
              position: 'relative',
              overflow: 'hidden',
              border: '2px dashed #b7d7ec',
            }}
            onDrop={onDrop}
            onDragOver={(event) => event.preventDefault()}
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={designerNodeTypes}
              onInit={(instance) => {
                flowInstanceRef.current = instance;
              }}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(event, node) => {
                event.stopPropagation();
                onNodeClick(node.id);
              }}
              onEdgeClick={(event, edge) => {
                event.stopPropagation();
                setSelectedLinkId(edge.id);
                setSelectedNodeId(null);
                setLinkCreateMode(false);
                setLinkDraftSourceId(null);
              }}
              onPaneClick={() => {
                setSelectedLinkId(null);
                setSelectedNodeId(null);
                if (linkCreateMode) {
                  setLinkDraftSourceId(null);
                  setDesignerMessage('Cliquez sur un équipement source pour créer une liaison.');
                }
              }}
              defaultViewport={{ x: 0, y: 70, zoom: 0.78 }}
              minZoom={0.3}
              maxZoom={1.4}
              fitView
              fitViewOptions={{ padding: 0.18 }}
            >
              <Background gap={32} size={1.5} />
              <Controls />
            </ReactFlow>
            {graph.nodes.length <= 1 && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 24,
                  right: 24,
                  display: 'flex',
                  justifyContent: 'flex-end',
                  pointerEvents: 'none',
                }}
              >
                <Box sx={{ p: 2.2, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.92)', border: '1px solid #d7e5ef', textAlign: 'left', maxWidth: 360, boxShadow: '0 18px 50px rgba(23,32,51,0.08)' }}>
                  <Typography variant="h6">Déposez un équipement Omada</Typography>
                  <Typography color="text.secondary">Le Designer placera automatiquement routeur, core, distribution, accès, AP et GPON.</Typography>
                </Box>
              </Box>
            )}
          </Card>
        </Box>
        <Box>
          <Stack spacing={2}>
            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">Actions</Typography>
                  <Button
                    variant={linkCreateMode ? 'outlined' : 'contained'}
                    color={linkCreateMode ? 'warning' : 'primary'}
                    onClick={() => {
                      const next = !linkCreateMode;
                      setLinkCreateMode(next);
                      setLinkDraftSourceId(null);
                      setSelectedLinkId(null);
                      setSelectedNodeId(null);
                      setDesignerMessage(next ? 'Cliquez sur un équipement source, puis sur la destination.' : 'Création de liaison annulée.');
                    }}
                  >
                    {linkCreateMode ? 'Annuler création liaison' : 'Créer une liaison'}
                  </Button>
                  <Button color="error" variant="outlined" onClick={deleteSelectedItem} disabled={!selectedLink && (!selectedNode || selectedNode.role === 'internet' || Boolean(selectedNode.metadata.locked))}>
                    Supprimer la sélection
                  </Button>
                  <Button
                    variant="contained"
                    onClick={() => {
                      setGraph(realignGraph(graph));
                      fitCanvas();
                    }}
                  >
                    Réorganiser automatiquement
                  </Button>
                  <Button onClick={exportPngTransparent}>Exporter PNG transparent</Button>
                  <Button onClick={exportJpegWhite}>Exporter JPEG fond blanc</Button>
                  <Button onClick={exportPdf}>
                    Exporter PDF
                  </Button>
                  <Button
                    color="inherit"
                    onClick={() => {
                      setGraph(createBaseGraph());
                      setSelectedLinkId(null);
                      setSelectedNodeId(null);
                      fitCanvas();
                    }}
                  >
                    Réinitialiser
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    Souris: cliquez un équipement ou une liaison pour le modifier/supprimer. Clavier: `Suppr` supprime la sélection, `Échap` annule la création.
                  </Typography>
                  {designerMessage && <Alert severity={linkCreateMode ? 'info' : 'success'}>{designerMessage}</Alert>}
                </Stack>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">Équipement sélectionné</Typography>
                  {selectedNode ? (
                    <>
                      <Typography variant="body2" color="text.secondary">
                        {selectedNode.label.split('\n')[0]} · {roleLabel(selectedNode.role)}
                      </Typography>
                      {selectedNodeProduct && (
                        <Typography variant="caption" color="text.secondary">
                          {selectedNodeProduct.description}
                        </Typography>
                      )}
                      <Button color="error" variant="outlined" onClick={() => deleteNode(selectedNode.id)} disabled={selectedNode.role === 'internet' || Boolean(selectedNode.metadata.locked)}>
                        Supprimer cet équipement
                      </Button>
                      {(selectedNode.role === 'internet' || selectedNode.metadata.locked) && <Alert severity="info">Ce nœud est verrouillé.</Alert>}
                    </>
                  ) : (
                    <Typography color="text.secondary">Cliquez sur un équipement du schéma pour le sélectionner.</Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">Liaison sélectionnée</Typography>
                  {selectedLink && selectedSourceNode && selectedTargetNode ? (
                    <>
                      <Typography variant="body2" color="text.secondary">
                        {selectedSourceNode.label.split('\n')[0]} → {selectedTargetNode.label.split('\n')[0]}
                      </Typography>
                      <Chip
                        label={selectedLink.compatibility === 'forced' ? 'Forcé' : selectedLink.compatibility === 'incompatible' ? 'Incompatible' : selectedLink.manual ? 'Override manuel' : 'Auto'}
                        color={selectedLink.compatibility === 'incompatible' ? 'error' : selectedLink.compatibility === 'warning' || selectedLink.compatibility === 'forced' ? 'warning' : 'success'}
                        sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                      />
                      <TextField select label="Liaison compatible" value={selectedOptionId} onChange={(event) => updateSelectedLink(event.target.value)} disabled={selectedLinkOptions.length === 0}>
                        {!selectedOptionId && <MenuItem value="">Sélectionner une liaison compatible</MenuItem>}
                        {selectedLinkOptions.map((option) => (
                          <MenuItem key={option.id} value={option.id}>
                            {option.label} — {option.sourcePort.label} vers {option.targetPort.label}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField select label="Forcer un type de lien" value={selectedLink.type} onChange={(event) => forceSelectedLink(event.target.value as TopologyLink['type'])}>
                        {linkTypeChoices.map((choice) => (
                          <MenuItem key={choice.type} value={choice.type}>
                            {choice.label}
                          </MenuItem>
                        ))}
                      </TextField>
                      <Button onClick={recalculateSelectedLink}>Recalculer en automatique</Button>
                      <Button color="error" variant="outlined" onClick={deleteSelectedLink}>
                        Supprimer cette liaison
                      </Button>
                      {(selectedLink.warnings ?? []).map((warning) => (
                        <Alert key={warning} severity={selectedLink.compatibility === 'incompatible' ? 'error' : 'warning'}>
                          {warning}
                        </Alert>
                      ))}
                      {selectedLinkOptions.length === 0 && <Alert severity="error">Aucune liaison physiquement compatible entre ces deux équipements.</Alert>}
                    </>
                  ) : (
                    <Typography color="text.secondary">Cliquez sur une liaison du schéma pour voir les ports utilisés et changer le lien.</Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Typography variant="h6">Calcul PoE</Typography>
                {poe && poe.required_watts > 0 ? (
                  <Stack spacing={1} sx={{ mt: 2 }}>
                    <Chip label={poe.status} color={poe.status === 'ok' ? 'success' : poe.status === 'warning' ? 'warning' : 'error'} />
                    <Typography>Besoin: {poe.required_watts} W</Typography>
                    <Typography>Disponible: {poe.available_watts} W</Typography>
                    <Typography>Marge: {poe.remaining_watts} W</Typography>
                    <Divider />
                    {poe.recommended_switches.slice(0, 3).map((product) => (
                      <Typography key={product.id} variant="body2">
                        Recommandé: {product.reference}
                      </Typography>
                    ))}
                  </Stack>
                ) : graph.nodes.some((node) => node.product_id) ? (
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    Aucun budget PoE calculable: renseignez la consommation des AP dans le catalogue pour obtenir une marge fiable.
                  </Typography>
                ) : (
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    Ajoutez des AP et switches PoE pour calculer le budget.
                  </Typography>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Typography variant="h6">BOM automatique</Typography>
                <Stack spacing={1} sx={{ mt: 2 }}>
                  {bom?.lines.map((line) => (
                    <Typography key={line.reference}>
                      {line.quantity} x {line.reference}
                    </Typography>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Box>
      </Box>
    </Stack>
  );
}
