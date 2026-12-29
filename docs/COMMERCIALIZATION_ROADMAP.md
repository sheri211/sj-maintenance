# SJ Maintenance — Commercial Productization Roadmap

**Status:** Engineering plan; not a declaration that the product is commercially released.  
**Working branch:** `feature/automotive-ai-core`  
**Promotion PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12) — open, not merged.  
**Decision rule:** no paid entitlement is granted by a client-side flag, local storage value, edited request, or unverified webhook.

## 1. Commercial release definition

SJ Maintenance may be called commercially released only when all applicable gates below are evidenced:

- A production identity, organization and role model is deployed and passes tenant-isolation tests.
- A trusted server-side billing integration verifies provider webhooks, deduplicates events, records subscription state and computes entitlements.
- The application reads entitlements from the trusted backend; clients cannot grant or extend plans.
- Production backup/sync is deployed, tested across real devices and has documented recovery and deletion behavior.
- Privacy notices, terms, support and refund/cancellation flows are published for the launch markets.
- Every bundled dataset and dependency has a recorded license/attribution and commercial redistribution review.
- Release artifacts are built from a tagged commit, signed with owner-controlled keys/certificates, checksummed and accompanied by upgrade/rollback instructions.
- Security, accessibility, localization and platform acceptance gates pass on the release candidate.
- Automotive capabilities are marketed only within the tested vehicle, ECU, adapter and data-source scope.

## 2. Proposed plans — product proposal, not active billing

Do not publish prices or activate checkout until merchant onboarding, tax treatment, refund rules, provider fees and market-specific legal review are complete.

| Plan | Intended customer | Candidate capabilities | Entitlement boundary |
|---|---|---|---|
| Free | Individual owner | Local garage, basic service log, reminders, manual backup, limited generic vehicle lookup | No paid cloud AI, workshop multi-user features or premium data |
| Plus | Individual owner | Multi-device cloud backup, expanded history/reports, optional AI usage allowance | Cloud and AI limits enforced server-side |
| Workshop | Independent repair shop | Customer/work-order/invoice/parts workflows, staff seats, organization roles, audit trail and exports | Organization-scoped records and seat limits |
| Fleet | Fleet operator | Multiple vehicles, team roles, fleet reports, maintenance oversight and controlled exports | Fleet size, seats and usage limits enforced server-side |

Plan names and included features are subject to product-owner approval. No prices are assumed.

## 3. Entitlement and billing architecture

The existing PostgreSQL core migration contains server-owned billing/entitlement foundations. It is not, by itself, a production payment integration.

Required implementation sequence:

1. Define a versioned entitlement catalogue (feature key, plan, limits, effective period, market and policy version).
2. Keep provider customer IDs, subscription IDs, invoices, payment-event IDs and entitlement grants on the server only.
3. Add a verified webhook endpoint with signature verification, timestamp/replay checks, idempotency keys and event ordering protection.
4. Map provider events to a canonical subscription state machine: trialing, active, past_due, paused, canceled, expired and refunded/disputed where supported.
5. Compute effective entitlements server-side; never trust a plan name or entitlement list supplied by the app.
6. Add customer self-service for cancellation, renewal status and billing portal access through provider-hosted flows.
7. Add audit events for every entitlement transition, with no payment-card data stored by SJ.
8. Test duplicate, delayed, out-of-order, forged and replayed webhook events, plus payment failure, cancellation, refund and account deletion.
9. Add rate/usage limits and cost budgets for cloud AI and external data providers before paid access is enabled.

**Security invariant:** service-role credentials and payment-provider secrets stay in server/deployment secret storage. They must never be embedded in Android, desktop, PWA, source maps or repository files.

## 4. Data and AI commercial policy

- Continue with sources whose licenses permit the exact intended use and redistribution.
- Keep CC BY, ODbL, CC0 and government datasets separated where license obligations require it; publish attribution and source revisions.
- NHTSA vPIC/recall/complaint coverage is U.S.-scope and must not be marketed as global VIN/OEM coverage.
- Do not bundle paid OEM manuals, wiring diagrams, torque tables, parts catalogues or proprietary fitment data without explicit rights.
- Every technical record must retain source, revision, market, vehicle applicability, license and verification state.
- AI output must distinguish observations, sourced facts and hypotheses. If exact applicability or a reliable source is missing, it must abstain rather than invent a specification.
- Any paid AI feature needs per-account quotas, cost ceilings, abuse protection and a clear notice about data sent to the configured provider.

## 5. Production operations

Required before launch:

- Owner-controlled production backend with separate development, staging and production environments.
- Automated migrations with reviewed rollback/forward-fix procedure.
- Centralized error reporting and health monitoring without secrets, raw VINs, plates or unnecessary customer data.
- Encrypted backups, retention policy, restore drills and documented recovery objectives.
- Account export and deletion workflows; support contact and incident-response procedure.
- Dependency/SBOM and license inventory, vulnerability response process and release provenance.
- Signed Android release, signed Windows installer, macOS signing/notarization and Apple distribution signing when those platforms are offered.
- Install, upgrade, uninstall, offline, low-storage and restore testing on representative physical devices.

## 6. Current known external dependencies

| Dependency | Needed for | Current status |
|---|---|---|
| Merchant/payment provider account and verification | Live subscriptions and payment collection | Owner action required |
| Production Supabase project and approved migrations | Hosted identity, organization data and cloud sync | Owner action required |
| Production deployment secrets | Trusted billing, AI and backend integrations | Owner action required |
| Permanent Android signing key | Update-safe Android distribution | Owner action required |
| Windows signing certificate | Trusted Windows installer distribution | Owner action required |
| Apple Developer signing/provisioning | iOS distribution | Owner action required |
| Physical OBD adapters and representative vehicles | Hardware validation claims | Owner access required |
| OEM data licenses | Proprietary repair/fitment/vehicle-specific content | Not available; open-data scope only |
| Independent security and legal review | Production assurance and launch-market compliance | Not completed |

## 7. Engineering work that must continue without waiting for owner inputs

- Implement and test server-side entitlement evaluation and deny-by-default authorization.
- Build billing provider adapter interfaces and a sandbox-only test harness without fabricated live transactions.
- Add webhook verification/idempotency tests before a provider is selected.
- Complete cloud backup encryption/key-management design and deletion/restore tests.
- Complete account export/deletion and privacy data inventory.
- Add commercial license/SBOM automation and CI release provenance.
- Fix stale status documentation so all reported HEADs and CI evidence refer to the same commit.
- Complete UI, RTL/LTR, accessibility and platform E2E coverage.
- Keep all paid features disabled until a real provider and production environment are configured and verified.

## 8. Release decision

Current state remains **pre-release / not commercially launched**. A successful CI run or a generated installer does not satisfy payment, legal, signing, production infrastructure, hardware validation or operational readiness. The owner must explicitly approve merchant activation and production release; credentials must be entered only into protected provider/deployment settings.
