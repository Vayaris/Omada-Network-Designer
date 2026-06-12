import {
  AppBar,
  Box,
  Button,
  Container,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import AdminPage from './pages/AdminPage';
import CatalogPage from './pages/CatalogPage';
import EquivalencePage from './pages/EquivalencePage';
import LoginPage from './pages/LoginPage';
import TopologyPage from './pages/TopologyPage';

const sections = [
  ['topology', 'Designer réseau'],
  ['catalog', 'Catalogue Omada'],
  ['equivalence', 'Équivalences'],
  ['admin', 'Administration'],
] as const;

export default function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(localStorage.getItem('omada_token')));
  const [section, setSection] = useState<(typeof sections)[number][0]>('topology');

  if (!authenticated) {
    return <LoginPage onLogin={() => setAuthenticated(true)} />;
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'rgba(255,255,255,0.86)', color: 'text.primary', backdropFilter: 'blur(18px)' }}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Omada Network Designer
          </Typography>
          <Button
            onClick={() => {
              localStorage.removeItem('omada_token');
              setAuthenticated(false);
            }}
          >
            Déconnexion
          </Button>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: 280,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: 280, boxSizing: 'border-box', borderRight: '1px solid #dce6ee', pt: 9, bgcolor: '#ffffffcc' },
        }}
      >
        <List sx={{ px: 2 }}>
          {sections.map(([key, label]) => (
            <ListItemButton key={key} selected={section === key} onClick={() => setSection(key)} sx={{ borderRadius: 3, mb: 1 }}>
              <ListItemText primary={label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, pt: 11, pb: 6 }}>
        <Container maxWidth={false} sx={{ px: { xs: 2, xl: 4 } }}>
          <Stack spacing={3}>
            {section === 'catalog' && <CatalogPage />}
            {section === 'topology' && <TopologyPage />}
            {section === 'equivalence' && <EquivalencePage />}
            {section === 'admin' && <AdminPage />}
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
