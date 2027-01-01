const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "app/index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app/app.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "backend/supabase/migrations/009_org_member_directory.sql"), "utf8");

test("workshop team page exposes organization, member, invitation and acceptance workflows", () => {
  for (const id of ["workshop-team", "teamOrgCreate", "teamOrgSelect", "teamMembers", "teamInviteForm", "teamInvitations", "teamAcceptForm", "teamDeliveryStatus"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /data-tab="workshop-team"/);
  assert.match(html, /id="teamStatus"[^>]*aria-live="polite"/);
});

test("team UI calls the exact server-authoritative membership RPCs", () => {
  for (const rpc of [
    "sj_create_organization",
    "sj_list_org_members",
    "sj_list_org_invitations",
    "sj_accept_org_invitation",
    "sj_revoke_org_invitation",
    "sj_set_org_member_role",
    "sj_remove_org_member"
  ]) assert.ok(app.includes('teamRpc("' + rpc + '"'), "missing RPC call: " + rpc);
  assert.match(app, /cloudAssertCurrentAccount\(userId\)/);
  assert.match(app, /if\(!cloudSession\)/);
  assert.match(app, /teamSelectedOrgId/);
  assert.match(app, /function teamHideAdminPanel\(\)/);
  assert.match(app, /el\.replaceChildren\(\)/);
  assert.match(app, /cloudSession=null;(?:notificationPushConfigReady=false;)?if\(document\.querySelector\("#workshop-team\.active"\)\)renderWorkshopTeam\(\)/);
});

test("invitation token is validated and never written to persistent browser storage", () => {
  assert.match(app, /!\/\^\[a-f0-9\]\{64\}\$\//);
  assert.match(app, /functions\/v1\/sj-send-org-invitation/);
  assert.match(app, /result\.sent!==true/);
  assert.doesNotMatch(app, /sj_create_org_invitation/);
  assert.doesNotMatch(app, /navigator\.clipboard\.writeText\(result\.token\)/);
  assert.doesNotMatch(app, /teamTokenValue/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^\n]*team.*token/i);
  assert.doesNotMatch(app, /sessionStorage\.setItem\([^\n]*team.*token/i);
  assert.match(app, /new URLSearchParams\(String\(location\.hash/);
  assert.match(app, /history\.replaceState/);
});

test("member email directory is only exposed by an owner/admin RPC", () => {
  assert.match(migration, /security definer/i);
  assert.match(migration, /sj_has_org_role\(target_organization_id, array\['owner','admin'\]\)/i);
  assert.match(migration, /join auth\.users/i);
  assert.match(migration, /revoke all on function public\.sj_list_org_members\(uuid\) from public, anon/i);
  assert.match(migration, /grant execute on function public\.sj_list_org_members\(uuid\) to authenticated/i);
});
