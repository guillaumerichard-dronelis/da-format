# Déploiement sur un VPS (Docker)

DA-Format tourne dans **son propre projet Docker** (`daformat`) : un conteneur pour l'application, un pour PostgreSQL et un pour les sauvegardes, sur un réseau privé. Rien d'existant n'est modifié :

- l'application n'écoute que sur `127.0.0.1:3100` (port modifiable), jamais directement sur Internet ;
- la base de données n'est pas exposée du tout ;
- le serveur web déjà présent (Nginx, Caddy…) reçoit **un nouveau fichier de site**, sans toucher aux autres.

## 1. Diagnostic (lecture seule)

```sh
sh deploy/check-vps.sh
```

Le script affiche le système, la mémoire, Docker, les conteneurs et ports déjà utilisés, et le serveur web en place. Il ne modifie rien. Si le port 3100 est pris, choisissez-en un autre pour `APP_PORT`.

Besoins : 1 Go de RAM libre et 3 Go de disque environ.

## 2. Docker

S'il n'est pas installé : https://docs.docker.com/engine/install/ (paquet officiel, sans impact sur les services existants). Docker Compose v2 est inclus.

## 3. Récupérer le code

Le dépôt est privé. Le plus simple est une **clé de déploiement en lecture seule** :

```sh
ssh-keygen -t ed25519 -f ~/.ssh/daformat_deploy -N ""
cat ~/.ssh/daformat_deploy.pub   # à coller dans GitHub > Settings > Deploy keys du dépôt (lecture seule)
GIT_SSH_COMMAND="ssh -i ~/.ssh/daformat_deploy" git clone git@github.com:guillaumerichard-dronelis/da-format.git /opt/daformat
```

## 4. Configuration

```sh
cd /opt/daformat
cp deploy/env.example deploy/.env
# Générer un mot de passe de base solide :
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" deploy/.env
```

## 5. Lancement

```sh
docker compose -f deploy/docker-compose.yml up -d --build
docker compose -f deploy/docker-compose.yml ps          # app et db doivent être « healthy »
```

Les migrations de base sont appliquées automatiquement à chaque démarrage.

Créer l'organisme et le compte administrateur (une seule fois) :

```sh
docker compose -f deploy/docker-compose.yml run --rm \
  -e ORG_NAME="Nom de l'organisme" -e ADMIN_EMAIL="vous@exemple.fr" -e ADMIN_PASSWORD="mot-de-passe-de-12-caracteres-ou-plus" \
  app node prisma/bootstrap.mjs
```

## Variante : test direct sur un port, sans domaine

Dans `deploy/.env`, ajoutez `APP_BIND=0.0.0.0`, `INSECURE_COOKIES=1` et un `APP_PORT` libre, puis relancez. L'application est alors joignable sur `http://IP-DU-VPS:APP_PORT`. Les échanges ne sont pas chiffrés : à réserver aux essais, puis repasser derrière HTTPS (section suivante) et retirer ces deux lignes.

## 6. Nom de domaine et HTTPS

1. Créez un sous-domaine (ex. `formation.votre-domaine.fr`) avec un enregistrement **A** vers l'IP du VPS (zone DNS chez OVH).
2. **Nginx** : copiez `deploy/nginx-daformat.conf` dans `/etc/nginx/sites-available/daformat`, remplacez le nom de domaine (et le port si besoin), puis :
   ```sh
   sudo ln -s /etc/nginx/sites-available/daformat /etc/nginx/sites-enabled/daformat
   sudo nginx -t && sudo systemctl reload nginx     # « nginx -t » vérifie avant de recharger : les autres sites ne sont pas coupés
   sudo certbot --nginx -d formation.votre-domaine.fr
   ```
   **Caddy** : ajoutez le bloc de `deploy/Caddyfile.example` au Caddyfile, puis `sudo systemctl reload caddy`.

Les cookies de session sont marqués `Secure` : l'application doit être servie en HTTPS.

## Mises à jour

```sh
cd /opt/daformat && git pull && docker compose -f deploy/docker-compose.yml up -d --build
```

## Sauvegardes

Un export complet de la base est écrit chaque jour dans `deploy/backups/` (14 jours conservés). Pensez à copier ce dossier hors du VPS (ex. stockage OVH).

Restaurer une sauvegarde :

```sh
docker compose -f deploy/docker-compose.yml exec -T db pg_restore -U daformat -d daformat --clean --if-exists < deploy/backups/daformat-AAAAMMJJ-HHMM.dump
```

## Arrêt ou désinstallation

```sh
docker compose -f deploy/docker-compose.yml down        # arrête DA-Format, garde les données
docker compose -f deploy/docker-compose.yml down -v     # supprime aussi la base (irréversible)
```
