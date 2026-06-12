import { Alert, Button, Card, CardContent, Chip, Grid2 as Grid, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { searchCompetitors } from '../api/client';
import type { CompetitorMatch } from '../types';

const tierLabel = { direct: 'Équivalent direct', superior: 'Équivalent supérieur', economic: 'Équivalent économique' };

export default function EquivalencePage() {
  const [brand, setBrand] = useState('');
  const [reference, setReference] = useState('CBS350-24P');
  const [matches, setMatches] = useState<CompetitorMatch[]>([]);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    try {
      setMatches(await searchCompetitors(reference, brand || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de recherche');
    }
  }

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Équivalences concurrentes</Typography>
        <Typography color="text.secondary">Retrouvez l'alternative Omada directe, supérieure ou économique.</Typography>
      </div>
      <Card>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField fullWidth label="Marque" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Cisco, Aruba, Ubiquiti..." />
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <TextField fullWidth label="Référence concurrente" value={reference} onChange={(event) => setReference(event.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Button fullWidth sx={{ height: '100%' }} variant="contained" onClick={submit}>
                Rechercher
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
      {error && <Alert severity="error">{error}</Alert>}
      {matches.map((match) => (
        <Card key={match.id}>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6">
                {match.brand} {match.reference}
              </Typography>
              <Typography color="text.secondary">{match.description}</Typography>
              <Grid container spacing={2}>
                {match.equivalences.map((equivalence) => (
                  <Grid key={equivalence.id} size={{ xs: 12, md: 4 }}>
                    <Card variant="outlined">
                      <CardContent>
                        <Stack spacing={1}>
                          <Chip label={tierLabel[equivalence.tier]} color={equivalence.tier === 'direct' ? 'primary' : 'default'} />
                          <Typography variant="h6">{equivalence.omada_product.reference}</Typography>
                          <Typography color="text.secondary">{equivalence.rationale}</Typography>
                        </Stack>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}
