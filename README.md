# DA-Format

Logiciel de gestion d'organisme de formation (catalogue, sessions, stagiaires, documents, émargement, facturation, Qualiopi, BPF).

Stack : Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Prisma 6, PostgreSQL.

## Démarrer en local

1. Installer Node.js 22 et PostgreSQL 16 (ou `docker run -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16`).
2. `cp .env.example .env` puis adapter `DATABASE_URL`. Le serveur doit tourner avec `TZ=Europe/Paris` pour que les horaires des créneaux soient justes.
3. `npm install`
4. `npm run db:migrate` (crée les tables)
5. `npm run db:seed` (organisme et formations de démonstration)
6. `npm run dev` puis ouvrir http://localhost:3000 et se connecter avec `admin@demo.fr` / `demo-da-format` (modifiable via `ADMIN_EMAIL` et `ADMIN_PASSWORD` avant le seed). Changer ce mot de passe dans « Mon compte ».

## Avancement

- [x] Modèle de données complet (prisma/schema.prisma)
- [x] Mise en page, tableau de bord
- [x] Module Formations : liste, recherche, création, modification, suppression
- [x] Contacts : entreprises, stagiaires, formateurs, financeurs
- [x] Sessions, créneaux, formateurs, inscriptions (liste d'attente automatique)
- [x] Documents PDF : programme, convention ou contrat, convocation, émargement, certificat de réalisation, attestation de fin de formation
- [x] Paramètres de l'organisme (SIRET, NDA, adresse)
- [x] Facturation : devis, factures, avoirs, subrogation financeur, paiements, PDF
- [x] Authentification (sessions en base, mots de passe bcrypt), rôles administrateur et gestionnaire, gestion des utilisateurs
- [x] Extranets stagiaire et formateur, émargement électronique (signature sur écran), saisie manuelle de présence
- [x] Évaluations : positionnement, auto-évaluation des acquis, satisfaction à chaud et à froid, bilan formateur
- [x] BPF pré-rempli (cadres C, E, F-1, F-3, F-4) et tableau de bord Qualiopi (32 indicateurs, preuves automatiques et manuelles)
- [x] CRM : opportunités par étape (pipeline), tâches de relance, historique des échanges, conversion en devis
- [x] Catalogue public en ligne (`/catalogue/<adresse>`) : recherche, fiches formation, sessions à venir et places restantes, demande d'inscription qui crée une opportunité dans le CRM
- [x] Extranet entreprise : suivi des inscriptions et de la présence des salariés, conventions, émargements, attestations, factures, acceptation des devis en ligne
- [x] E-learning : parcours (chapitres, vidéos, ressources, quiz notés avec seuil), rattachés aux sessions, suivi de progression des stagiaires
