# ARGUS — Website Security Intelligence & Fix-Verification SaaS

> **Always aware. Always ahead.**  
> Continuous passive vulnerability detection, evidence-grounded AI remediation, and scan-to-scan fix verification for indie developers, startups, and web agencies.

---

## Core Architecture (`Detection → Understanding → Remediation → Verification`)

1. **Authorized Ownership & SSRF Shield:** Users verify domain ownership via cryptographic `DNS TXT` (`argus-verify=...`) or `/.well-known/argus-verify.txt` before scanning. Outbound requests resolve DNS and block loopback, private RFC1918, link-local, and cloud metadata IPs (`169.254.169.254`).
2. **Passive Security Scanner Engine:** Non-intrusive checks across TLS/SSL certificates & protocols, HTTP security headers (`HSTS`, `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), cookie flags (`Secure`, `HttpOnly`, `SameSite`), and signature-verified exposed paths (`/.env`, `/.git/HEAD`), generating a deterministic `0–100` risk score.
3. **Scan-to-Scan Fix Verification:** Every finding is hashed via `SHA-256(rule_id + affected_url)`. Consecutive scans automatically classify findings as **`NEW`**, **`RECURRING`**, or **`RESOLVED`**, with one-click Markdown audit report exports.
4. **Evidence-Grounded AI Advisor:** Uses Groq (`openai/gpt-oss-120b`) strictly over structured scanner evidence JSON—with PostgreSQL/SQLite response caching and `PRO`/`AGENCY` plan gating.
5. **DevSecOps Pipeline & Cloud-Native Packaging:** Multi-stage Docker builds, Docker Compose stack, Kubernetes manifests (`ConfigMap`, `Secret`, `Deployment` with liveness/readiness probes), and GitHub Actions CI (`Pytest`, `Bandit SAST`, `pip-audit`, `Trivy`, and `npm audit`).

---

## Tech Stack

- **Backend:** Python 3.11, FastAPI, SQLAlchemy, Pydantic v2, PyJWT, Bcrypt, HTTPX
- **Database:** PostgreSQL 16 (Production) / SQLite (Local Development)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **AI & Billing:** Groq Chat Completions API, Razorpay Orders + HMAC-SHA256 Verification
- **DevSecOps:** Docker, Docker Compose, Kubernetes (`k8s/`), GitHub Actions, Bandit, pip-audit, Trivy

---

## Quick Local Setup

### 1. Backend (`http://localhost:8000`)
```bash
cd backend
python -m venv venv
# Windows: .\venv\Scripts\activate | Linux/Mac: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

### 2. Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

### 3. Full-Stack Docker Compose
```bash
docker compose up --build
```