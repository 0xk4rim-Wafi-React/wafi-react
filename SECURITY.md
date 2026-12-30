# Security Policy

## Reporting a Vulnerability

Wafi-React takes security seriously. If you discover a security vulnerability, **please report it privately** via:

> **GitHub Private Vulnerability Reporting**  
> https://github.com/0xk4rim-Wafi-React/wafi-react/security/advisories/new

This is the **primary and preferred channel**. It ensures:
- Direct notification to the security team
- Private collaboration on fix and disclosure timeline
- Coordinated public advisory (CVE if applicable) after fix is released

---

## What to Include

Please provide:
- Description of the vulnerability
- Steps to reproduce (minimal PoC if possible)
- Affected component(s) (core, sdk, api, cli, edge, console)
- Potential impact
- Any suggested mitigation

---

## Response Timeline

| Phase | Target |
|-------|--------|
| Acknowledgment | ≤ 48 hours |
| Triage & severity assessment | ≤ 5 business days |
| Fix development | Based on severity (Critical ≤ 7 days, High ≤ 14 days, Medium ≤ 30 days, Low ≤ 90 days) |
| Coordinated disclosure | After fix released + reasonable user update window |

---

## Supported Versions

Only the **latest main branch** receives security fixes. No LTS branches.

---

## Security Architecture Highlights

- **Signed manifests (JWS)** — Agents verify control plane signatures via JWKS before applying policy
- **WebAuthn rollback** — Double-confirmation (hardware credential + typed keyword) for any rollback
- **Survival allowlist** — Critical infrastructure domains (DNS, NTP, monitoring, payment) never blocked
- **RBAC** — `viewer` | `operator` | `approver` | `admin` with least-privilege guards
- **Immutable audit log** — All state-changing actions recorded
- **Key rotation** — 24h grace period, automatic JWKS update

---

## Scope

This policy covers the Wafi-React monorepo (all packages). Dependencies are governed by their own security policies.

---

## TODO

> **Note** : Si une adresse email de sécurité dédiée (ex. `security@wafi.example`) doit être ajoutée ultérieurement, mettre à jour ce fichier et la page GitHub Security Advisories.