# Security review — authenticated SECURITY DEFINER RPCs (2027-01-02)

## Finding summary

Supabase Security Advisor currently reports 11 warnings for public-schema SECURITY DEFINER functions executable by `authenticated`.

A live catalog query verified:

- 11 such functions are executable by `authenticated`.
- 0 are executable by `anon`.
- All 23 SJ tables in the public schema have RLS enabled.
- The RLS initplan migration leaves 0 direct per-row `auth.uid()` calls in the inspected public policies.

The Advisor finding is a warning requiring review, not proof that every listed function is vulnerable. The functions below are intentional application RPCs or authorization helpers. Their execution grants must not be revoked as a blanket response: doing so would break legitimate user actions and/or RLS policy evaluation.

## Function-by-function rationale

| Function | Intended use and guard |
|---|---|
| `sj_accept_org_invitation(text)` | Requires a signed-in user, a confirmed account email matching the invitation, a valid 64-hex token, an unexpired/unrevoked unused invitation, and row locking. Accepts once and records an audit event. |
| `sj_create_org_invitation(uuid,text,text,interval)` | Requires owner/admin membership; only owner can invite an admin. Validates email, role and expiry, revokes prior pending duplicate, stores only a token hash and audits the action. |
| `sj_create_organization(text)` | Requires `auth.uid()`; validates name and creates the current user as owner. |
| `sj_has_entitlement(text,uuid)` | Server-authoritative entitlement predicate scoped to the current user or an organization where the caller is a member. |
| `sj_has_org_role(uuid,text[])` | RLS authorization helper checks the current user's role in the specified organization. It is also called by other SECURITY DEFINER routines. |
| `sj_is_org_member(uuid)` | RLS/entitlement helper checks membership for the current caller, not an arbitrary user ID. |
| `sj_list_org_invitations(uuid)` | Requires owner/admin membership before listing pending invitations. |
| `sj_list_org_members(uuid)` | Requires owner/admin membership before returning the organization member directory and email addresses. |
| `sj_remove_org_member(uuid,uuid)` | Requires owner/admin membership; protects owner membership and prevents an admin removing another admin; writes an audit event. |
| `sj_revoke_org_invitation(uuid)` | Requires owner/admin membership; only owner can revoke an admin invitation; writes an audit event. |
| `sj_set_org_member_role(uuid,uuid,text)` | Requires owner/admin membership; protects owner role and prevents admins from granting/changing admin; writes an audit event. |

## Existing regression evidence

Backend PostgreSQL integration workflow [#270](https://github.com/sheri211/sj-maintenance/actions/runs/53165245830) passed. Its SQL tests exercise:

- Cross-tenant vehicle, organization and payment-order isolation.
- User and organization entitlement scoping.
- Invitation acceptance by the exact confirmed account email.
- Revoked, expired and single-use invitation rejection.
- Owner/admin/technician role boundaries.
- Member directory restrictions and owner membership protection.
- Payment and entitlement write restrictions.

The live database also retains all 23 RLS-enabled SJ tables and the four command-scoped policies on diagnostic DTC events.

## Decision and remaining work

- Keep the 11 authenticated grants for now because they serve documented application RPC/RLS paths.
- Do not grant any of these functions to `anon`; current live grants confirm none are executable by `anon`.
- Do not suppress the Advisor finding or claim the Security Advisor is clean.
- Before a production launch, run an independent security review of every SECURITY DEFINER body, all grants, search paths, returned data, and cross-tenant behavior using multiple real accounts.
- Consider moving internal RLS helpers into a non-exposed schema only as a separate migration that updates every policy/function call site and proves the API behavior is unchanged.

This is a reasoned review of the current code and database state, not an external penetration test or a formal security certification.
