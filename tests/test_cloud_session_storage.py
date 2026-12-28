import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class CloudSessionStorageTests(unittest.TestCase):
    def test_android_keystore_session_store_is_separate_and_deletable(self):
        java = (ROOT / "app/src/main/java/com/sj/maintenance/MainActivity.java").read_text(encoding="utf-8")
        self.assertIn("secureSessionLoad()", java)
        self.assertIn("secureSessionSave(String content)", java)
        self.assertIn("writeEncryptedSession(content)", java)
        self.assertIn("readEncryptedSession()", java)
        self.assertIn('sj-cloud-session.enc.previous', java)
        self.assertIn("getStorageKey()", java)

    def test_desktop_tokens_use_a_separate_safe_storage_file(self):
        main = (ROOT / "desktop/main.js").read_text(encoding="utf-8")
        preload = (ROOT / "desktop/preload.js").read_text(encoding="utf-8")
        self.assertIn('sj-cloud-session.enc', main)
        self.assertIn('ipcMain.on("sj:session-load"', main)
        self.assertIn('ipcMain.on("sj:session-save"', main)
        self.assertIn("safeStorage.decryptString", main)
        self.assertIn("safeStorage.encryptString(text)", main)
        self.assertIn("encryptionAvailable()", main)
        self.assertIn('exposeInMainWorld("SJSessionStore"', preload)
        self.assertIn('sendSync("sj:session-load")', preload)
        self.assertIn('sendSync("sj:session-save", text)', preload)

    def test_ios_session_file_uses_data_protection_and_is_separate(self):
        storage = (ROOT / "ios/Sources/Storage.swift").read_text(encoding="utf-8")
        controller = (ROOT / "ios/Sources/WebViewController.swift").read_text(encoding="utf-8")
        self.assertIn("sj-cloud-session.json", storage)
        self.assertIn("static func loadSession()", storage)
        self.assertIn("static func saveSession(_ text: String)", storage)
        self.assertIn(".completeFileProtection", storage)
        self.assertIn('window.SJSessionStore=', controller)
        self.assertIn('case "sj:session-load"', controller)
        self.assertIn('case "sj:session-save"', controller)

    def test_app_prefers_native_encrypted_store_and_clears_session_before_logout(self):
        app = (ROOT / "app/app.js").read_text(encoding="utf-8")
        self.assertIn("window.SJSessionStore", app)
        self.assertIn("SJSessionStore.save(serialized)", app)
        self.assertIn("SJSessionStore.load()", app)
        self.assertIn('sessionStorage.setItem("sj-cloud-session"', app)
        logout = next(line for line in app.splitlines() if line.startswith('$("cloudLogout").onclick='))
        self.assertLess(logout.index("SJBridge.secureSessionSave"), logout.index("cloudSession=null"))
        self.assertLess(logout.index("SJSessionStore.save"), logout.index("cloudSession=null"))

    def test_session_secret_is_not_written_to_local_storage(self):
        app = (ROOT / "app/app.js").read_text(encoding="utf-8")
        save = app[app.index("function cloudSaveSession("):app.index("function cloudLoadSession()")]
        self.assertNotIn("localStorage.setItem", save)
        self.assertIn("SJBridge.secureSessionSave", save)
        self.assertIn("SJSessionStore.save", save)


if __name__ == "__main__":
    unittest.main()
