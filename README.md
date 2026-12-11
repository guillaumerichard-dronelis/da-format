# DA-Format

Logiciel de gestion d'organisme de formation (catalogue, sessions, stagiaires, documents, émargement, facturation, Qualiopi, BPF).

Stack : Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Prisma 6, PostgreSQL.

## Démarrer en local

1. Installer Node.js 22 et PostgreSQL 16 (ou `docker run -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16`).
2. `cp .env.example .env` puis adapter `DATABASE_URL`. Le serveur doit tourner avec `TZ=Europe/Paris` pour que les horaires des créneaux soient justes.
3. `npm install`
4. `npm run db:migrate` (crée les tables)
5. `npm run db:seed` (organisme et formations de démonstration)
6. `npm run dev` puis ouvrir http://localhost:3000

## Avancement

- [x] Modèle de données complet (prisma/schema.prisma)
- [x] Mise en page, tableau de bord
- [x] Module Formations : liste, recherche, création, modification, suppression
- [x] Contacts : entreprises, stagiaires, formateurs, financeurs
- [x] Sessions, créneaux, formateurs, inscriptions (liste d'attente automatique)
- [x] Documents PDF : programme, convention ou contrat, convocation, émargement, certificat de réalisation, attestation de fin de formation
- [x] Paramètres de l'organisme (SIRET, NDA, adresse)
- [x] Facturation : devis, factures, avoirs, subrogation financeur, paiements, PDF
- [ ] Authentification et rôles
