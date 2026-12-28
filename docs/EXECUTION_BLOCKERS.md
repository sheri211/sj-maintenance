# SJ Maintenance — Owner-Controlled Blockers Registry

**Last updated:** 2026-12-28  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Working branch:** `feature/automotive-ai-core`  
**Verified implementation HEAD before this registry update:** `fceed6a4dbf7cacc464b1738a50b27eabd3a1d8c`  
**Associated PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12) — open, not merged

## Purpose and rules

This file records only actions that genuinely require the repository owner, a physical device, a paid account, a legal decision or an independent external party. Incomplete application code, missing tests, backend features and ordinary engineering work are **not** owner blockers and must continue to be implemented.

Never send passwords, private keys, signing keys or service-role credentials in chat. Put secrets only in the relevant protected GitHub Actions secret store or deployment secret manager. Never commit secrets.

## Owner-controlled requirements

| ID | Requirement | Exact owner action | Impact | Status |
|---|---|---|---|---|
| ANDROID-KEYS | Stable Android signing identity | Create/secure a release keystore and configure GitHub Actions secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Do not upload the keystore to the repository. | Required for update-safe signed Android builds. Without it, CI creates a runner-generated debug key that cannot safely update an existing installation. | Open |
| APPLE-SIGNING | iOS distribution signing | Provide/authorize an Apple Developer Team, distribution signing certificate/private key, provisioning profile and App Store Connect API credentials through protected secrets when App Store distribution is intended. Never provide an Apple ID password in chat. | Current iOS CI builds are unsigned; signed distribution is blocked. | Open |
| SUPABASE-PROD | Production cloud environment | Provision the production Supabase project and authorize deployment. Provide project URL and public anon key as configuration; service-role key must be stored only as a server-side secret. Approve production migrations and RLS rollout. | Production login, cloud sync and multi-device backup cannot be declared operational until deployment and RLS tests pass. | Open |
| CLOUD-AI-CREDENTIALS | Optional paid cloud AI provider | Select a provider, configure its API key in the server/deployment secret store and approve billing/privacy terms. No provider key is needed for local-only AI. | Blocks only the optional cloud AI route, not local Ollama operation. | Open |
| ELM327-HARDWARE | Physical OBD-II validation | Supply representative ELM327 adapters and access to vehicles/ECUs for hardware-in-loop testing. | Generic read-only OBD support cannot be certified against physical adapters/vehicles without this validation. | Open |
| OEM-LICENSES | OEM repair-data rights | Obtain redistribution/use rights from OEMs or authorized distributors for repair procedures, wiring diagrams, torque data, parts fitment and other proprietary technical material. | Blocks commercial redistribution of those licensed datasets; does not block work on public/open datasets. | Open |
| PAYMENT-PROVIDER | Production subscriptions | Select and create the merchant/payment-provider account, complete required merchant verification and provide sandbox credentials through protected secrets. Production payment activation still requires explicit owner authorization. | Blocks live VIP billing/entitlement activation. Billing code remains engineering work. | Open |
| SECURITY-AUDIT | Independent production security review | Commission an independent penetration test and provide the final remediation/approval evidence. | Required before claiming production security clearance. | Open |
| LEGAL-LICENSE-REVIEW | Legal/licensing sign-off | Obtain legal review for redistribution/commercial use of bundled third-party data and dependencies where the project requires a formal legal opinion. | Blocks legal clearance for distribution of any dataset/dependency whose terms require that sign-off; automated license inventory remains engineering work. | Open |
| PRODUCTION-RESTORE-DRILL | Production disaster-recovery acceptance | After production cloud infrastructure is provisioned, authorize and witness a full cloud-to-device restore drill and approve the measured recovery objectives. | Required before claiming production backup/disaster-recovery readiness. Local automated backup tests remain engineering work. | Open |

## Owner actions not currently required

- No filesystem permission escalation is required: the Windows create/read/delete write test passed.
- No NHTSA API key is required for the public vPIC, recall or complaints endpoints.
- No API purchase is required for the public NHTSA endpoints or the public FuelEconomy.gov bulk dataset.
- No production release, PR merge or payment is authorized by this registry.

## Verification policy

A requirement may be marked complete only after the owner action is performed and independently verified. An artifact being generated, a workflow passing, or a credential being present in a local environment does not by itself prove production readiness.
