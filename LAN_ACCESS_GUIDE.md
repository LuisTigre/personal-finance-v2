# LAN Access & Authentication Troubleshooting Guide

This document explains how to correctly access the Personal Finance application from other devices on your local network (LAN) and how to resolve common authentication loops.

## 🚀 Correct Access URLs

To ensure cookies and sessions work correctly across the App and the Admin Console, **always use the same host and port (5174)**.

| Component | Correct URL (Replace `<IP>` with `192.168.8.157`) | Avoid Using |
| :--- | :--- | :--- |
| **Application** | `https://<IP>:5174/transactions` | `http://localhost:5174` |
| **Keycloak Admin** | `https://<IP>:5174/admin/` | `http://localhost:8080/admin` |

> [!IMPORTANT]
> **Never mix HTTP and HTTPS**. If you log in via HTTPS and then try to access `http://localhost:8080/admin`, you will trigger an infinite redirect loop (`ERR_TOO_MANY_REDIRECTS`) because the browser will refuse to send "Secure" cookies over a non-secure connection.

---

## 🛠 Required Configuration (Already Implemented)

The following settings in `apps/frontend/vite.config.ts` are critical for Keycloak to work behind the Vite proxy on a LAN IP:

1.  **`changeOrigin: false`**: Keycloak must see the original `Host` header sent by your browser (e.g., `192.168.8.157:5174`). If Vite changes this to `localhost`, Keycloak will generate incorrect redirect URLs.
2.  **`X-Forwarded-Host`**: Explicitly passed to tell Keycloak the public-facing domain.
3.  **`X-Forwarded-Port: '5174'`**: Hardcoded to ensure Keycloak doesn't "strip" the port and try to redirect you to port 443.

---

## 🔍 Troubleshooting "Restart Login" or "Already Logged In" Loops

If you see the error **"Restart login cookie not found"** or get stuck in a loop, follow these steps:

### 1. Clear Site Data for the IP Address
Browsers store separate cookies for `localhost` and your IP. If you clear data for `localhost` but are visiting the IP, the problem will persist.
*   Open DevTools (**F12**) on the failing page.
*   Go to **Application** -> **Storage**.
*   Click **"Clear site data"**.

### 2. Check Keycloak Logs
Run this command to see why Keycloak is rejecting the session:
```powershell
docker logs persfinance_keycloak --tail 50
```
*   Look for `error="cookie_not_found"`: Usually fixed by clearing site data.
*   Look for `error="already_logged_in"`: Usually means multiple tabs are trying to log in at once or you have a stale session from another domain.

### 3. Google Login
Google Login (`VITE_ENABLE_GOOGLE_LOGIN`) is currently **disabled** in `.env.local`. 
*   **Why?** Google requires the redirect URI (the IP address) to be manually whitelisted in the Google Cloud Console. 
*   **Fix**: If you enable it, ensure `https://192.168.8.157:5174/realms/PersonalFinance/broker/google/endpoint` is added to your Google OAuth client authorized redirect URIs.

---

## 📝 Common Fix Summary
If everything fails, the "Nuclear Option" is:
1. Stop the frontend (`Ctrl+C` in the terminal).
2. Clear all browser data for the IP address.
3. Open a **new Incognito window**.
4. Restart the frontend with `.\dev.ps1`.
