#!/bin/bash

# OCI Deployment Script
# Usage: ./deploy.sh [node01_ip] [node02_ip]

NODE01_IP=${1:-"158.101.97.129"}
NODE02_IP=${2:-"150.136.4.124"}
SSH_KEY="~/.ssh/id_rsa"
DOCKER_USER=${DOCKER_HUB_USER:-"<your-dockerhub-user>"}

echo "🚀 Starting Deployment to OCI..."

# --- Node-02: Backend ---
echo "📦 Deploying Backend to Node-02 ($NODE02_IP)..."
ssh -i $SSH_KEY opc@$NODE02_IP << EOF
  docker pull $DOCKER_USER/personal-finance-backend:latest
  docker stop pf-backend || true
  docker rm pf-backend || true
  docker run -d --name pf-backend \
    --restart always \
    -p 8081:8081 \
    -e SPRING_PROFILES_ACTIVE=prod \
    -e SPRING_DATASOURCE_URL=jdbc:postgresql://<db-host>:5432/postgres \
    -m 500m --memory-swap 1g \
    $DOCKER_USER/personal-finance-backend:latest
EOF

# --- Node-01: Gateway + AI ---
echo "🌐 Deploying Gateway & AI to Node-01 ($NODE01_IP)..."
ssh -i $SSH_KEY opc@$NODE01_IP << EOF
  # Pull images
  docker pull $DOCKER_USER/personal-finance-gateway:latest
  docker pull $DOCKER_USER/personal-finance-ai:latest

  # Restart AI Service
  docker stop pf-ai || true
  docker rm pf-ai || true
  docker run -d --name pf-ai \
    --restart always \
    -m 256m --memory-swap 512m \
    $DOCKER_USER/personal-finance-ai:latest

  # Restart Gateway (Nginx)
  docker stop pf-gateway || true
  docker rm pf-gateway || true
  docker run -d --name pf-gateway \
    --restart always \
    -p 80:80 -p 443:443 \
    -v /etc/letsencrypt:/etc/letsencrypt:ro \
    $DOCKER_USER/personal-finance-gateway:latest
EOF

echo "✅ Deployment Complete!"
