# RadarIA — Monitoring de marque dans les LLMs

RadarIA est un SaaS B2B qui monitore comment les marques apparaissent (ou n'apparaissent pas) dans les réponses des LLMs : ChatGPT, Gemini, Claude et Perplexity.

## Fonctionnalités

- **Moteur de queries** — Envoie automatiquement 5 types de requêtes × 4 LLMs = 20 analyses par marque
- **Dashboard** — Presence Score, évolution 30j, breakdown par LLM, feed des mentions
- **Analyse de sentiment** — Positif, neutre, négatif pour chaque mention
- **Rapports** — Génération de rapports périodiques avec recommandations
- **Outreach automatisé** — Génère des rapports gratuits pour prospecter les agences SEO
- **Multi-marques** — Plans Solo (1), Agence (5), Enterprise (20)

## Stack technique

| Composant | Technologie |
|-----------|-------------|
| Frontend | React + Tailwind CSS + shadcn/ui |
| Backend | Express.js (API Routes) |
| Base de données | SQLite (Drizzle ORM) — migration Supabase prévue |
| Auth | Passport.js (session-based) |
| Charts | Recharts |
| Déploiement | Vercel-ready |

## Installation

```bash
git clone <repo-url>
cd radaria
npm install
cp .env.example .env
# Remplir les clés API dans .env
npm run dev
```

L'application démarre sur `http://localhost:5000`.

## Compte démo

- **Username:** `demo`
- **Password:** `demo123`

Le seed automatique crée 2 marques (TechVision, DataPulse) avec 30 jours de données.

## Structure du projet

```
radaria/
├── client/src/
│   ├── components/       # Composants partagés (logo, badges, layout)
│   ├── hooks/            # useAuth, useTheme
│   ├── pages/            # Pages de l'application
│   │   ├── dashboard.tsx # Tableau de bord principal
│   │   ├── brands.tsx    # Gestion des marques
│   │   ├── brand-detail.tsx
│   │   ├── llm-detail.tsx
│   │   ├── reports.tsx
│   │   ├── outreach.tsx
│   │   ├── settings.tsx
│   │   ├── login.tsx
│   │   └── register.tsx
│   └── lib/              # QueryClient, utils
├── server/
│   ├── routes.ts         # API routes (16 endpoints)
│   ├── storage.ts        # Couche d'accès données (Drizzle ORM)
│   ├── llm-engine.ts     # Moteur de queries LLM
│   └── seed.ts           # Données de démonstration
├── shared/
│   └── schema.ts         # Schéma DB (Drizzle) + types partagés
└── .env.example
```

## API Endpoints

### Auth
- `POST /api/auth/register` — Créer un compte
- `POST /api/auth/login` — Se connecter
- `GET /api/auth/me` — Utilisateur courant
- `POST /api/auth/logout` — Se déconnecter

### Marques
- `GET /api/brands` — Liste des marques
- `POST /api/brands` — Créer une marque
- `GET /api/brands/:id` — Détail d'une marque
- `PUT /api/brands/:id` — Modifier une marque
- `DELETE /api/brands/:id` — Supprimer une marque

### Dashboard & Données
- `GET /api/brands/:id/dashboard` — Stats agrégées
- `GET /api/brands/:id/scores?days=30` — Scores quotidiens
- `GET /api/brands/:id/results/recent?limit=20` — Dernières mentions
- `GET /api/brands/:id/results?llm=openai` — Résultats par LLM

### Actions
- `POST /api/brands/:id/scan` — Lancer un scan complet (20 queries)
- `POST /api/outreach/generate` — Générer un rapport outreach

### Rapports
- `GET /api/brands/:id/reports` — Rapports générés
- `GET /api/reports/:id` — Détail d'un rapport

## Pricing

| Plan | Prix | Marques | Fonctionnalités |
|------|------|---------|-----------------|
| Solo | 99€/mois | 1 | 4 LLMs, rapport hebdomadaire |
| Agence | 299€/mois | 5 | Rapport PDF brandé, support prioritaire |
| Enterprise | 799€/mois | 20 | Concurrents, API, alertes Slack |

## Roadmap

- [ ] Intégration Supabase (PostgreSQL)
- [ ] Vrais appels API aux LLMs (OpenAI, Gemini, Claude, Perplexity)
- [ ] Cron job quotidien (Vercel Cron / Supabase Edge Functions)
- [ ] Génération PDF (react-pdf/puppeteer)
- [ ] Intégration Stripe Checkout
- [ ] Alertes email (Resend) sur changement de score > 10%
- [ ] API publique pour le plan Enterprise
- [ ] Slack webhooks

## Licence

Propriétaire — Tous droits réservés
