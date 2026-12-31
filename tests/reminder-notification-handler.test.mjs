import test from "node:test";
import assert from "node:assert/strict";
import { buildReminderEmail, normalizePushSubscription, retryableHttpStatus, safeProviderError } from "../backend/supabase/functions/sj-reminder-worker/handler.mjs";

test("builds an English maintenance email with escaped untrusted content",()=>{
 const email=buildReminderEmail({payload:{locale:"en",title:"Oil <service>",vehicle:"BMW 320i",due_date:"2027-01-02",due_odometer_km:90000,current_odometer_km:90000,date_due:true,km_due:true}});
 assert.match(email.subject,/Oil <service>/);
 assert.match(email.html,/Oil &lt;service&gt;/);
 assert.match(email.text,/90,000|90000/);
});
test("builds Persian email copy when the account locale is Persian",()=>{
 const email=buildReminderEmail({payload:{locale:"fa-IR",title:"تعویض روغن",vehicle:"BMW"}});
 assert.match(email.subject,/یادآور سرویس/);
 assert.match(email.html,/lang="fa"/);
});
test("accepts only HTTPS push subscriptions with bounded valid keys",()=>{
 const sub=normalizePushSubscription({endpoint:"https://push.example.test/send/abc",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)},expirationTime:null});
 assert.equal(sub.endpoint,"https://push.example.test/send/abc");
 assert.equal(sub.auth_secret,"B".repeat(22));
});
test("rejects malformed or insecure push subscriptions",()=>{
 assert.throws(()=>normalizePushSubscription({endpoint:"http://push.example.test",keys:{p256dh:"A".repeat(65),auth:"B".repeat(22)}}));
 assert.throws(()=>normalizePushSubscription({endpoint:"https://push.example.test",keys:{p256dh:"short",auth:"B".repeat(22)}}));
});
test("classifies provider retry conditions without exposing provider response bodies",()=>{
 assert.equal(retryableHttpStatus(429),true);
 assert.equal(retryableHttpStatus(503),true);
 assert.equal(retryableHttpStatus(400),false);
 assert.equal(safeProviderError(401),"provider_auth");
 assert.equal(safeProviderError(503),"provider_unavailable");
});
