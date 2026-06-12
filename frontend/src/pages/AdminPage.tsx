import { Alert, Button, Card, CardContent, Grid2 as Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { FormEvent, useState } from 'react';
import { createProduct } from '../api/client';
import type { ProductFamily } from '../types';

export default function AdminPage() {
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    reference: '',
    name: '',
    family: 'switch' as ProductFamily,
    category: 'Switches',
    subcategory: '',
    description: '',
    indicative_price: '',
    specs: '{\n  "ports": 24,\n  "poe": true,\n  "poe_budget_w": 250\n}',
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved('');
    setError('');
    try {
      const product = await createProduct({
        ...form,
        indicative_price: form.indicative_price ? Number(form.indicative_price) : null,
        specs: JSON.parse(form.specs) as Record<string, unknown>,
      });
      setSaved(`${product.reference} créé`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de création');
    }
  }

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Administration</Typography>
        <Typography color="text.secondary">Ajout rapide de références Omada. Les modifications complètes passent par l'API REST.</Typography>
      </div>
      {saved && <Alert severity="success">{saved}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Card>
        <CardContent>
          <Stack spacing={2} component="form" onSubmit={submit}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField fullWidth required label="Référence" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value, name: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField fullWidth select label="Famille" value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value as ProductFamily })}>
                  <MenuItem value="router">Routeur</MenuItem>
                  <MenuItem value="switch">Switch</MenuItem>
                  <MenuItem value="access_point">Point d'accès</MenuItem>
                  <MenuItem value="gpon">GPON</MenuItem>
                  <MenuItem value="controller">Contrôleur</MenuItem>
                  <MenuItem value="accessory">Accessoire</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField fullWidth label="Catégorie" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField fullWidth label="Sous-catégorie" value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} />
              </Grid>
            </Grid>
            <TextField fullWidth label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <TextField fullWidth label="Prix indicatif" value={form.indicative_price} onChange={(e) => setForm({ ...form, indicative_price: e.target.value })} />
            <TextField fullWidth multiline minRows={10} label="Caractéristiques JSON" value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} />
            <Button type="submit" variant="contained">
              Créer le produit
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
