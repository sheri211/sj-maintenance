import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildReminderEmail, normalizePushSubscription, pushSubscriptionOwnerAction, retryableHttpStatus, safeProviderError } from "../backend/supabase/functions/sj-reminder-worker/handler.mjs";

test("builds an English maintenance email with escaped untrusted content",()=>{
 const email=buildReminderEmail({payload:{locale:"en",title:"Oil <service>",vehicle:"BMW 320i",due_date:"2027-01-02",due_odometer_km:90000,current_odometer_km:90000,date_due:true,km_due:true}});
 assert.match(email.subject,/Oil <service>/);
 assert.match(email.html,/Oil &lt;service&gt;/);
 assert.match(email.text,/90,000|90000/);
});
test("sanitizes control characters and bounds the email subject",()=>{
 const injectedTitle="Oil service"+String.fromCharCode(13,10)+"Bcc: attacker@example.test "+"X".repeat(200);
 const email=buildReminderEmail({payload:{locale:"en",title:injectedTitle}});
 assert.equal(email.subject.includes(String.fromCharCode(13)),false);
 assert.equal(email.subject.includes(String.fromCharCode(10)),false);
 assert.ok(email.subject.length <= 165);
});
test("builds Persian email copy when the account locale is Persian",()=>{
 const email=buildReminderEmail({payload:{locale:"fa-IR",title:"تعویض روغن",vehicle:"BMW"}});
 assert.match(email.subject,/یادآور سرویس/);
 assert.match(email.html,/lang="fa"/);
});
test("accepts only HTTPS push subscriptions with bounded valid keys",()=>{
 const sub=normalizePushSubscription({endpoint:"https://fcm.googleapis.com/fcm/send/abc",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)},expirationTime:null});
 assert.equal(sub.endpoint,"https://fcm.googleapis.com/fcm/send/abc");
 assert.equal(sub.auth_secret,"B".repeat(22));
});
test("rejects malformed or insecure push subscriptions",()=>{
 assert.throws(()=>normalizePushSubscription({endpoint:"http://push.example.test",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}));
 assert.throws(()=>normalizePushSubscription({endpoint:"https://fcm.googleapis.com",keys:{p256dh:"short",auth:"B".repeat(22)}}));
 assert.throws(()=>normalizePushSubscription({endpoint:"https://127.0.0.1/internal",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}));
 assert.throws(()=>normalizePushSubscription({endpoint:"https://attacker.example/push",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}));
 assert.throws(()=>normalizePushSubscription({endpoint:"https://fcm.googleapis.com:8443/send",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}));
 assert.equal(normalizePushSubscription({endpoint:"https://wns2.notify.windows.com/push/abc",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}).endpoint,"https://wns2.notify.windows.com/push/abc");
});
test("classifies provider retry conditions without exposing provider response bodies",()=>{
 assert.equal(retryableHttpStatus(429),true);
 assert.equal(retryableHttpStatus(503),true);
 assert.equal(retryableHttpStatus(400),false);
 assert.equal(safeProviderError(401),"provider_auth");
 assert.equal(safeProviderError(503),"provider_unavailable");
});

test("push subscription ownership never permits endpoint reassignment",()=>{
 assert.equal(pushSubscriptionOwnerAction([], "user-a"),"insert");
 assert.equal(pushSubscriptionOwnerAction([{user_id:"user-a"}], "user-a"),"update");
 assert.equal(pushSubscriptionOwnerAction([{user_id:"user-a"}], "user-b"),"conflict");
 assert.equal(pushSubscriptionOwnerAction(null, "user-a"),"insert");
});

const workerSource = fs.readFileSync(new URL("../backend/supabase/functions/sj-reminder-worker/index.ts", import.meta.url), "utf8");
test("scheduled worker acknowledges quickly and processes a bounded background batch",()=>{
 assert.ok(workerSource.includes("waitUntil(backgroundTask)"));
 assert.ok(workerSource.includes("p_limit: 5"));
 assert.ok(workerSource.includes("timeout: 8000"));
 assert.ok(workerSource.includes("accepted: true"));
});
