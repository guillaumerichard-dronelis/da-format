#!/usr/bin/env sh
# Diagnostic en LECTURE SEULE du VPS avant installation de DA-Format.
# Ne modifie rien : liste ce qui tourne déjà pour choisir un port et un mode d'intégration.
echo "== Système";        uname -a; . /etc/os-release 2>/dev/null && echo "$PRETTY_NAME"
echo "== Ressources";     nproc; free -h; df -h / | tail -1
echo "== Docker";         docker --version 2>/dev/null || echo "Docker absent"; docker compose version 2>/dev/null || echo "Docker Compose absent"
echo "== Conteneurs";     docker ps --format '{{.Names}}  {{.Image}}  {{.Ports}}' 2>/dev/null
echo "== Serveurs web";   for s in nginx apache2 httpd caddy traefik; do systemctl is-active --quiet "$s" 2>/dev/null && echo "$s actif"; done
echo "== Ports écoutés";  (ss -ltnp 2>/dev/null || netstat -ltnp 2>/dev/null) | awk 'NR==1 || /LISTEN/'
echo "== Port 3100";      (ss -ltn 2>/dev/null | grep -q ':3100 ') && echo "3100 OCCUPÉ : choisir un autre APP_PORT" || echo "3100 libre"
