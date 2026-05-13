# 🚀 OCI Deployment Plan: 2-Node Fixed-Resource Cluster (Supabase Auth)

This document defines the production deployment strategy for the Personal Finance V2 backend ecosystem on Oracle Cloud Infrastructure (OCI), utilizing the **two** "Always Free" AMD Micro instances allowed by OCI.

## 1. System Architecture (2-Node Model)

We are deploying a containerized backend cluster across two `VM.Standard.E2.1.Micro` instances. Authentication is externalized to Supabase Auth to minimize local memory overhead.

| Node ID | Service | Instance Type | Memory Cap | Base Image | Roles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node-01** | `nginx` + `python-ai` | E2.1.Micro (AMD) | 1 GB | `nginx:alpine` / `python:3.11-slim` | Gateway, SSL, Receipt Service |
| **Node-02** | `spring-backend` | E2.1.Micro (AMD) | 1 GB | `eclipse-temurin:17-jdk-alpine` | Business Logic, JWT Validation |

---

## 2. Resource Management & Cost Control

### 🛡️ Zero-Scale Policy
This deployment is strictly capped at these two physical AMD Micro nodes. No auto-scaling or paid resources will be provisioned.

### 💾 Memory & Swap Strategy
Each node is configured with a **2GB Swap File** as a mandatory safety net. This ensures stability on 1GB RAM instances.

---

## 2. Resource Management & Cost Control

### 🛡️ Zero-Scale Policy
To prevent unexpected costs, this deployment explicitly disables all auto-scaling features. The infrastructure is capped at the two physical AMD Micro nodes provided by the OCI Free Tier.

### 💾 Swap Management
Each node is configured with a **2GB Swap File**. This is the hard limit for memory overflow. If services exceed Physical RAM + Swap, they will be restarted rather than scaling out to paid instances.

---

## 2. Infrastructure Layer (Terraform)

### Network Topology
- **VCN**: `vcn-personal-finance` (10.0.0.0/16)
- **Subnet**: Single Public Subnet in `US-ASHBURN-AD-3` (Standard AMD AD).
- **Security Lists**:
    - **Port 80/443**: Inbound from Internet to Node-01.
    - **Port 22**: Inbound for SSH (Restricted).
    - **Internal**: Node-01 can reach Node-02 on Port 8081 (Backend).

### Provisioning
- **Shape**: `VM.Standard.E2.1.Micro`.
- **Image**: Oracle Linux 9.
- **Cloud-init**:
    - Installs Docker Engine & Compose.
    - Configures a **2GB Swap File** for stability.
    - Sets `vm.swappiness=10` to prioritize physical RAM.

---

## 3. Lean CI/CD Pipeline (GitHub Actions)

To maintain a $0 footprint, we use a simple build-and-push pipeline:
1.  **Build**: GitHub Actions builds the Docker images for Backend and Python AI.
2.  **Push**: Images are pushed to **Docker Hub (Private Repositories)**.
3.  **Deploy**: A `deploy.sh` script on the OCI nodes pulls the latest images and restarts containers via `docker-compose up -d`.

---

## 4. SSL & Security (Node-01)

- **SSL**: Let's Encrypt certificates managed via `certbot` in a separate container or as a cron job on the host.
- **Firewall**: 
    - `ufw` on the host to lock down everything except 80, 443, and restricted 22.
    - OCI Security List as the secondary (cloud-level) layer.

---

## 3. Authentication Migration (COMPLETED)

We are removing Keycloak to save ~400MB of RAM. 

### Implementation Strategy
1.  **Frontend**: Replace `@keycloak/keycloak-js` with `@supabase/supabase-js`.
2.  **Backend**: Replace Keycloak Spring Security Adapter with a standard JWT Resource Server configured for Supabase.
3.  **JWT Validation**: The Spring Boot backend will validate tokens using the Supabase JWT Secret.

---

## 5. Strict Resource Budgeting

To ensure stability on 1GB RAM nodes, we implement strict resource budgeting.

### ☕ Node-02: Spring Boot Optimization
- **JVM Flags**:
  ```bash
  -XX:+UseG1GC \
  -XX:MaxRAMPercentage=75.0 \
  -XX:InitialRAMPercentage=50.0 \
  -Xss512k
  ```
- **Rationale**: Dedicating Node-02 entirely to the JVM allows it to use ~750MB of physical RAM safely.

### 🐍 Node-01: Python + Nginx Optimization
- **Nginx**: Alpine-based to keep footprint under 50MB.
- **Python**: 
  - `PYTHONDONTWRITEBYTECODE=1`
  - Limited to 2 Gunicorn workers to keep memory under 300MB.

### 🐳 Docker Constraints
```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          memory: 850M
  python-ai:
    deploy:
      resources:
        limits:
          memory: 400M
```

---

## 5. External Managed Services

- **Frontend**: Vercel (Free Tier).
- **Authentication**: Supabase Auth (Free Tier).
- **Database**: Supabase Postgres (Free Tier).
- **Storage**: Supabase Storage (Free Tier).
- **DNS**: Cloudflare (Free Tier).

## 7. Monitoring & Stability

### 🛠️ Self-Healing
Containers are configured with `restart: always`. If the Spring Boot JVM crashes due to memory pressure, Docker will immediately restart it. The 2GB Swap ensures the OS doesn't kill the process prematurely.

### 📈 Cost Monitoring
- **OCI Budgets**: Set a hard alert at $0.01 to catch any unintentional resource usage immediately.
- **Auto-Stop**: If the trial period ends or free credits are exhausted, the instances must remain on the "Always Free" shapes to avoid conversion to paid accounts.
