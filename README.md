# TrustChain

TrustChain is an event-driven economic coordination platform that protects open-source software supply chains by linking upstream libraries and downstream applications through automated USD migration bounties, grant stream controls, cryptographic release verification, and cloud-persisted workspaces.

## Problem Statement

Modern software ecosystems rely on deep chains of open-source dependencies. When a critical upstream library discovers a vulnerability or ships a breaking security patch:
1. **Stalled Downstream Migrations:** Downstream maintainers lack immediate financial incentives or automated coordination to prioritize urgent upgrades.
2. **Manual, Unverified Bounties:** Existing grant and bounty systems rely on manual review, slow payouts, and trust-based webhook ingestion without cryptographic verification.
3. **Hidden Domino Effects:** Fixing a direct dependency often fails to trigger coordinated updates across second- and third-order downstream consumers.

## Solution & Problem Statement Alignment

TrustChain solves these coordination failures with four integrated layers:

1. **Interactive Dependency DAG (`frontend/`):** Visualizes upstream libraries, downstream applications, live escrow totals in USD (`$`), and cascading rule states using React Flow (`@xyflow/react`).
2. **Conditional Automated Escrow Rules (`When / If / Then`):** Downstream projects lock USD bounties (`RELEASE_BOUNTY`), configure recurring grant stream circuit breakers (`PAUSE_STREAM`), or emit downstream alerts (`EMIT_SIGNAL`) tied to `CRITICAL_RELEASE`, `SECURITY_ADVISORY`, or chained `COMMITMENT_SETTLED` triggers.
3. **Cryptographic Webhook & EIP-712 Verification (`backend/`):**
   - Verifies incoming GitHub webhooks (`release`, `security_advisory`, `pull_request`) using raw-body **HMAC-SHA256** and constant-time comparison (`crypto.timingSafeEqual`), rejecting forged payloads with `HTTP 401`.
   - Signs and verifies **EIP-712** typed attestations (`ReleaseAttestation` and `PRApprovalAttestation`) using `ethers` v6 ECDSA signatures.
4. **Chained Automation Relayer & Cloud Persistence (`contracts/` + Firebase):**
   - Settling an upstream rule automatically triggers chained downstream rules in a domino cascade.
   - Integrates **Firebase Authentication (Google Sign-In)** and **Cloud Firestore** (with `firebase-blueprint.json` schema validation and Eight Pillars `firestore.rules`) so authenticated users persist and restore their workspaces across devices.

## Repository Structure

```text
├── frontend/               # React 19 + TypeScript + Vite + Tailwind CSS v4 + React Flow + Firebase SDK
├── backend/                # Express + Node crypto HMAC + Ethers v6 EIP-712 ProtocolEngine API
├── contracts/              # Solidity ^0.8.20 reference contracts (DependencyRegistry, CommitmentEngine, EscrowVault)
├── firestore.rules         # Hardened Firestore security rules (validated by @firebase/eslint-plugin-security-rules)
├── firebase-blueprint.json # Entity & collection schema blueprint
├── server.ts               # Unified root entry point (Express API + Vite middleware on port 3000)
└── package.json            # Root scripts (dev, build, lint, test)
```

## Security, Accessibility & Testing

- **Security:** Constant-time HMAC verification, EIP-712 ECDSA signature recovery, strict `firestore.rules` with PII isolation and schema bounds, HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`), and input validation across all API routes.
- **Accessibility:** Keyboard-accessible navigation with skip-to-content links, ARIA `tablist`/`tab`/`dialog` semantics, explicit form `<label htmlFor>` bindings, `aria-live` status banners, and high-contrast light-mode semantic colors.
- **Testing:** Automated unit and HTTP integration tests covering protocol escrow math, DAG cycle rejection, HMAC forgery rejection, EIP-712 verification, API routes, and payload sanitization (`npm test`).

## Running Locally

### Unified Server (Port `3000`)

```bash
npm install
npm test
npm run dev
```

### Separate Frontend (`5173`) & Backend (`4000`)

```bash
# Terminal 1: Backend
cd backend && cp .env.example .env && npm install && npm test && npm run dev

# Terminal 2: Frontend
cd frontend && cp .env.example .env && npm install && npm test && npm run dev
```
