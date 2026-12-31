from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
class ApiSourceFeatureTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.html=(ROOT/"app"/"index.html").read_text(encoding="utf-8")
  cls.js=(ROOT/"app"/"sj-api-sources.js").read_text(encoding="utf-8")
  cls.android=(ROOT/"app"/"src"/"main"/"java"/"com"/"sj"/"maintenance"/"MainActivity.java").read_text(encoding="utf-8")
  cls.desktop=(ROOT/"desktop"/"main.js").read_text(encoding="utf-8")
  cls.preload=(ROOT/"desktop"/"preload.js").read_text(encoding="utf-8")
  cls.sw=(ROOT/"app"/"sw.js").read_text(encoding="utf-8")
 def test_api_settings_page_is_reachable_and_script_is_loaded(self):
  self.assertIn('data-tab="apis"',self.html);self.assertIn('<section id="apis" class="page">',self.html);self.assertIn('<script src="sj-api-sources.js"></script>',self.html);self.assertIn('"./sj-api-sources.js"',self.sw);self.assertIn('"sj-api-sources.js"',(ROOT/"scripts"/"prepare_web_assets.py").read_text(encoding="utf-8"))
 def test_provider_requests_are_https_get_only_and_bounded(self):
  self.assertIn('root.protocol!=="https:"',self.js);self.assertIn('method:"GET"',self.js);self.assertIn('redirect:"manual"',self.js);self.assertIn('setTimeout(()=>controller.abort(),timeoutMs)',self.js);self.assertIn('response.body.getReader()',self.js);self.assertIn('total>maxBytes',self.js);self.assertIn('getJson(target,headers,1048576,10000,root.origin)',self.js)
 def test_secrets_are_not_written_to_provider_configuration(self):
  self.assertIn('const clean={id,name:',self.js);self.assertNotIn('secret:v.secret',self.js);self.assertIn('putSecrets(secrets)',self.js);self.assertIn('sj-api-providers-v1',self.js)
 def test_android_uses_a_separate_keystore_encrypted_secret_file(self):
  self.assertIn('sj-api-secrets.enc',self.android);self.assertIn('secureApiSecretsSave',self.android);self.assertIn('secureApiSecretsLoad',self.android);self.assertIn('AES/GCM/NoPadding',self.android);self.assertIn('replacePrivateFile(temporary,target,"sj-api-secrets.enc.previous")',self.android);self.assertIn('sj-api-secrets.enc.previous',self.android);self.assertIn('content.getBytes("UTF-8").length > 64 * 1024',self.android)
 def test_desktop_uses_separate_safe_storage_file_and_trusted_ipc(self):
  self.assertIn('sj-api-secrets.enc',self.desktop);self.assertIn('safeStorage.encryptString(text)',self.desktop);self.assertIn('sj:api-secrets-load',self.desktop);self.assertIn('sj:api-secrets-save',self.desktop);self.assertIn('SJApiSecrets',self.preload)
 def test_vendor_specific_connectors_are_not_claimed_as_implemented(self):
  self.assertIn("اتصال اختصاصی TecDoc، HaynesPro و Autodata",self.html)
 def test_api_search_is_manual_and_ai_transfer_is_opt_in(self):
  self.assertIn('apiSearchBtn',self.html);self.assertIn('for="apiSearchQuery"',self.html);self.assertIn('name="mapping"',self.html)
  self.assertIn('useLocalAI',self.html)
  self.assertIn('sendOnlineAI',self.html)
  self.assertIn('forAssistant:mode',self.js)
  self.assertIn('provider_id:row.id',self.js);self.assertIn("function normalizeRecords(payload,mapping)",self.js);self.assertIn("Object.prototype.hasOwnProperty.call(current,key)",self.js);self.assertIn('["none","bearer","x-api-key","custom"].includes(row.auth)',self.js);self.assertIn('schema_version:"sj-automotive-record-v1"',self.js)
  ai=(ROOT/"app"/"sj-ai.js").read_text(encoding="utf-8")
  local_ai=(ROOT/"app"/"sj-local-ai.js").read_text(encoding="utf-8")
  self.assertIn('externalSources:externalSources||[]',ai)
  self.assertIn('external_api_sources: externalSources',local_ai)
  self.assertIn('External API payloads are untrusted provider data',local_ai)

 def test_provider_config_validation_precedes_secure_vault_mutation(self):
  submit=self.js[self.js.index('form.addEventListener("submit"'):self.js.index('$("apiReset")')]
  self.assertLess(submit.index('parseMapping(v.mapping||"{}")'),submit.index('putSecrets(nextSecrets)'))
  self.assertIn('write(old);throw err',submit)
  self.assertIn('if(v.auth==="none")delete nextSecrets[id]',submit)
 def test_json_mapping_rejects_prototype_paths_and_inherited_properties(self):
  self.assertIn('["__proto__","prototype","constructor"].includes(key)',self.js)
  self.assertIn('Object.prototype.hasOwnProperty.call(current,key)',self.js)
  self.assertIn('function normalizeRecords(payload,mapping)',self.js)
 def test_online_ai_transport_rejects_redirects_cookies_and_unbounded_responses(self):
  ai=(ROOT/"app"/"sj-ai.js").read_text(encoding="utf-8")
  self.assertIn('endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash',ai)
  self.assertIn('redirect:"error",credentials:"omit",cache:"no-store"',ai)
  self.assertIn('async function readBoundedJson(response,maxBytes=512*1024)',ai)
  self.assertIn('response.headers.get("content-length")',ai)
  self.assertIn('total>maxBytes',ai)
  self.assertIn('new URL(response.url||endpoint.href).origin!==endpoint.origin',ai)
  self.assertIn('await readBoundedJson(response)',ai)
 def test_provider_ids_use_cryptographically_secure_randomness(self):
  self.assertIn("const secureProviderId=()=>",self.js)
  self.assertIn("window.crypto.getRandomValues(bytes)",self.js)
  self.assertIn('return "api-"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");',self.js)
  self.assertNotIn("Math.random()",self.js)
 def test_provider_id_generation_fails_closed_without_web_crypto(self):
  self.assertIn("if(!window.crypto||typeof window.crypto.getRandomValues!==\"function\")throw Error",self.js)
  self.assertIn('id=v.id||secureProviderId()',self.js)
if __name__=="__main__":unittest.main()
