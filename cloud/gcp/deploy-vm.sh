#!/usr/bin/env bash
# ============================================================
# OMNI EXPRESS — one-time Google Cloud VM setup.
# Creates a small always-on VM that runs the app + WhatsApp bridge 24/7.
# Run from a machine with the gcloud CLI installed and authenticated:
#   gcloud auth login
#   bash cloud/gcp/deploy-vm.sh
# Full walkthrough: docs/GOOGLE-CLOUD.md
# ============================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:?Set PROJECT_ID=your-gcp-project-id}"
ZONE="${ZONE:-europe-west1-b}"          # close-ish to Zimbabwe; africa-south1-a if available
VM_NAME="${VM_NAME:-omni-express}"
MACHINE="${MACHINE:-e2-small}"          # 2 GB RAM — enough for app + headless Chromium

gcloud config set project "$PROJECT_ID"

# A static IP so the address printed at the end never changes.
gcloud compute addresses create "$VM_NAME-ip" --region="${ZONE%-*}" 2>/dev/null || true
STATIC_IP=$(gcloud compute addresses describe "$VM_NAME-ip" --region="${ZONE%-*}" --format='value(address)')

# Debian VM with Docker installed on first boot.
gcloud compute instances create "$VM_NAME" \
  --zone="$ZONE" \
  --machine-type="$MACHINE" \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=20GB \
  --address="$STATIC_IP" \
  --tags=http-server \
  --metadata=startup-script='#!/bin/bash
    if ! command -v docker >/dev/null; then
      apt-get update && apt-get install -y ca-certificates curl
      install -m 0755 -d /etc/apt/keyrings
      curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
      echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
      apt-get update && apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    fi'

# Allow web traffic in.
gcloud compute firewall-rules create allow-omni-http \
  --allow=tcp:80 --target-tags=http-server 2>/dev/null || true

echo ""
echo "============================================================"
echo "VM ready. Next (see docs/GOOGLE-CLOUD.md for detail):"
echo "  1. Copy the project up:   gcloud compute scp --recurse . $VM_NAME:~/omni --zone=$ZONE"
echo "  2. SSH in:                gcloud compute ssh $VM_NAME --zone=$ZONE"
echo "  3. Start it:              cd ~/omni && sudo docker compose up -d --build"
echo "  4. Show the QR:           sudo docker compose logs -f bridge"
echo "     Scan it from the OMNI number's phone (Linked Devices)."
echo ""
echo "  App URL:  http://$STATIC_IP   (open it to run the setup wizard)"
echo "============================================================"
