# TAYO — RESEND CUSTOM DOMAIN SETUP INSTRUCTIONS
**Status:** `USER_ACTION_REQUIRED: RESEND_DOMAIN_VERIFICATION`  
**Provider:** Resend Transactional Email (`api.resend.com`)  
**Current Active Sender:** Sandbox fallback (`onboarding@resend.dev`)  
**Date:** 2026-10-07  

---

## 1. Executive Summary

During the V15 reality audit, a direct query to the Resend API (`GET https://api.resend.com/domains`) returned:
```json
{
  "object": "list",
  "has_more": false,
  "data": []
}
```

No verified custom domain currently exists on this Resend account. TAYO is currently utilizing the default sandbox domain (`onboarding@resend.dev`). While this allows testing transactional notifications to the account owner's registered address, **delivering transactional notifications (e.g., account verification, sign-in alerts) to external beta students requires a verified custom domain**.

---

## 2. Step-by-Step Domain Registration Procedure

### Step 1: Add Domain in Resend Console
1. Navigate to [Resend Domains Dashboard](https://resend.com/domains).
2. Click **"Add Domain"**.
3. Enter your product domain (e.g., `notifications.tayo.ai`, `mail.tayo.edu`, or `tayo.io`).
4. Select your preferred region (e.g., `us-east-1`).

### Step 2: Configure DNS Records in Your Registrar
Resend will supply exact, unique cryptographic DNS records. You must add these records to your DNS provider (Cloudflare, Namecheap, Route 53, etc.):

| Type | Name / Host | Value / Target | Priority | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| **TXT** | `_dmarc.<your-subdomain>` | `v=DMARC1; p=none;` | - | DMARC Policy |
| **MX** | `<your-subdomain>` | `feedback-smtp.us-east-1.amazonses.com` | `10` | Inbound Mail Routing |
| **TXT** | `resend._domainkey.<your-subdomain>` | *(Supplied by Resend Console)* | - | DKIM Signature |
| **TXT** | `<your-subdomain>` | `v=spf1 include:amazonses.com ~all` | - | SPF Authentication |

> **IMPORTANT:** Do NOT invent DKIM keys. Use only the exact cryptographic public keys generated for your domain inside the Resend console.

### Step 3: Verify DNS in Resend
1. Return to the [Resend Domains](https://resend.com/domains) page.
2. Click **"Verify DNS Records"**.
3. Once the status shows **"Verified"**, update your TAYO `.env` file:
   ```bash
   RESEND_FROM_EMAIL="TAYO Team <support@your-domain.com>"
   ```

---

## 3. Security & Governance Boundaries

- **AUTO_SEND=false Enforced**: Even after custom domain verification, automated cold emailing remains prohibited. Resend will strictly be used for authentic transactional notices (system alerts, password reset, human approval receipts).
