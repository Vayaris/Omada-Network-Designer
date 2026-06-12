import { Box, Card, CardContent, Chip, Grid2 as Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState, useTransition } from 'react';
import { listProducts } from '../api/client';
import type { Product, ProductFamily } from '../types';

const families: Array<{ value: ProductFamily | ''; label: string }> = [
  { value: '', label: 'Toutes familles' },
  { value: 'router', label: 'Routeurs' },
  { value: 'switch', label: 'Switches' },
  { value: 'access_point', label: "Points d'accès" },
  { value: 'gpon', label: 'GPON' },
  { value: 'controller', label: 'Contrôleurs' },
];

function specSummary(product: Product) {
  const s = product.specs;
  if (product.family === 'switch') return `${s.ports ?? '-'} ports · PoE ${s.poe_budget_w ?? 0}W · SFP+ ${s.sfp_plus_ports ?? 0}`;
  if (product.family === 'access_point') return `${s.wifi_standard ?? '-'} · ${s.network_port ?? '-'} · ${s.mounting ?? '-'}`;
  if (product.family === 'router') return `WAN ${s.wan_ports ?? '-'} · LAN ${s.lan_ports ?? '-'} · VPN ${s.vpn_throughput_mbps ?? '-'} Mbps`;
  return product.category;
}

export default function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filters, setFilters] = useState({ q: '', family: '' as ProductFamily | '', min_ports: '', min_poe_budget: '', min_sfp_plus: '', wifi_standard: '', mounting: '' });
  const [, startTransition] = useTransition();

  useEffect(() => {
    const handle = window.setTimeout(() => {
      startTransition(() => {
        listProducts(filters).then(setProducts).catch(console.error);
      });
    }, 180);
    return () => window.clearTimeout(handle);
  }, [filters]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Catalogue Omada</Typography>
        <Typography color="text.secondary">Recherche technique multi-familles avec base extensible.</Typography>
      </Box>
      <Card>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField fullWidth label="Recherche" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <TextField fullWidth select label="Famille" value={filters.family} onChange={(e) => setFilters({ ...filters, family: e.target.value as ProductFamily | '' })}>
                {families.map((family) => (
                  <MenuItem key={family.value} value={family.value}>
                    {family.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <TextField fullWidth label="Ports min." value={filters.min_ports} onChange={(e) => setFilters({ ...filters, min_ports: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <TextField fullWidth label="Budget PoE min." value={filters.min_poe_budget} onChange={(e) => setFilters({ ...filters, min_poe_budget: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6, md: 1.5 }}>
              <TextField fullWidth label="SFP+ min." value={filters.min_sfp_plus} onChange={(e) => setFilters({ ...filters, min_sfp_plus: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6, md: 1.5 }}>
              <TextField fullWidth label="WiFi" value={filters.wifi_standard} onChange={(e) => setFilters({ ...filters, wifi_standard: e.target.value })} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>
      <Grid container spacing={2}>
        {products.map((product) => (
          <Grid key={product.id} size={{ xs: 12, md: 6, lg: 4 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">{product.reference}</Typography>
                    <Chip size="small" label={product.subcategory ?? product.category} />
                  </Stack>
                  <Typography color="text.secondary">{product.description}</Typography>
                  <Typography fontWeight={700}>{specSummary(product)}</Typography>
                  {product.indicative_price && <Typography color="primary">{product.indicative_price} € indicatif</Typography>}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}
