# 🚀 OCI Deployment Plan: 2-Node Lean Cluster (Supabase Auth)

This document defines the production deployment strategy for the Personal Finance V2 backend ecosystem on Oracle Cloud Infrastructure (OCI), optimized for the "Always Free" AMD Micro tier.

## 1. System Architecture (2-Node Model)

We are deploying a containerized backend cluster across two `VM.Standard.E2.1.Micro` instances. Authentication is externalized to Supabase Auth to minimize memory usage on the OCI nodes.

### Node Distribution

| Node ID | Service | Instance Type | Memory Cap | Base Image | Roles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node-01** | `nginx` + `python-ai` | E2.1.Micro (AMD) | 1 GB | `nginx:alpine` / `python:3.11-slim` | Gateway, SSL, Receipt Service, Orchestrator |
| **Node-02** | `spring-backend` | E2.1.Micro (AMD) | 1 GB | `eclipse-temurin:17-jdk-alpine` | Business Logic, Supabase JWT Validation |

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
    - Configures a **2GB Swap File** on each node for stability.

---

## 3. Authentication Migration (COMPLETED)

We are removing Keycloak to save ~400MB of RAM. 

### Implementation Strategy
1.  **Frontend**: Replace `@keycloak/keycloak-js` with `@supabase/supabase-js`.
2.  **Backend**: Replace Keycloak Spring Security Adapter with a standard JWT Resource Server configured for Supabase.
3.  **JWT Validation**: The Spring Boot backend will validate tokens using the Supabase JWT Secret.

---

## 4. Memory Optimization Strategy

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

- **Frontend**: Vercel.
- **Authentication**: Supabase Auth.
- **Database**: Supabase Postgres.
- **Storage**: Supabase Storage.
- **DNS**: Cloudflare.
