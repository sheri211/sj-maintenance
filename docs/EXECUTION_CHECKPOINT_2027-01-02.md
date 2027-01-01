# SJ Maintenance — Execution Checkpoint (2027-01-02)

**Repository:** https://github.com/sheri211/sj-maintenance  
**Branch:** `feature/automotive-ai-core`  
**Exact verified head:** `a95d16c4619483a93bbfc6a456d12989a826485f`  
**PR:** [#12 — open and unmerged](https://github.com/sheri211/sj-maintenance/pull/12)  
**Latest preview:** [SJ Maintenance 1.5.0 Preview 598](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598)

This checkpoint records the GitHub and live Supabase state verified on 2027-01-02. It is not a production-readiness certificate, an OEM diagnostic certification, or proof of physical vehicle compatibility.

## 1. CI and release evidence

The following push workflows for exact feature head `a95d16c4619483a93bbfc6a456d12989a826485f` completed successfully:

- [Automotive AI quality gate #635](https://github.com/sheri211/sj-maintenance/actions/runs/53165332926) — success. The log reports 212 Python tests, 154 Node tests (151 passed, 0 failed, 3 skipped), and live NHTSA smoke checks 3/3 passed.
- [Android APK #759](https://github.com/sheri211/sj-maintenance/actions/runs/53165333077) — success. APK signature verification passed, but the certificate is the runner-generated Android Debug certificate (not the permanent owner key).
- [Platform Preview #598](https://github.com/sheri211/sj-maintenance/actions/runs/53165332901) — success. All seven jobs passed: common tests, iOS build/simulator, Android package, macOS package, Linux package, Windows package and publication.
- [Backend PostgreSQL integration #270](https://github.com/sheri211/sj-maintenance/actions/runs/53165245830) — success on commit `2540eb646732ff8561afb215163f4875905aeef6`, which contains migrations 015/016 and their SQL integration tests. The later head `a95d16c` only corrected a top-level test assertion; it did not alter the SQL migrations or backend workflow.

The Platform Preview workflow verified downloaded artifact digests, generated `SHA256SUMS.txt`, and published [Preview 598](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598) from exact commit `a95d16c4619483a93bbfc6a456d12989a826485f`.

### Platform signing and test limitations

- **Android:** certificate subject is `CN=Android Debug`; certificate SHA-256 is `ccfa66fbd4f34fe071024dfb83caa056ce2ef32dd3046b218bd19eac6a8bbf92`. This preview APK is not a stable owner-signed update channel.
- **Windows:** Setup and Portable packages were produced, but the build log explicitly says no code-signing certificate was configured.
- **macOS:** DMG was produced with ad-hoc identity (`identityName=-`, no identity hash); notarization was skipped because notarization options could not be generated.
- **iOS:** the IPA is unsigned; it is not App Store/TestFlight-ready.
- **Linux:** DEB and AppImage packages were produced. The encrypted-storage desktop E2E step is intentionally skipped on Linux because the runner does not provide the required OS Secret Service keyring. Linux package creation therefore does not prove Linux encrypted-storage behavior.
- **Windows and macOS:** encrypted-storage desktop E2E steps passed.
- These are pre-release packages, not commercially signed stable releases.

## 2. Live Supabase database changes

Project: `fnvqddktjvtsxfjfukmx` (Frankfurt region).

### Migration 015 — RLS initplan optimization

Applied to the live project and verified:

- 20 authenticated owner/tenant policies remain present with their original names, command scopes, role targets and permissive modes.
- Direct per-row `auth.uid()` policy calls remaining: **0**.
- All 23 SJ tables in the public schema still have RLS enabled: **23/23**.
- Supabase Performance Advisor now reports **0 performance warnings**.

### Migration 016 — DTC policy separation

The former overlapping DTC write policy was replaced with command-scoped policies. The live table now has exactly four policies: one SELECT policy and separate INSERT, UPDATE and DELETE policies. Write authorization continues to require the organization owner/admin/technician role helper. The SQL integration test confirms the policy set and safely reapplies the migration.

### Remaining security warning — reviewed, not suppressed

Supabase Security Advisor still reports 11 public-schema `SECURITY DEFINER` functions executable by `authenticated`. The current catalog query confirms:

- `anon` can execute **0** of these functions.
- `authenticated` can execute **11**.
- The exposed functions are the authenticated organization/invitation/member/entitlement operations and helper functions used by RLS or server-authoritative authorization.

The functions contain explicit caller/role/tenant checks, and existing PostgreSQL integration tests exercise invitation email matching, one-time/revoked invitations, owner/admin/technician boundaries, tenant isolation and entitlement ownership. These warnings have **not** been represented as zero or dismissed. A blanket EXECUTE revoke would break legitimate RPC and RLS paths; each function must be changed only with a replacement authorization path and regression coverage.

## 3. Branch divergence and change control

GitHub compare reports:

- Feature branch ahead of `main`: **555 commits**.
- Feature branch behind `main`: **37 commits**.
- Status: **diverged**.

The branches share changes across application, workflows, documentation, UI standards and tests. No merge, rebase, force-push, reset or destructive history rewrite was performed. PR #12 remains open and unmerged. Do not merge it until the 37 main-side commits and overlapping paths have been reconciled deliberately.

## 4. Owner setup required for real services and stable distribution

No additional ChatGPT connector is needed for the work already performed. The remaining integrations require owner-controlled credentials:

1. **Android stable signing:** create and retain an owner-controlled JKS keystore; add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` as GitHub Actions repository secrets. Never send the keystore or passwords in chat.
2. **Real reminder email and browser Push:** verify a real sending domain with Resend and configure `RESEND_API_KEY`, `SJ_EMAIL_FROM`, `SJ_APP_ORIGIN` and `VAPID_SUBJECT` in Supabase Edge Function Secrets. For the organization invitation function, also configure `SJ_APP_URL`. Real delivery remains disabled until these are set.
3. **Windows/macOS/iOS commercial distribution:** owner code-signing/notarization/provisioning credentials and further workflow configuration are required. Do not upload certificates until the relevant platform signing workflow is wired and reviewed.
4. **Real vehicle validation:** a physical, documented adapter and a named vehicle make/model/year are required. CI fixtures do not establish hardware compatibility.

See [Owner Setup Required](OWNER_SETUP_REQUIRED.md) for the exact credential names and safe setup boundaries.

## 5. Automotive and product readiness limits

- Android Bluetooth Classic/SPP supports a bounded generic ELM327/OBD-II path; BLE currently provides discovery/GATT topology inspection, not BLE OBD data transport.
- Generic ELM327 does not establish full ABS/SRS/TCM/BCM, UDS or OEM bidirectional coverage.
- No physical adapter/vehicle test is claimed.
- The live Supabase database exists and its migrations are applied, but real user sign-in, two-device sync/restore, and real provider delivery still require owner-side end-to-end verification.
- Cloud backup JSON is not currently claimed to be end-to-end encrypted.
- Licensed OEM repair data, exact global vehicle applicability, independent penetration testing, privacy/legal review and production support/recovery drills remain release gates.

**Completion status:** the latest automated quality, Android build, PostgreSQL integration and multi-platform Preview workflows passed. Database RLS performance warnings were cleared and the remaining SECURITY DEFINER warnings were reviewed without unsafe blanket permission changes. Product Definition of Done and production release gates remain **not complete**. PR #12 must stay unmerged until the owner explicitly authorizes promotion and branch divergence is reconciled.
