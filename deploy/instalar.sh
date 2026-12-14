#!/usr/bin/env bash
# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.
# Prepara a VM da Oracle (Ubuntu 24.04) para o F-PluvIA Metropolitan. Rode uma vez, de dentro da pasta do projeto:
#   ./deploy/instalar.sh seu-subdominio.duckdns.org
set -euo pipefail
DOMINIO="${1:?Uso: ./deploy/instalar.sh seu-subdominio.duckdns.org}"
PASTA="$(cd "$(dirname "$0")/.." && pwd)"
USUARIO="$(whoami)"

echo "== Pacotes do sistema"
sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg openssl procps nano unzip postgresql debian-keyring debian-archive-keyring apt-transport-https netfilter-persistent

echo "== Node.js 22"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "== Caddy (HTTPS automático)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi

echo "== Firewall interno do Ubuntu da Oracle: portas 80 e 443"
for PORTA in 443 80; do
  sudo iptables -C INPUT -p tcp --dport "$PORTA" -m state --state NEW -j ACCEPT 2>/dev/null \
    || sudo iptables -I INPUT 1 -p tcp --dport "$PORTA" -m state --state NEW -j ACCEPT
done
sudo netfilter-persistent save

echo "== Memória de troca (swap), se a VM tiver pouca RAM"
if [ "$(free -m | awk '/Mem:/{print $2}')" -lt 3000 ] && ! swapon --show | grep -q swapfile; then
  sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "== Postgres e arquivo .env"
if [ ! -f "$PASTA/.env" ]; then
  SENHA_BANCO="$(openssl rand -hex 16)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE USER fpluvia WITH PASSWORD '$SENHA_BANCO';"
  sudo -u postgres createdb -O fpluvia fpluvia
  umask 077
  cat > "$PASTA/.env" <<ENV
DATABASE_URL=postgresql://fpluvia:$SENHA_BANCO@127.0.0.1:5432/fpluvia
BETTER_AUTH_URL=https://$DOMINIO
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
VITE_AUTH_ENABLED=true
# E-mail do administrador (entra pelo Google com ele)
ADMIN_EMAIL=
NITRO_PRESET=node-server
PORT=3000
HOST=127.0.0.1
# Login com Google: preencha com o cliente OAuth do Google Auth Platform e rode bash deploy/atualizar.sh
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
ENV
  echo "   .env criado (permissão 600). A senha do banco ficou só nele."
else
  echo "   .env já existe; mantido."
fi

echo "== Serviço do sistema (systemd)"
sed -e "s#__PASTA__#$PASTA#g" -e "s#__USUARIO__#$USUARIO#g" "$PASTA/deploy/fpluvia.service" | sudo tee /etc/systemd/system/fpluvia.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable fpluvia

echo "== Caddy para $DOMINIO"
sed "s#__DOMINIO__#$DOMINIO#g" "$PASTA/deploy/Caddyfile" | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo systemctl reload caddy || sudo systemctl restart caddy

echo "== Primeira compilação"
bash "$PASTA/deploy/atualizar.sh"
echo
echo "Pronto: https://$DOMINIO  (o certificado HTTPS pode levar um minuto na primeira vez)"
