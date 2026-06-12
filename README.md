# Omada Network Designer

Application web interne de conception réseau orientée avant-vente et support TP-Link Omada.

Version : `1.0.0`
Auteur : `Vayaris`

## Objectif

Omada Network Designer permet de construire rapidement une topologie réseau Omada cohérente, de sélectionner les équipements adaptés, de vérifier les liaisons physiques possibles et d'exporter un schéma exploitable pour les dossiers techniques.

L'application est prévue pour fonctionner en environnement local, sans dépendance cloud, dans un conteneur LXC Proxmox Debian ou sur tout hôte compatible Docker Compose.

## Fonctionnalités principales

- Designer réseau visuel avec canvas interactif.
- Placement automatique des équipements selon la logique réseau : Internet, routeur, core, distribution, accès, AP.
- Glisser-déposer et repositionnement manuel des équipements.
- Création, modification, forçage et suppression des liaisons.
- Suppression des équipements au clic ou avec la touche `Suppr`.
- Calcul automatique des types de liaisons selon les ports disponibles.
- Forçage manuel d'une liaison si un override terrain est nécessaire.
- Catalogue Omada local : routeurs, switches, points d'accès, GPON, contrôleurs et accessoires.
- Recherche produit par référence, famille, catégorie et caractéristiques.
- Base d'équivalences concurrentes.
- Calculateur PoE.
- BOM automatique.
- Exports du schéma en `PNG` transparent, `JPEG` fond blanc et `PDF`.

## Stack technique

- Backend : Python, FastAPI, SQLAlchemy, PostgreSQL.
- Frontend : React, TypeScript, Vite, Material UI, React Flow.
- Reverse proxy : Nginx.
- Déploiement : Docker Compose.
- HTTPS : certificat auto-signé par défaut, remplaçable par Let's Encrypt.

## Démarrage rapide

```bash
cp .env.example .env
./scripts/generate-self-signed-cert.sh
docker compose up -d --build
```

L'application est ensuite disponible sur :

```text
https://localhost/
```

ou :

```text
https://IP_DU_SERVEUR/
```

Avec le certificat auto-signé, le navigateur affiche une alerte de sécurité. C'est normal en environnement local.

## Accès par défaut

```text
Email : admin@local
Mot de passe : ChangeMe123!
```

Changez ces informations avant une mise en production réelle.

## Structure du projet

```text
backend/
  app/
    api/          Routes REST
    core/         Configuration et sécurité
    db/           Session SQLAlchemy
    models/       Modèles de données
    schemas/      Schémas API
    seed/         Données initiales catalogue et équivalences
    services/     Logique métier
  tests/          Tests backend

frontend/
  src/
    api/          Client API
    pages/        Pages applicatives
    theme/        Thème Material UI
    topology/     Moteur de liaisons et tests
  scripts/        Audit visuel Playwright

deploy/
  nginx/          Configuration reverse proxy

scripts/          Scripts utilitaires
```

## Commandes utiles

Build frontend :

```bash
npm --prefix frontend run build
```

Tests frontend :

```bash
npm --prefix frontend run test -- --run
```

Compilation backend :

```bash
python3 -m compileall backend/app
```

Audit visuel :

```bash
npm --prefix frontend run visual:audit
```

Santé API :

```bash
curl -k https://localhost/api/v1/health
```

## Déploiement LXC Proxmox

Pré-requis recommandés :

- Debian 12.
- Docker Engine.
- Docker Compose plugin.
- Accès réseau au port `443`.
- Reverse DNS ou nom DNS si utilisation de Let's Encrypt.

Déploiement :

```bash
docker compose up -d --build
```

Les services exposés sont :

- `nginx` sur `80` et `443`.
- `web` en réseau interne Docker.
- `api` en réseau interne Docker.
- `postgres` en réseau interne Docker avec volume persistant.

## Données et sécurité

- Le fichier `.env` n'est pas versionné.
- Les certificats dans `deploy/certs/*.pem` ne sont pas versionnés.
- Les exports visuels et rapports d'audit ne sont pas versionnés.
- Le fonctionnement est local et ne nécessite aucun service cloud.

## Release V1.0.0

La version `1.0.0` fournit le socle complet :

- application Docker Compose opérationnelle ;
- interface française ;
- catalogue Omada initial ;
- moteur de topologie ;
- logique de compatibilité des ports ;
- exports professionnels ;
- audit visuel automatisé ;
- HTTPS auto-signé prêt pour LXC.
