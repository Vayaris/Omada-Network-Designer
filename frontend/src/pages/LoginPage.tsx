import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { FormEvent, useState } from 'react';
import { login } from '../api/client';

export default function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('admin@local');
  const [password, setPassword] = useState('ChangeMe123!');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await login(email, password);
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion');
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', px: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 460 }}>
        <CardContent sx={{ p: 5 }}>
          <Stack spacing={3} component="form" onSubmit={submit}>
            <Box>
              <Typography variant="h4">Omada Network Designer</Typography>
              <Typography color="text.secondary">Connexion interne avant-vente et support</Typography>
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <TextField label="Mot de passe" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <Button type="submit" variant="contained" size="large">
              Se connecter
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
