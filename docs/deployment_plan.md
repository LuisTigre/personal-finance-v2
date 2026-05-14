# 🚀 Render Deployment Plan: Consolidated Architecture

This document defines the production deployment strategy for the Personal Finance V2 ecosystem on **Render**, focusing on resource efficiency and a simplified "consolidated" backend.

## 1. System Architecture

The application is deployed as two distinct Render services. All business logic, including receipt AI processing, is consolidated into the Java backend to minimize inter-service overhead.

| Service | Type | Plan | Memory Limit | Base Image | Roles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Backend** | Web Service | Starter | 512MB - 1GB | `jre-alpine` | API, DB Migrations, AI Processing (OCR) |
| **Frontend** | Web Service | Static/Starter | 512MB | `nginx:alpine` | React UI, Routing |

---

## 2. Resource Optimization (Java Backend)

To ensure stability on Render's efficient instances, the backend is optimized for a small memory footprint.

### 🛡️ JVM Strategy
- **Garbage Collector**: Switched to `SerialGC` (`-XX:+UseSerialGC`). This is highly optimized for heaps under 2GB and reduces the memory overhead of the GC threads themselves.
- **Thread Stack**: Reduced to 256k (`-Xss256k`) to save memory for high-concurrency scenarios.
- **Metaspace**: Capped at 128MB (`-XX:MaxMetaspaceSize=128m`) to prevent fragmentation.
- **Container Awareness**: Configured to use 80% of container RAM (`-XX:MaxRAMPercentage=80.0`).

### 💾 Application Thinning
- **JMX Disabled**: Saves ~20-30MB of RAM by removing runtime monitoring overhead.
- **Logging**: Set to `INFO` level in production to reduce string buffering and memory usage.
- **Flyway**: Migrations run on startup, ensuring the database is always in sync with the code.

---

## 3. Simplified CI/CD (GitHub Actions)

The deployment pipeline is triggered on every push to the `main` branch.

1.  **Build & Push**: GitHub builds two Docker images (Backend and Frontend) and pushes them to Docker Hub.
2.  **Render Trigger**: The workflow sends a `GET` request to Render's **Deploy Hooks**.
3.  **Zero-Downtime Deploy**: Render performs a rolling update, pulling the new images and swapping the traffic once healthy.

---

## 4. External Managed Services

To maintain a zero-cost or low-cost footprint, we utilize specialized managed services:

- **Authentication**: Supabase Auth (Free Tier).
- **Database**: Supabase Postgres (Free Tier).
- **Storage**: Supabase Storage (Free Tier).
- **AI Processing**: Ollama (Self-hosted or Render-attached) accessible via `OLLAMA_API_URL`.

---

## 5. Environment Configuration

### Required Secrets (GitHub)
- `DOCKER_HUB_USERNAME` / `DOCKER_HUB_TOKEN`
- `RENDER_BACKEND_DEPLOY_HOOK`
- `RENDER_FRONTEND_DEPLOY_HOOK`

### Backend Environment Variables (Render)
- `SPRING_PROFILES_ACTIVE=prod`
- `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASS`
- `JWT_ISSUER` (Supabase Project URL)
- `OLLAMA_API_URL`
- `OLLAMA_MODEL=llama3.2-vision`
