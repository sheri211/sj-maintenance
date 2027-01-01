package com.sj.maintenance;

import android.Manifest;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.content.pm.PackageManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.ValueCallback;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.UUID;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import java.security.KeyStore;
import java.security.MessageDigest;
import javax.crypto.Cipher;
import javax.crypto.AEADBadTagException;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

public class MainActivity extends Activity {
    private static final String DB_COMMIT = "ad1d97654d7ac50b393bfeafad3b8b21f5f15657";
    private static final String DB_GIT_BLOB_SHA1 = "e31efa50fa87f27c52a4f1b359cf9c4350f17a09";
    private static final long DB_EXPECTED_BYTES = 60080128L;
    private static final String DB_URL = "https://raw.githubusercontent.com/gor3a/vehicle-makes-models/" + DB_COMMIT + "/data/vehicles.sqlite";
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private WebView web;
    // Keep diagnostic/VIN commands serialized, but do not queue them behind large first-run data downloads.
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ExecutorService dataExecutor = Executors.newFixedThreadPool(3);
    private volatile String state = "در حال بررسی دیتابیس…";
    private volatile boolean databaseReady = false;
    private volatile boolean databaseAttemptInProgress = false;
    private volatile boolean databaseRetryQueued = false;
    private volatile boolean dtcDatabaseReady = false;
    private volatile boolean epaDatabaseReady = false;
    private volatile JSONObject vehicleTaxonomyCache;
    private volatile BluetoothSocket obdSocket;
    private volatile String obdState = "آداپتور متصل نیست";
    private volatile boolean obdReady = false;
    private static final long BLE_SCAN_WINDOW_MS = 12000L;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile BluetoothLeScanner bleScanner;
    private volatile ScanCallback bleScanCallback;
    private volatile String bleScanCallbackName;
    private volatile Runnable bleScanTimeout;
    private final Map<String, JSONObject> bleScanResults = new ConcurrentHashMap<>();
    private volatile BluetoothGatt bleGatt;
    private volatile String bleGattCallbackName;
    private volatile Runnable bleGattTimeout;
    private volatile boolean bleGattCompletionSent = false;
    private volatile long bleGattSessionId = 0L;
    private static final long BLE_GATT_CONNECT_TIMEOUT_MS = 15000L;
    private static final int REQUEST_SAVE_JSON_BACKUP = 741;
    private static final int REQUEST_OPEN_APP_FILE = 742;
    private ValueCallback<Uri[]> pendingFileChooserCallback;
    private String pendingJsonBackupFilename;
    private String pendingJsonBackupContent;
    private String pendingJsonBackupCallback;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        android.webkit.WebSettings webSettings = web.getSettings();
        webSettings.setJavaScriptEnabled(true);
        webSettings.setDomStorageEnabled(true);
        // Keep local Android assets readable, but prevent file-origin access to arbitrary
        // file URLs or universal cross-origin access from file:// content.
        webSettings.setAllowFileAccess(true);
        webSettings.setAllowFileAccessFromFileURLs(false);
        webSettings.setAllowUniversalAccessFromFileURLs(false);
        webSettings.setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        webSettings.setJavaScriptCanOpenWindowsAutomatically(false);
        webSettings.setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= 26) webSettings.setSafeBrowsingEnabled(true);
        boolean appIsDebuggable = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(appIsDebuggable);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return routeNavigation(url);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return routeNavigation(request == null || request.getUrl() == null ? null : request.getUrl().toString());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams) {
                if (pendingFileChooserCallback != null) pendingFileChooserCallback.onReceiveValue(null);
                pendingFileChooserCallback = filePathCallback;
                try {
                    Intent intent;
                    if (fileChooserParams != null) {
                        intent = fileChooserParams.createIntent();
                    } else {
                        intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                    }
                    startActivityForResult(intent, REQUEST_OPEN_APP_FILE);
                    return true;
                } catch (Exception e) {
                    pendingFileChooserCallback = null;
                    filePathCallback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "بازکردن فایل ناموفق بود: " + e.getMessage(), Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "SJBridge");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        requestBluetoothPermissionIfNeeded();
        scheduleDatabaseAttempt();
        dataExecutor.execute(this::ensureDtcDatabase);
        dataExecutor.execute(this::ensureEpaDatabase);
    }

    private boolean routeNavigation(String url) {
        if (url == null) return true;
        if (url.startsWith("file:///android_asset/")) return false;
        if (url.startsWith("https://")) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception e) {
                Toast.makeText(this, "بازکردن لینک ممکن نشد: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        }
        // Block file:, intent:, javascript:, http: and unknown schemes from WebView content.
        return true;
    }

    private void requestBluetoothPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, 410);
        }
    }


    private static final String STORE_ALIAS = "sj_maintenance_local_data_v1";
    private File secureDataFile() { return new File(getFilesDir(), "sj-user-data.enc"); }
    private File aiTokenFile() { return new File(getFilesDir(), "sj-ai-token.enc"); }
    private File apiSecretsFile() { return new File(getFilesDir(), "sj-api-secrets.enc"); }
    private SecretKey getStorageKey() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (!ks.containsAlias(STORE_ALIAS)) {
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder(STORE_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true).build());
            kg.generateKey();
        }
        return ((KeyStore.SecretKeyEntry) ks.getEntry(STORE_ALIAS, null)).getSecretKey();
    }
    private String readEncryptedData() throws Exception {
        File f = secureDataFile();
        recoverPrivateFile(f, "sj-user-data.enc.previous");
        if (!f.exists()) return "";
        byte[] all = new byte[(int)f.length()]; try (FileInputStream in = new FileInputStream(f)) { int offset=0, n; while(offset<all.length && (n=in.read(all,offset,all.length-offset))>0) offset+=n; if(offset!=all.length) throw new Exception("Incomplete encrypted file"); } if (all.length < 13) throw new Exception("Encrypted data file is invalid");
        byte[] iv = java.util.Arrays.copyOfRange(all,0,12), encrypted = java.util.Arrays.copyOfRange(all,12,all.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE,getStorageKey(),new GCMParameterSpec(128,iv));
        return new String(cipher.doFinal(encrypted),"UTF-8");
    }
    private void writeEncryptedData(String plain) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE,getStorageKey());
        byte[] encrypted = cipher.doFinal(plain.getBytes("UTF-8"));
        byte[] iv = cipher.getIV(), all = new byte[iv.length + encrypted.length];
        System.arraycopy(iv,0,all,0,iv.length); System.arraycopy(encrypted,0,all,iv.length,encrypted.length);
        File tmp = new File(getFilesDir(),"sj-user-data.enc.tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(all); out.getFD().sync(); }
        replacePrivateFile(tmp, secureDataFile(), "sj-user-data.enc.previous");
    }


    private boolean isEncryptedFileValid(File file) throws Exception {
        if (file == null || !file.isFile() || file.length() < 13 || file.length() > Integer.MAX_VALUE) return false;
        byte[] all = new byte[(int) file.length()];
        try (FileInputStream in = new FileInputStream(file)) {
            int offset = 0, count;
            while (offset < all.length && (count = in.read(all, offset, all.length - offset)) > 0) offset += count;
            if (offset != all.length) return false;
        }
        byte[] iv = java.util.Arrays.copyOfRange(all, 0, 12);
        byte[] encrypted = java.util.Arrays.copyOfRange(all, 12, all.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, getStorageKey(), new GCMParameterSpec(128, iv));
        try {
            cipher.doFinal(encrypted);
            return true;
        } catch (AEADBadTagException invalidTag) {
            return false;
        }
    }

    private void recoverPrivateFile(File target, String backupName) throws Exception {
        File previous = new File(getFilesDir(), backupName);
        if (!target.exists() && previous.exists()) {
            final boolean previousValid;
            try {
                previousValid = isEncryptedFileValid(previous);
            } catch (Exception verificationError) {
                throw new Exception("Cannot verify recovery copy; it was retained: " + backupName, verificationError);
            }
            if (!previousValid) throw new Exception("Recovery copy failed authentication and was retained: " + backupName);
            if (!previous.renameTo(target)) throw new Exception("Cannot recover previous encrypted file: " + backupName);
        }
        if (target.exists() && previous.exists()) {
            final boolean currentValid;
            final boolean previousValid;
            try {
                currentValid = isEncryptedFileValid(target);
                previousValid = isEncryptedFileValid(previous);
            } catch (Exception verificationError) {
                // Keep both copies when the keystore cannot verify either file.
                throw new Exception("Cannot verify encrypted data; both current and previous copies were retained.", verificationError);
            }
            if (currentValid) {
                // A valid current file is authoritative; a stale recovery copy can be removed.
                if (!previous.delete()) throw new Exception("Cannot remove stale previous encrypted file: " + backupName);
            } else if (previousValid) {
                if (!target.delete()) throw new Exception("Cannot replace invalid encrypted file: " + backupName);
                if (!previous.renameTo(target)) throw new Exception("Cannot restore previous encrypted file: " + backupName);
            } else {
                // Never discard either copy when neither can be authenticated.
                throw new Exception("Both encrypted copies failed authentication; both were retained for recovery: " + backupName);
            }
        }
    }

    private void replacePrivateFile(File temp, File target, String backupName) throws Exception {
        recoverPrivateFile(target, backupName);
        File previous = new File(getFilesDir(), backupName);
        boolean hadTarget = target.exists();
        if (hadTarget && !target.renameTo(previous)) throw new Exception("Cannot preserve previous encrypted file.");
        if (!temp.renameTo(target)) {
            if (hadTarget && previous.exists()) previous.renameTo(target);
            throw new Exception("Cannot commit encrypted file; previous file was retained.");
        }
        try {
            if (!isEncryptedFileValid(target)) throw new Exception("New encrypted file failed authentication.");
        } catch (Exception validationError) {
            if (target.exists() && !target.delete()) {
                throw new Exception("New encrypted file is invalid and could not be removed; previous copy retained.", validationError);
            }
            if (hadTarget && previous.exists() && !previous.renameTo(target)) {
                throw new Exception("New encrypted file is invalid; previous copy remains under recovery name.", validationError);
            }
            throw new Exception("New encrypted file failed verification; previous data was restored where possible.", validationError);
        }
        // If deletion fails, leave the authenticated previous copy. Startup recovery will
        // authenticate the current file again and retry stale-copy cleanup.
        if (previous.exists()) previous.delete();
    }

    private File secureSessionFile() { return new File(getFilesDir(), "sj-cloud-session.enc"); }
    private String readEncryptedSession() throws Exception {
        File f=secureSessionFile();
        recoverPrivateFile(f, "sj-cloud-session.enc.previous");
        if(!f.exists()) return "";
        byte[] all=new byte[(int)f.length()];
        try(FileInputStream in=new FileInputStream(f)){int off=0,n;while(off<all.length&&(n=in.read(all,off,all.length-off))>0)off+=n;if(off!=all.length)throw new Exception("Incomplete session file");}
        if(all.length<13)throw new Exception("Invalid session file");
        byte[] iv=java.util.Arrays.copyOfRange(all,0,12), encrypted=java.util.Arrays.copyOfRange(all,12,all.length);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,getStorageKey(),new GCMParameterSpec(128,iv));
        return new String(cipher.doFinal(encrypted),"UTF-8");
    }
    private void writeEncryptedSession(String plain) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,getStorageKey());
        byte[] encrypted=cipher.doFinal(plain.getBytes("UTF-8")),iv=cipher.getIV(),all=new byte[iv.length+encrypted.length];
        System.arraycopy(iv,0,all,0,iv.length);System.arraycopy(encrypted,0,all,iv.length,encrypted.length);
        File tmp=new File(getFilesDir(),"sj-cloud-session.enc.tmp");
        try(FileOutputStream out=new FileOutputStream(tmp)){out.write(all);out.getFD().sync();}
        replacePrivateFile(tmp, secureSessionFile(), "sj-cloud-session.enc.previous");
    }

    private File dbFile() { return new File(getFilesDir(), "vehicles.sqlite"); }

    private void scheduleDatabaseAttempt() {
        synchronized (this) {
            if (databaseReady || databaseAttemptInProgress || databaseRetryQueued) return;
            databaseRetryQueued = true;
        }
        dataExecutor.execute(() -> {
            synchronized (MainActivity.this) { databaseRetryQueued = false; }
            ensureDatabase();
        });
    }

    private void ensureDatabase() {
        synchronized (this) {
            if (databaseAttemptInProgress) return;
            databaseAttemptInProgress = true;
        }
        File target = dbFile();
        if (matchesPinnedVehicleDatabase(target) && validateDatabase(target)) {
            databaseReady = true;
            state = "پایگاه داده نسخه‌بندی‌شده و اعتبارسنجی‌شده آماده است.";
            synchronized (this) { databaseAttemptInProgress = false; }
            refreshWeb();
            return;
        }

        state = "در حال دریافت دیتابیس نسخه‌بندی‌شده خودروها (حدود ۶۰ مگابایت)…";
        refreshWeb();
        File temp = new File(getFilesDir(), "vehicles.sqlite.download");
        HttpURLConnection connection = null;
        try {
            if (temp.exists() && !temp.delete()) throw new Exception("فایل دانلود ناقص قبلی پاک نشد.");
            URL databaseUrl = new URL(DB_URL);
            if (!"https".equalsIgnoreCase(databaseUrl.getProtocol()) ||
                !"raw.githubusercontent.com".equalsIgnoreCase(databaseUrl.getHost()) ||
                databaseUrl.getPort() != -1 ||
                databaseUrl.getUserInfo() != null ||
                databaseUrl.getQuery() != null ||
                databaseUrl.getRef() != null) {
                throw new Exception("میزبان یا ساختار نشانی دیتابیس مجاز نیست.");
            }
            connection = (HttpURLConnection) databaseUrl.openConnection();
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(90000);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("User-Agent", "SJ-Maintenance-Android/1.5.0");
            connection.setRequestProperty("Accept", "application/octet-stream");
            connection.connect();
            if (connection.getResponseCode() != 200) throw new Exception("HTTP " + connection.getResponseCode());

            long total = 0;
            try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(temp)) {
                byte[] buffer = new byte[65536];
                int n;
                while ((n = in.read(buffer)) != -1) {
                    total += n;
                    if (total > DB_EXPECTED_BYTES) throw new Exception("حجم دیتابیس از اندازه نسخه تأییدشده بیشتر است.");
                    out.write(buffer, 0, n);
                }
                out.getFD().sync();
            }
            if (total != DB_EXPECTED_BYTES) throw new Exception("حجم دیتابیس با نسخه پین‌شده مطابقت ندارد: " + total);
            if (!matchesPinnedVehicleDatabase(temp)) throw new Exception("اثر انگشت Git دیتابیس معتبر نیست.");
            if (!validateDatabase(temp)) throw new Exception("ساختار یا تعداد رکوردهای دیتابیس معتبر نیست.");

            replaceDatabaseFile(temp, target);
            if (!matchesPinnedVehicleDatabase(target) || !validateDatabase(target)) {
                throw new Exception("اعتبارسنجی دیتابیس پس از نصب ناموفق بود.");
            }
            discardPreviousDatabase();
            databaseReady = true;
            state = "دیتابیس نسخه‌بندی‌شده و اعتبارسنجی‌شده آماده است.";
        } catch (Exception e) {
            if (temp.exists()) temp.delete();
            restorePreviousDatabase(target);
            databaseReady = target.exists() && matchesPinnedVehicleDatabase(target) && validateDatabase(target);
            state = "دریافت دیتابیس معتبر ناموفق بود: " + e.getMessage();
        } finally {
            if (connection != null) connection.disconnect();
            synchronized (this) { databaseAttemptInProgress = false; }
            refreshWeb();
        }
    }

    private boolean matchesPinnedVehicleDatabase(File file) {
        if (file == null || !file.isFile() || file.length() != DB_EXPECTED_BYTES) return false;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            digest.update(("blob " + file.length() + "\0").getBytes("US-ASCII"));
            try (InputStream in = new FileInputStream(file)) {
                byte[] buffer = new byte[65536];
                int n;
                while ((n = in.read(buffer)) != -1) digest.update(buffer, 0, n);
            }
            byte[] hash = digest.digest();
            char[] hex = "0123456789abcdef".toCharArray();
            char[] out = new char[hash.length * 2];
            for (int i = 0; i < hash.length; i++) {
                int value = hash[i] & 0xff;
                out[i * 2] = hex[value >>> 4];
                out[i * 2 + 1] = hex[value & 0x0f];
            }
            return DB_GIT_BLOB_SHA1.equals(new String(out));
        } catch (Exception e) {
            return false;
        }
    }

    private void replaceDatabaseFile(File candidate, File target) throws Exception {
        File previous = new File(getFilesDir(), "vehicles.sqlite.previous");
        if (previous.exists() && !previous.delete()) throw new Exception("نسخه پشتیبان موقت دیتابیس پاک نشد.");
        boolean hadTarget = target.exists();
        if (hadTarget && !target.renameTo(previous)) throw new Exception("نسخه قبلی دیتابیس قابل نگهداری موقت نبود.");
        if (!candidate.renameTo(target)) {
            if (hadTarget && previous.exists()) previous.renameTo(target);
            throw new Exception("نصب دیتابیس جدید ناموفق بود؛ نسخه قبلی حفظ شد.");
        }
        // Keep the previous file until the newly installed target passes its second validation.
    }

    private void restorePreviousDatabase(File target) {
        File previous = new File(getFilesDir(), "vehicles.sqlite.previous");
        if (!previous.exists()) return;
        if (target.exists()) target.delete();
        previous.renameTo(target);
    }

    private void discardPreviousDatabase() {
        File previous = new File(getFilesDir(), "vehicles.sqlite.previous");
        if (previous.exists()) previous.delete();
    }

    private JSONObject getVehicleTaxonomy() throws Exception {
        if (vehicleTaxonomyCache != null) return vehicleTaxonomyCache;
        synchronized (this) {
            if (vehicleTaxonomyCache == null) {
                try (InputStream in = getAssets().open("data/vehicles.min.json"); java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
                    byte[] buffer = new byte[32768]; int n;
                    while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                    vehicleTaxonomyCache = new JSONObject(new String(out.toByteArray(), "UTF-8"));
                }
            }
        }
        return vehicleTaxonomyCache;
    }

    private void appendVehiclesTaxonomy(String query, JSONArray items) {
        try {
            JSONObject root = getVehicleTaxonomy();
            JSONArray makes = root.optJSONArray("makes"), models = root.optJSONArray("models");
            if (makes == null || models == null) return;
            java.util.HashMap<String,String> names = new java.util.HashMap<>();
            for (int i=0; i<makes.length(); i++) { JSONArray m=makes.optJSONArray(i); if(m!=null && m.length()>=2) names.put(m.optString(0),m.optString(1)); }
            java.util.HashSet<String> seen = new java.util.HashSet<>();
            for (int i=0; i<items.length(); i++) { JSONObject r=items.optJSONObject(i); if(r!=null) seen.add((r.optString("make")+"|"+r.optString("model")).toLowerCase(java.util.Locale.ROOT)); }
            String q=query.trim().toLowerCase(java.util.Locale.ROOT); int added=0;
            for (int i=0; i<models.length() && added<100; i++) {
                JSONArray m=models.optJSONArray(i); if(m==null || m.length()<5) continue;
                String make=names.get(m.optString(0)); String model=m.optString(2);
                if(make==null || model.isEmpty()) continue;
                if(!make.toLowerCase(java.util.Locale.ROOT).contains(q) && !model.toLowerCase(java.util.Locale.ROOT).contains(q)) continue;
                if(!seen.add((make+"|"+model).toLowerCase(java.util.Locale.ROOT))) continue;
                JSONObject row=new JSONObject(); row.put("make",make); row.put("model",model);
                row.put("year_start",JSONObject.NULL); row.put("year_end",JSONObject.NULL);
                row.put("generations",0); row.put("engines",0); row.put("source","VehiclesDB");
                row.put("vehicle_kind",m.optString(3)); row.put("body_type",m.isNull(4) ? JSONObject.NULL : m.optString(4));
                items.put(row); added++;
            }
        } catch (Exception e) { state = "کاتالوگ جهانی خودرو در دسترس نیست: " + e.getMessage(); }
    }

    private File epaDbFile() { return new File(getFilesDir(), "epa.sqlite"); }

    private void ensureEpaDatabase() {
        File target = epaDbFile();
        if (target.exists() && validateEpaDatabase(target)) { epaDatabaseReady = true; refreshWeb(); return; }
        File temp = new File(getFilesDir(), "epa.sqlite.download");
        try (InputStream in = getAssets().open("data/epa.sqlite"); FileOutputStream out = new FileOutputStream(temp)) {
            byte[] buffer = new byte[65536]; int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            out.getFD().sync();
            if (!validateEpaDatabase(temp)) throw new Exception("بانک مشخصات مصرف سوخت EPA معتبر نیست.");
            if (target.exists() && !target.delete()) throw new Exception("Cannot replace EPA database");
            if (!temp.renameTo(target)) throw new Exception("Cannot install EPA database");
            epaDatabaseReady = true;
        } catch (Exception e) {
            temp.delete(); state = "بانک EPA نصب نشد: " + e.getMessage();
        }
        refreshWeb();
    }

    private boolean validateEpaDatabase(File file) {
        SQLiteDatabase db = null; Cursor c = null;
        try {
            db = SQLiteDatabase.openDatabase(file.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
            c = db.rawQuery("PRAGMA integrity_check", null);
            boolean ok = c.moveToFirst() && "ok".equalsIgnoreCase(c.getString(0));
            c.close(); c = null;
            if (!ok) return false;
            c = db.rawQuery("SELECT COUNT(*) FROM vehicles", null);
            return c.moveToFirst() && c.getInt(0) >= 30000;
        } catch (Exception e) { return false; }
        finally { if (c != null) c.close(); if (db != null) db.close(); }
    }

    private File dtcDbFile() { return new File(getFilesDir(), "obdex.sqlite"); }

    private void ensureDtcDatabase() {
        File target = dtcDbFile();
        if (target.exists() && validateDtcDatabase(target)) { dtcDatabaseReady = true; return; }
        File temp = new File(getFilesDir(), "obdex.sqlite.download");
        try (InputStream in = getAssets().open("data/obdex.sqlite"); FileOutputStream out = new FileOutputStream(temp)) {
            byte[] buffer = new byte[65536]; int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            out.getFD().sync();
            if (!validateDtcDatabase(temp)) throw new Exception("بانک کدهای خطا معتبر نیست.");
            if (target.exists() && !target.delete()) throw new Exception("Cannot replace diagnostic database");
            if (!temp.renameTo(target)) throw new Exception("Cannot install diagnostic database");
            dtcDatabaseReady = true;
        } catch (Exception e) {
            temp.delete(); state = "بانک آفلاین کدهای خطا در دسترس نیست: " + e.getMessage();
        }
        refreshWeb();
    }

    private boolean validateDtcDatabase(File file) {
        SQLiteDatabase db = null; Cursor c = null;
        try {
            db = SQLiteDatabase.openDatabase(file.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
            c = db.rawQuery("PRAGMA integrity_check", null);
            boolean ok = c.moveToFirst() && "ok".equalsIgnoreCase(c.getString(0));
            c.close(); c = null;
            if (!ok) return false;
            c = db.rawQuery("SELECT COUNT(*) FROM dtc", null);
            return c.moveToFirst() && c.getInt(0) >= 9000;
        } catch (Exception e) { return false; }
        finally { if (c != null) c.close(); if (db != null) db.close(); }
    }

    private boolean validateDatabase(File file) {
        SQLiteDatabase db = null;
        try {
            db = SQLiteDatabase.openDatabase(file.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
            Cursor integrity = db.rawQuery("PRAGMA integrity_check", null);
            boolean ok = integrity.moveToFirst() && "ok".equalsIgnoreCase(integrity.getString(0));
            integrity.close();
            if (!ok) return false;

            String[] tables = {"makes","models","generations","engines","engine_specs"};
            for (String table : tables) {
                Cursor t = db.rawQuery("SELECT name FROM sqlite_master WHERE type='table' AND name=?", new String[]{table});
                boolean found = t.moveToFirst();
                t.close();
                if (!found) return false;
            }

            // Conservative minimums based on the pinned upstream dataset release.
            String[] countTables = {"makes","models","generations","engines"};
            int[] minimums = {200, 3000, 7000, 30000};
            for (int i = 0; i < countTables.length; i++) {
                Cursor count = db.rawQuery("SELECT COUNT(*) FROM " + countTables[i], null);
                boolean enough = count.moveToFirst() && count.getLong(0) >= minimums[i];
                count.close();
                if (!enough) return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (db != null) db.close();
        }
    }

    private void refreshWeb() {
        if (web != null) runOnUiThread(() -> web.evaluateJavascript("window.SJRefreshStatus && window.SJRefreshStatus()", null));
    }

    private String httpGet(String urlText) throws Exception {
        URL endpoint = new URL(urlText);
        String host = endpoint.getHost();
        boolean allowedHost = "vpic.nhtsa.dot.gov".equalsIgnoreCase(host) ||
            "api.nhtsa.gov".equalsIgnoreCase(host);
        if (!"https".equalsIgnoreCase(endpoint.getProtocol()) || !allowedHost) {
            throw new Exception("Blocked non-HTTPS or unapproved automotive data endpoint.");
        }

        final int maxResponseBytes = 4 * 1024 * 1024;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection c = (HttpURLConnection) endpoint.openConnection();
            c.setRequestMethod("GET");
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Accept", "application/json");
            boolean retry = false;
            try {
                int code = c.getResponseCode();
                if (code < 200 || code >= 300) {
                    boolean transientStatus = code == 408 || code == 500 || code == 502 ||
                        code == 503 || code == 504;
                    if (attempt == 0 && transientStatus) {
                        retry = true;
                    } else {
                        throw new Exception("HTTP " + code);
                    }
                } else {
                    int contentLength = c.getContentLength();
                    if (contentLength > maxResponseBytes) {
                        throw new Exception("NHTSA response exceeded the 4 MiB safety limit.");
                    }

                    try (InputStream in = c.getInputStream();
                         java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            if (out.size() + n > maxResponseBytes) {
                                throw new Exception("NHTSA response exceeded the 4 MiB safety limit.");
                            }
                            out.write(buf, 0, n);
                        }
                        return new String(out.toByteArray(), "UTF-8");
                    }
                }
            } catch (java.io.IOException networkError) {
                if (attempt == 0) {
                    retry = true;
                } else {
                    throw networkError;
                }
            } finally {
                c.disconnect();
            }

            if (retry && attempt == 0) {
                try {
                    Thread.sleep(1000L);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new Exception("NHTSA request retry was interrupted.", interrupted);
                }
            }
        }
        throw new Exception("NHTSA request failed after one retry.");
    }

    private void callback(String name, JSONObject payload) {
        if (name == null || !Pattern.matches("[A-Za-z_$][A-Za-z0-9_$]{0,60}", name)) return;
        String arg = JSONObject.quote(payload.toString());
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window." + name + " && window." + name + "(" + arg + ")", null); });
    }

    private JSONObject lookupNhtsaComplaints(String make, String model, String year) throws Exception {
        String url = "https://api.nhtsa.gov/complaints/complaintsByVehicle?make=" + URLEncoder.encode(make, "UTF-8") +
            "&model=" + URLEncoder.encode(model, "UTF-8") + "&modelYear=" + URLEncoder.encode(year, "UTF-8");
        JSONObject root = new JSONObject(httpGet(url));
        JSONArray sourceRows = root.optJSONArray("results");
        JSONArray rows = new JSONArray();
        int total = root.optInt("count", sourceRows == null ? 0 : sourceRows.length());
        if (sourceRows != null) {
            int limit = Math.min(sourceRows.length(), 50);
            String[] fields = {"odiNumber", "manufacturer", "crash", "fire", "numberOfInjuries",
                "numberOfDeaths", "dateOfIncident", "dateComplaintFiled", "components", "summary"};
            for (int i = 0; i < limit; i++) {
                JSONObject source = sourceRows.optJSONObject(i);
                if (source == null) continue;
                JSONObject row = new JSONObject();
                for (String field : fields) {
                    Object value = source.opt(field);
                    if (value != null && value != JSONObject.NULL) row.put(field, value);
                }
                rows.put(row);
            }
        }
        JSONObject out = new JSONObject();
        out.put("count", total);
        out.put("returned", rows.length());
        out.put("truncated", total > rows.length());
        out.put("results", rows);
        out.put("source", "NHTSA ODI Complaints");
        out.put("scope", "US-market consumer complaints; reports are allegations, not confirmed defects.");
        return out;
    }

    private JSONObject decodeVinAndRecalls(String vin) throws Exception {
        if (vin == null) throw new Exception("VIN وارد نشده است.");
        String clean = vin.trim().toUpperCase();
        if (!clean.matches("[A-HJ-NPR-Z0-9]{17}")) throw new Exception("VIN باید ۱۷ نویسه داشته باشد و شامل I، O یا Q نباشد.");
        String decoded = httpGet("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/" + clean + "?format=json");
        JSONObject root = new JSONObject(decoded);
        JSONArray results = root.optJSONArray("Results");
        JSONObject vehicle = results != null && results.length() > 0 ? results.getJSONObject(0) : new JSONObject();
        JSONObject out = new JSONObject();
        out.put("vin", clean); out.put("source", "NHTSA vPIC"); out.put("decoded", vehicle);
        String make = vehicle.optString("Make", "");
        String model = vehicle.optString("Model", "");
        String year = vehicle.optString("ModelYear", "");
        if (!make.isEmpty() && !model.isEmpty() && !year.isEmpty()) {
            String recallUrl = "https://api.nhtsa.gov/recalls/recallsByVehicle?make=" + URLEncoder.encode(make,"UTF-8") +
                "&model=" + URLEncoder.encode(model,"UTF-8") + "&modelYear=" + URLEncoder.encode(year,"UTF-8");
            try { out.put("recalls", new JSONObject(httpGet(recallUrl))); }
            catch (Exception e) { out.put("recallLookupError", e.getMessage()); }
            try { out.put("complaints", lookupNhtsaComplaints(make, model, year)); }
            catch (Exception e) { out.put("complaintLookupError", e.getMessage()); }
        } else out.put("recalls", JSONObject.NULL);
        out.put("disclaimer", "پوشش NHTSA عمدتاً بازار آمریکا است؛ نتیجه VIN جایگزین اطلاعات سازنده یا بررسی بازار/تیپ خودرو نیست.");
        return out;
    }

    private boolean hasBluetoothConnectPermission() {
        return Build.VERSION.SDK_INT < 31 || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasBluetoothScanPermission() {
        if (Build.VERSION.SDK_INT >= 31) {
            return checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                && hasBluetoothConnectPermission();
        }
        return Build.VERSION.SDK_INT < 23
            || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void stopBleScanInternal() {
        BluetoothLeScanner scanner = bleScanner;
        ScanCallback callback = bleScanCallback;
        bleScanCallback = null;
        if (bleScanTimeout != null) {
            mainHandler.removeCallbacks(bleScanTimeout);
            bleScanTimeout = null;
        }
        if (scanner != null && callback != null) {
            try { scanner.stopScan(callback); } catch (Exception ignored) {}
        }
    }

    private synchronized void finishBleScan(String callbackName, String error) {
        if (callbackName == null || !callbackName.equals(bleScanCallbackName) || bleScanCallback == null) return;
        stopBleScanInternal();
        bleScanCallbackName = null;
        JSONObject response = new JSONObject();
        try {
            response.put("ok", error == null);
            response.put("complete", true);
            response.put("durationMs", BLE_SCAN_WINDOW_MS);
            if (error != null) response.put("error", error);
            JSONArray devices = new JSONArray();
            for (JSONObject device : bleScanResults.values()) devices.put(device);
            response.put("devices", devices);
        } catch (Exception ignored) {}
        bleScanResults.clear();
        callback(callbackName, response);
    }

    private void startBleScan(String callbackName) {
        runOnUiThread(() -> {
            try {
                if (!hasBluetoothScanPermission()) {
                    if (Build.VERSION.SDK_INT >= 31) {
                        requestPermissions(new String[]{Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT}, 411);
                    } else if (Build.VERSION.SDK_INT >= 23) {
                        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION}, 412);
                    }
                    JSONObject denied = new JSONObject();
                    resultPut(denied, "ok", false);
                    resultPut(denied, "error", "برای جست‌وجوی BLE مجوز Nearby devices در Android 12+ یا Location در Android 6 تا 11 لازم است. پس از تأیید، جست‌وجو را دوباره اجرا کنید.");
                    callback(callbackName, denied);
                    return;
                }
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null) throw new Exception("این گوشی Bluetooth پشتیبانی نمی‌کند.");
                if (!adapter.isEnabled()) throw new Exception("ابتدا Bluetooth گوشی را روشن کنید.");
                BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
                if (scanner == null) throw new Exception("اسکن BLE در این دستگاه در دسترس نیست.");
                stopBleScanInternal();
                bleScanCallbackName = null;
                bleScanResults.clear();
                bleScanner = scanner;
                bleScanCallbackName = callbackName;
                ScanCallback scanCallback = new ScanCallback() {
                    @Override public void onScanResult(int callbackType, ScanResult result) {
                        try {
                            if (result == null || result.getDevice() == null) return;
                            BluetoothDevice device = result.getDevice();
                            String address = device.getAddress();
                            if (address == null || address.isEmpty()) return;
                            JSONObject row = new JSONObject();
                            String name = null;
                            try { name = device.getName(); } catch (SecurityException ignored) {}
                            if ((name == null || name.trim().isEmpty()) && result.getScanRecord() != null) {
                                name = result.getScanRecord().getDeviceName();
                            }
                            row.put("name", name == null ? "BLE device" : name.trim());
                            row.put("address", address);
                            row.put("rssi", result.getRssi());
                            row.put("transport", "bluetooth_le");
                            JSONArray uuids = new JSONArray();
                            if (result.getScanRecord() != null && result.getScanRecord().getServiceUuids() != null) {
                                for (android.os.ParcelUuid uuid : result.getScanRecord().getServiceUuids()) uuids.put(uuid.toString().toLowerCase(java.util.Locale.ROOT));
                            }
                            row.put("serviceUuids", uuids);
                            row.put("profileHint", identifyBleProfile(uuids));
                            if (Build.VERSION.SDK_INT >= 26) row.put("connectable", result.isConnectable());
                            bleScanResults.put(address, row);
                        } catch (Exception ignored) {}
                    }
                    @Override public void onScanFailed(int errorCode) {
                        finishBleScan(callbackName, "اسکن BLE با کد " + errorCode + " ناموفق بود.");
                    }
                };
                bleScanCallback = scanCallback;
                ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build();
                scanner.startScan(null, settings, scanCallback);
                bleScanTimeout = () -> finishBleScan(callbackName, null);
                mainHandler.postDelayed(bleScanTimeout, BLE_SCAN_WINDOW_MS);
            } catch (Exception e) {
                JSONObject failed = new JSONObject();
                resultPut(failed, "ok", false);
                resultPut(failed, "error", e.getMessage() == null ? "شروع اسکن BLE ناموفق بود." : e.getMessage());
                callback(callbackName, failed);
            }
        });
    }

    private String identifyBleProfile(JSONArray serviceUuids) {
        for (int i = 0; i < serviceUuids.length(); i++) {
            String uuid = serviceUuids.optString(i, "").toLowerCase(java.util.Locale.ROOT);
            if ("6e400001-b5a3-f393-e0a9-e50e24dcca9e".equals(uuid)) return "nordic_uart_advertised";
            if ("0000ffe0-0000-1000-8000-00805f9b34fb".equals(uuid)) return "ffe0_uart_like_advertised";
        }
        return "unknown_ble_profile";
    }


    private synchronized boolean claimCurrentBleGatt(BluetoothGatt gatt, long sessionId) {
        if (gatt == null || sessionId != bleGattSessionId) return false;
        if (bleGatt == null) bleGatt = gatt;
        return bleGatt == gatt;
    }

    private synchronized void finishBleGatt(long sessionId, String callbackName, JSONObject payload, boolean closeConnection) {
        if (sessionId != bleGattSessionId || callbackName == null
                || !callbackName.equals(bleGattCallbackName) || bleGattCompletionSent) return;
        bleGattCompletionSent = true;
        bleGattCallbackName = null;
        if (bleGattTimeout != null) {
            mainHandler.removeCallbacks(bleGattTimeout);
            bleGattTimeout = null;
        }
        if (closeConnection) {
            BluetoothGatt current = bleGatt;
            bleGatt = null;
            if (current != null) try { current.disconnect(); current.close(); } catch (Exception ignored) {}
        }
        callback(callbackName, payload);
    }

    private JSONObject bleGattError(String message) {
        JSONObject result = new JSONObject();
        resultPut(result, "ok", false);
        resultPut(result, "complete", true);
        resultPut(result, "error", message);
        resultPut(result, "operationClass", "discovery_only");
        return result;
    }

    private void connectBleGatt(String address, String callbackName) {
        runOnUiThread(() -> {
            long sessionId = -1L;
            try {
                if (!hasBluetoothConnectPermission()) {
                    if (Build.VERSION.SDK_INT >= 31) requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, 413);
                    callback(callbackName, bleGattError("برای اتصال BLE مجوز Nearby devices لازم است؛ پس از تأیید دوباره تلاش کنید."));
                    return;
                }
                if (address == null || !address.matches("(?i)[0-9a-f]{2}(:[0-9a-f]{2}){5}")) {
                    callback(callbackName, bleGattError("شناسه دستگاه BLE معتبر نیست."));
                    return;
                }
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null || !adapter.isEnabled()) throw new Exception("Bluetooth گوشی در دسترس یا روشن نیست.");
                BluetoothDevice device = adapter.getRemoteDevice(address);

                BluetoothGatt previous;
                synchronized (this) {
                    previous = bleGatt;
                    bleGatt = null;
                    sessionId = ++bleGattSessionId;
                    bleGattCompletionSent = false;
                    bleGattCallbackName = callbackName;
                    if (bleGattTimeout != null) {
                        mainHandler.removeCallbacks(bleGattTimeout);
                        bleGattTimeout = null;
                    }
                }
                if (previous != null) try { previous.disconnect(); previous.close(); } catch (Exception ignored) {}
                final long activeSessionId = sessionId;

                BluetoothGattCallback gattCallback = new BluetoothGattCallback() {
                    @Override public void onConnectionStateChange(BluetoothGatt gatt, int status, int newState) {
                        if (!claimCurrentBleGatt(gatt, activeSessionId)) {
                            try { gatt.close(); } catch (Exception ignored) {}
                            return;
                        }
                        if (status != BluetoothGatt.GATT_SUCCESS) {
                            finishBleGatt(activeSessionId, callbackName,
                                    bleGattError("اتصال GATT ناموفق بود؛ status=" + status), true);
                            return;
                        }
                        if (newState == android.bluetooth.BluetoothProfile.STATE_CONNECTED) {
                            boolean started = false;
                            try { started = gatt.discoverServices(); } catch (SecurityException ignored) {}
                            if (!started) finishBleGatt(activeSessionId, callbackName,
                                    bleGattError("شروع کشف سرویس‌های GATT ناموفق بود."), true);
                        } else if (newState == android.bluetooth.BluetoothProfile.STATE_DISCONNECTED) {
                            if (callbackName.equals(bleGattCallbackName)) {
                                finishBleGatt(activeSessionId, callbackName,
                                        bleGattError("دستگاه BLE اتصال را قطع کرد."), true);
                            } else {
                                synchronized (MainActivity.this) {
                                    if (activeSessionId == bleGattSessionId && bleGatt == gatt) bleGatt = null;
                                }
                                try { gatt.close(); } catch (Exception ignored) {}
                            }
                        }
                    }

                    @Override public void onServicesDiscovered(BluetoothGatt gatt, int status) {
                        if (!claimCurrentBleGatt(gatt, activeSessionId)
                                || !callbackName.equals(bleGattCallbackName)) {
                            try { if (!claimCurrentBleGatt(gatt, activeSessionId)) gatt.close(); } catch (Exception ignored) {}
                            return;
                        }
                        if (status != BluetoothGatt.GATT_SUCCESS) {
                            finishBleGatt(activeSessionId, callbackName,
                                    bleGattError("خواندن فهرست سرویس‌های GATT ناموفق بود؛ status=" + status), true);
                            return;
                        }
                        JSONObject result = new JSONObject();
                        JSONArray services = new JSONArray();
                        boolean uartHint = false;
                        try {
                            for (BluetoothGattService service : gatt.getServices()) {
                                JSONObject serviceRow = new JSONObject();
                                String serviceUuid = service.getUuid().toString().toLowerCase(java.util.Locale.ROOT);
                                serviceRow.put("uuid", serviceUuid);
                                JSONArray characteristics = new JSONArray();
                                for (BluetoothGattCharacteristic characteristic : service.getCharacteristics()) {
                                    int properties = characteristic.getProperties();
                                    JSONObject characteristicRow = new JSONObject();
                                    characteristicRow.put("uuid", characteristic.getUuid().toString().toLowerCase(java.util.Locale.ROOT));
                                    characteristicRow.put("read", (properties & BluetoothGattCharacteristic.PROPERTY_READ) != 0);
                                    characteristicRow.put("write", (properties & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0);
                                    characteristicRow.put("writeWithoutResponse", (properties & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0);
                                    characteristicRow.put("notify", (properties & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0);
                                    characteristicRow.put("indicate", (properties & BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0);
                                    characteristics.put(characteristicRow);
                                }
                                serviceRow.put("characteristics", characteristics);
                                services.put(serviceRow);
                                if ("6e400001-b5a3-f393-e0a9-e50e24dcca9e".equals(serviceUuid)
                                    || "0000ffe0-0000-1000-8000-00805f9b34fb".equals(serviceUuid)) uartHint = true;
                            }
                            result.put("ok", true);
                            result.put("complete", true);
                            result.put("connected", true);
                            result.put("transport", "bluetooth_le");
                            result.put("operationClass", "discovery_only");
                            result.put("protocolReady", false);
                            result.put("uartProfileHint", uartHint);
                            result.put("services", services);
                            result.put("message", "سرویس‌ها و ویژگی‌های GATT فهرست شدند؛ هنوز پروتکل OBD تأیید نشده و هیچ characteristic نوشته یا subscribe نشده است.");
                        } catch (Exception e) {
                            result = bleGattError("ساخت گزارش سرویس‌های GATT ناموفق بود.");
                        }
                        finishBleGatt(activeSessionId, callbackName, result, false);
                    }
                };

                BluetoothGatt connected = device.connectGatt(this, false, gattCallback, BluetoothDevice.TRANSPORT_LE);
                if (connected == null) {
                    finishBleGatt(activeSessionId, callbackName,
                            bleGattError("Android نتوانست اتصال GATT را آغاز کند."), true);
                    return;
                }
                synchronized (this) {
                    if (activeSessionId == bleGattSessionId && callbackName.equals(bleGattCallbackName)
                            && (bleGatt == null || bleGatt == connected)) {
                        bleGatt = connected;
                    } else {
                        try { connected.close(); } catch (Exception ignored) {}
                        return;
                    }
                }
                Runnable timeout = () -> finishBleGatt(activeSessionId, callbackName,
                        bleGattError("مهلت ۱۵ ثانیه‌ای اتصال/کشف GATT تمام شد."), true);
                synchronized (this) {
                    if (activeSessionId == bleGattSessionId && callbackName.equals(bleGattCallbackName)) {
                        bleGattTimeout = timeout;
                        mainHandler.postDelayed(timeout, BLE_GATT_CONNECT_TIMEOUT_MS);
                    }
                }
            } catch (Exception e) {
                if (sessionId >= 0L) {
                    finishBleGatt(sessionId, callbackName,
                            bleGattError(e.getMessage() == null ? "اتصال BLE ناموفق بود." : e.getMessage()), true);
                } else {
                    callback(callbackName, bleGattError(e.getMessage() == null ? "اتصال BLE ناموفق بود." : e.getMessage()));
                }
            }
        });
    }

    private void disconnectBleGatt() {
        BluetoothGatt current;
        String pending;
        synchronized (this) {
            current = bleGatt;
            bleGatt = null;
            pending = bleGattCallbackName;
            bleGattCallbackName = null;
            bleGattCompletionSent = true;
            bleGattSessionId++;
            if (bleGattTimeout != null) {
                mainHandler.removeCallbacks(bleGattTimeout);
                bleGattTimeout = null;
            }
        }
        if (pending != null) {
            JSONObject result = bleGattError("اتصال BLE توسط کاربر قطع شد.");
            resultPut(result, "cancelled", true);
            callback(pending, result);
        }
        if (current != null) try { current.disconnect(); current.close(); } catch (Exception ignored) {}
    }

    private void connectObd(String address, String callbackName) {
        executor.execute(() -> {
            JSONObject result = new JSONObject();
            try {
                if (!hasBluetoothConnectPermission()) throw new Exception("مجوز Nearby devices / Bluetooth داده نشده است.");
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null) throw new Exception("این دستگاه Bluetooth ندارد.");
                if (!adapter.isEnabled()) throw new Exception("بلوتوث گوشی خاموش است.");
                obdReady = false;
                BluetoothDevice device = adapter.getRemoteDevice(address);
                BluetoothSocket socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                socket.connect();
                BluetoothSocket old = obdSocket; if (old != null) try { old.close(); } catch (Exception ignored) {}
                obdSocket = socket;
                obdState = "متصل به " + device.getName();
                try {
                    writeObd("ATZ"); readObd(3000);
                    writeObd("ATE0"); readObd(1500);
                    writeObd("ATL0"); readObd(1500);
                    writeObd("ATS0"); readObd(1500);
                    writeObd("ATH0"); readObd(1500);
                    writeObd("ATSP0"); readObd(2500);
                    obdReady = true;
                    obdState = "آداپتور ELM327 آماده دریافت فرمان‌های خواندنی است.";
                } catch (Exception initError) {
                    obdReady = false;
                    obdState = "بلوتوث متصل است اما راه‌اندازی ELM327 تأیید نشد: " + initError.getMessage();
                }
                result.put("ok", true); result.put("protocolReady", obdReady); result.put("state", obdState); result.put("device", device.getName()); result.put("address", address);
            } catch (Exception e) {
                obdState = "اتصال ناموفق: " + e.getMessage();
                resultPut(result, "ok", false); resultPut(result, "state", obdState);
            }
            callback(callbackName, result);
        });
    }

    private void resultPut(JSONObject o, String k, Object v) { try { o.put(k,v); } catch(Exception ignored){} }
    private synchronized void writeObd(String command) throws Exception {
        BluetoothSocket s = obdSocket; if (s == null || !s.isConnected()) throw new Exception("آداپتور متصل نیست.");
        OutputStream out = s.getOutputStream(); out.write((command + "\r").getBytes("US-ASCII")); out.flush();
    }
    private synchronized String readObd(long timeoutMs) throws Exception {
        BluetoothSocket s = obdSocket; if (s == null || !s.isConnected()) throw new Exception("آداپتور متصل نیست.");
        InputStream in = s.getInputStream(); StringBuilder b = new StringBuilder(); long end = System.currentTimeMillis() + timeoutMs;
        boolean promptReceived = false;
        while (System.currentTimeMillis() < end) {
            if (in.available() > 0) {
                int ch = in.read();
                if (ch < 0) break;
                if (ch == '>') { promptReceived = true; break; }
                if (ch != '\r' && ch != '\n') b.append((char)ch);
            } else Thread.sleep(30);
        }
        if (!promptReceived) {
            throw new Exception(b.length() == 0
                ? "مهلت دریافت پاسخ از آداپتور تمام شد."
                : "پاسخ آداپتور ناقص است؛ نشانگر پایان پاسخ دریافت نشد.");
        }
        String response = b.toString().trim();
        if (response.isEmpty()) throw new Exception("آداپتور پاسخ خالی برگرداند.");
        return response;
    }

    public class Bridge {
        @JavascriptInterface public String secureSessionLoad() { JSONObject o=new JSONObject();try{o.put("ok",true);o.put("data",readEncryptedSession());}catch(Exception e){resultPut(o,"ok",false);resultPut(o,"error",e.getMessage());}return o.toString(); }
        @JavascriptInterface public boolean secureSessionSave(String content) { try{if(content==null||content.isEmpty()){File current=secureSessionFile();File previous=new File(getFilesDir(),"sj-cloud-session.enc.previous");if(current.exists()&&!current.delete())throw new Exception("Cannot delete encrypted session");if(previous.exists()&&!previous.delete())throw new Exception("Cannot delete previous encrypted session");return true;}writeEncryptedSession(content);return true;}catch(Exception e){state="ذخیره نشست امن ناموفق: "+e.getMessage();return false;} }
        @JavascriptInterface public void printPage(String jobName) {
            final String name = jobName != null && jobName.matches("[A-Za-z0-9._-]{1,60}") ? jobName : "SJ-Maintenance";
            runOnUiThread(() -> {
                android.print.PrintManager manager = (android.print.PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (manager != null) manager.print(name, web.createPrintDocumentAdapter(name), new android.print.PrintAttributes.Builder().build());
            });
        }
        @JavascriptInterface public boolean secureAiSave(String token) {
            try {
                if (token == null || token.isEmpty()) return !aiTokenFile().exists() || aiTokenFile().delete();
                if (token.length() > 4096) return false;
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, getStorageKey());
                byte[] encrypted = cipher.doFinal(token.getBytes("UTF-8"));
                try (FileOutputStream out = new FileOutputStream(aiTokenFile())) {
                    out.write(cipher.getIV());
                    out.write(encrypted);
                    out.getFD().sync();
                }
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public String secureAiLoad() {
            JSONObject o = new JSONObject();
            try {
                File file = aiTokenFile();
                String token = "";
                if (file.isFile() && file.length() > 12 && file.length() < 16384) {
                    byte[] all = new byte[(int) file.length()];
                    try (java.io.DataInputStream in = new java.io.DataInputStream(new FileInputStream(file))) { in.readFully(all); }
                    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                    cipher.init(Cipher.DECRYPT_MODE, getStorageKey(), new GCMParameterSpec(128, java.util.Arrays.copyOfRange(all, 0, 12)));
                    token = new String(cipher.doFinal(java.util.Arrays.copyOfRange(all, 12, all.length)), "UTF-8");
                }
                o.put("ok", true);
                o.put("data", token);
            } catch (Exception e) { resultPut(o, "ok", false); }
            return o.toString();
        }
        @JavascriptInterface public boolean secureApiSecretsSave(String content) {
            try {
                if (content == null || content.isEmpty() || "{}".equals(content)) { File file=apiSecretsFile(); File previous=new File(getFilesDir(),"sj-api-secrets.enc.previous"); File temporary=new File(getFilesDir(),"sj-api-secrets.enc.tmp"); boolean ok=true; if(file.exists())ok=file.delete()&&ok; if(previous.exists())ok=previous.delete()&&ok; if(temporary.exists())ok=temporary.delete()&&ok; return ok; }
                if (content.getBytes("UTF-8").length > 64 * 1024) return false;
                JSONObject parsed = new JSONObject(content);
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, getStorageKey());
                byte[] encrypted = cipher.doFinal(parsed.toString().getBytes("UTF-8"));
                File target=apiSecretsFile(), temporary=new File(getFilesDir(),"sj-api-secrets.enc.tmp");
                try(FileOutputStream out=new FileOutputStream(temporary)){out.write(cipher.getIV());out.write(encrypted);out.getFD().sync();}
                replacePrivateFile(temporary,target,"sj-api-secrets.enc.previous");
                File previous=new File(getFilesDir(),"sj-api-secrets.enc.previous"); if(previous.exists()&&!previous.delete())throw new Exception("Could not clear obsolete API secret backup");
                return true;
            } catch(Exception e){return false;}
        }
        @JavascriptInterface public String secureApiSecretsLoad() {
            JSONObject result=new JSONObject();
            try {
                File file=apiSecretsFile(); recoverPrivateFile(file,"sj-api-secrets.enc.previous"); String data="{}";
                if(file.isFile()){
                    if(file.length()<13||file.length()>80*1024)throw new Exception("Invalid encrypted API secret file");
                    byte[] all=new byte[(int)file.length()];
                    try(java.io.DataInputStream in=new java.io.DataInputStream(new FileInputStream(file))){in.readFully(all);}
                    Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
                    cipher.init(Cipher.DECRYPT_MODE,getStorageKey(),new GCMParameterSpec(128,java.util.Arrays.copyOfRange(all,0,12)));
                    data=new String(cipher.doFinal(java.util.Arrays.copyOfRange(all,12,all.length)),"UTF-8");new JSONObject(data);
                }
                result.put("ok",true);result.put("data",data);
            } catch(Exception e){resultPut(result,"ok",false);resultPut(result,"error","Secure API secret storage unavailable");}
            return result.toString();
        }
        @JavascriptInterface public String secureLoad() {
            JSONObject o=new JSONObject(); try { o.put("ok",true); o.put("data",readEncryptedData()); }
            catch(Exception e) { resultPut(o,"ok",false); resultPut(o,"error",e.getMessage()); } return o.toString();
        }
        @JavascriptInterface public boolean secureSave(String content) {
            try { writeEncryptedData(content == null ? "" : content); return true; }
            catch(Exception e) { state="ذخیره امن ناموفق: "+e.getMessage(); return false; }
        }
        @JavascriptInterface public boolean saveJsonBackupFile(String filename, String content, String callbackName) {
            if (filename == null || !filename.matches("[A-Za-z0-9._-]{1,100}\\.json")) return false;
            if (content == null || content.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 60 * 1024 * 1024) return false;
            if (callbackName == null || !Pattern.matches("[A-Za-z_$][A-Za-z0-9_$]{0,60}", callbackName)) return false;
            synchronized (MainActivity.this) {
                if (pendingJsonBackupContent != null) return false;
                pendingJsonBackupFilename = filename;
                pendingJsonBackupContent = content;
                pendingJsonBackupCallback = callbackName;
            }
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("application/json");
                    intent.putExtra(Intent.EXTRA_TITLE, pendingJsonBackupFilename);
                    startActivityForResult(intent, REQUEST_SAVE_JSON_BACKUP);
                } catch (Exception e) {
                    JSONObject response = new JSONObject();
                    resultPut(response, "ok", false);
                    resultPut(response, "message", "بازکردن محل ذخیره فایل ناموفق بود: " + e.getMessage());
                    String callback = pendingJsonBackupCallback;
                    pendingJsonBackupFilename = null;
                    pendingJsonBackupContent = null;
                    pendingJsonBackupCallback = null;
                    callback(callback, response);
                }
            });
            return true;
        }

        @JavascriptInterface public void copyBackup(String content) {
            ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (clipboard != null) { clipboard.setPrimaryClip(ClipData.newPlainText("SJ Maintenance Backup", content)); runOnUiThread(() -> Toast.makeText(MainActivity.this, "نسخه پشتیبان کپی شد", Toast.LENGTH_SHORT).show()); }
        }
        @JavascriptInterface public void retryVehicleDatabase() { scheduleDatabaseAttempt(); }
        @JavascriptInterface public String status() {
            JSONObject o = new JSONObject();
            try { o.put("database_installed", databaseReady); o.put("database_installing", databaseAttemptInProgress || databaseRetryQueued); o.put("diagnostic_database_installed", dtcDatabaseReady); o.put("epa_database_installed", epaDatabaseReady); o.put("message", state); o.put("obd_connected", obdSocket != null && obdSocket.isConnected()); o.put("obd_state", obdState); }
            catch (Exception ignored) {}
            return o.toString();
        }
        @JavascriptInterface public String dataManifest() {
            JSONObject manifest = new JSONObject();
            try (InputStream in=getAssets().open("data/manifest.json"); java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()) {
                byte[] buffer=new byte[8192]; int n; while((n=in.read(buffer))!=-1) out.write(buffer,0,n);
                manifest = new JSONObject(new String(out.toByteArray(),"UTF-8"));
            } catch(Exception ignored) {}
            try (InputStream in=getAssets().open("data/epa-manifest.json"); java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()) {
                byte[] buffer=new byte[8192]; int n; while((n=in.read(buffer))!=-1) out.write(buffer,0,n);
                manifest.put("epa",new JSONObject(new String(out.toByteArray(),"UTF-8")));
            } catch(Exception ignored) {}
            return manifest.toString();
        }

        @JavascriptInterface public String search(String query) {
            JSONArray items = new JSONArray();
            if (query == null || query.trim().length() < 2) return items.toString();
            File f = dbFile(); if (!f.exists()) return items.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(f.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String like = "%" + query.trim() + "%";
                c = db.rawQuery("SELECT m.name AS make, mo.name AS model, mo.year_start, mo.year_end, COUNT(DISTINCT g.id) AS generations, COUNT(DISTINCT e.id) AS engines FROM makes m JOIN models mo ON mo.make_id=m.id LEFT JOIN generations g ON g.model_id=mo.id LEFT JOIN engines e ON e.generation_id=g.id WHERE m.name LIKE ? OR mo.name LIKE ? GROUP BY m.id, mo.id ORDER BY m.name, mo.name LIMIT 100", new String[]{like,like});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject(); row.put("make", c.getString(0)); row.put("model", c.getString(1));
                    row.put("year_start", c.isNull(2) ? JSONObject.NULL : c.getString(2)); row.put("year_end", c.isNull(3) ? JSONObject.NULL : c.getString(3));
                    row.put("generations", c.getInt(4)); row.put("engines", c.getInt(5));
                    row.put("source", "vehicle-makes-models · ODbL-1.0");
                    items.put(row);
                }
            } catch (Exception e) { state = "خطای جست‌وجو: " + e.getMessage(); }
            finally { if (c != null) c.close(); if (db != null) db.close(); }
            appendVehiclesTaxonomy(query, items);
            return items.toString();
        }
        @JavascriptInterface public String vehicleDetails(String make, String model) {
            JSONArray results = new JSONArray();
            if (!databaseReady || make == null || model == null || make.trim().isEmpty() || model.trim().isEmpty()) return results.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(dbFile().getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String sql = "SELECT mo.year_start,mo.year_end,g.name,g.year_start,g.year_end,g.body_type," +
                    "e.id,e.label,e.fuel_type,e.cylinders,e.displacement_cc,e.power_hp,e.torque_nm,e.transmission,e.drivetrain," +
                    "e.zero_to_hundred_s,e.top_speed_kmh,e.fuel_economy_combined_l100,e.length_mm,e.width_mm,e.height_mm,e.wheelbase_mm,e.curb_weight_kg " +
                    "FROM makes m JOIN models mo ON mo.make_id=m.id " +
                    "LEFT JOIN generations g ON g.model_id=mo.id " +
                    "LEFT JOIN engines e ON e.generation_id=g.id " +
                    "WHERE m.name = ? COLLATE NOCASE AND mo.name = ? COLLATE NOCASE " +
                    "ORDER BY COALESCE(g.year_start,mo.year_start) DESC,e.power_hp DESC,e.label LIMIT 200";
                c = db.rawQuery(sql, new String[]{make.trim(), model.trim()});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject();
                    row.put("model_year_start", c.isNull(0) ? JSONObject.NULL : c.getString(0));
                    row.put("model_year_end", c.isNull(1) ? JSONObject.NULL : c.getString(1));
                    row.put("generation", c.isNull(2) ? JSONObject.NULL : c.getString(2));
                    row.put("generation_year_start", c.isNull(3) ? JSONObject.NULL : c.getString(3));
                    row.put("generation_year_end", c.isNull(4) ? JSONObject.NULL : c.getString(4));
                    row.put("body_type", c.isNull(5) ? JSONObject.NULL : c.getString(5));
                    row.put("engine_id", c.isNull(6) ? JSONObject.NULL : c.getLong(6));
                    row.put("engine_label", c.isNull(7) ? JSONObject.NULL : c.getString(7));
                    row.put("fuel_type", c.isNull(8) ? JSONObject.NULL : c.getString(8));
                    row.put("cylinders", c.isNull(9) ? JSONObject.NULL : c.getDouble(9));
                    row.put("displacement_cc", c.isNull(10) ? JSONObject.NULL : c.getDouble(10));
                    row.put("power_hp", c.isNull(11) ? JSONObject.NULL : c.getDouble(11));
                    row.put("torque_nm", c.isNull(12) ? JSONObject.NULL : c.getDouble(12));
                    row.put("transmission", c.isNull(13) ? JSONObject.NULL : c.getString(13));
                    row.put("drivetrain", c.isNull(14) ? JSONObject.NULL : c.getString(14));
                    row.put("zero_to_hundred_s", c.isNull(15) ? JSONObject.NULL : c.getDouble(15));
                    row.put("top_speed_kmh", c.isNull(16) ? JSONObject.NULL : c.getDouble(16));
                    row.put("fuel_economy_combined_l100", c.isNull(17) ? JSONObject.NULL : c.getDouble(17));
                    row.put("length_mm", c.isNull(18) ? JSONObject.NULL : c.getDouble(18));
                    row.put("width_mm", c.isNull(19) ? JSONObject.NULL : c.getDouble(19));
                    row.put("height_mm", c.isNull(20) ? JSONObject.NULL : c.getDouble(20));
                    row.put("wheelbase_mm", c.isNull(21) ? JSONObject.NULL : c.getDouble(21));
                    row.put("curb_weight_kg", c.isNull(22) ? JSONObject.NULL : c.getDouble(22));
                    row.put("source", "vehicle-makes-models · ODbL-1.0");
                    row.put("source_attribution", "vehicle-makes-models; upstream source named by project: autoevolution.com");
                    results.put(row);
                }
            } catch (Exception e) {
                state = "خطای دریافت نسل و موتور: " + e.getMessage();
            } finally {
                if (c != null) c.close();
                if (db != null) db.close();
            }
            return results.toString();
        }

        @JavascriptInterface public String vehicleEngineSpecs(String engineIdText) {
            JSONArray results = new JSONArray();
            if (!databaseReady || engineIdText == null || !engineIdText.matches("[0-9]{1,12}")) return results.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(dbFile().getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                c = db.rawQuery("SELECT key,value FROM engine_specs WHERE engine_id=? ORDER BY key LIMIT 120",
                    new String[]{engineIdText});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject();
                    row.put("key", c.getString(0));
                    row.put("value", c.isNull(1) ? JSONObject.NULL : c.getString(1));
                    results.put(row);
                }
            } catch (Exception e) {
                state = "خطای دریافت مشخصات تکمیلی موتور: " + e.getMessage();
            } finally {
                if (c != null) c.close();
                if (db != null) db.close();
            }
            return results.toString();
        }

        @JavascriptInterface public String searchEpa(String query) {
            JSONArray results = new JSONArray();
            if (!epaDatabaseReady || query == null || query.trim().length() < 2) return results.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(epaDbFile().getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String like = "%" + query.trim() + "%";
                c = db.rawQuery("SELECT id,year,make,model,displ,cylinders,trany,drive,fuel_type1,city08,highway08,comb08,fuel_type2,atv_type,range_miles,ev_motor,vehicle_class,co2,ghg_score FROM vehicles WHERE make LIKE ? COLLATE NOCASE OR model LIKE ? COLLATE NOCASE ORDER BY year DESC,make,model,id LIMIT 100", new String[]{like,like});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject();
                    row.put("id",c.getLong(0)); row.put("year",c.getInt(1));
                    row.put("make",c.getString(2)); row.put("model",c.getString(3));
                    row.put("displacement_l",c.isNull(4)?JSONObject.NULL:c.getDouble(4));
                    row.put("cylinders",c.isNull(5)?JSONObject.NULL:c.getDouble(5));
                    row.put("transmission",c.isNull(6)?JSONObject.NULL:c.getString(6));
                    row.put("drivetrain",c.isNull(7)?JSONObject.NULL:c.getString(7));
                    row.put("fuel_type",c.isNull(8)?JSONObject.NULL:c.getString(8));
                    row.put("city_mpg",c.isNull(9)?JSONObject.NULL:c.getDouble(9));
                    row.put("highway_mpg",c.isNull(10)?JSONObject.NULL:c.getDouble(10));
                    row.put("combined_mpg",c.isNull(11)?JSONObject.NULL:c.getDouble(11));
                    row.put("alternate_fuel",c.isNull(12)?JSONObject.NULL:c.getString(12));
                    row.put("alternative_vehicle_type",c.isNull(13)?JSONObject.NULL:c.getString(13));
                    row.put("range_miles",c.isNull(14)?JSONObject.NULL:c.getDouble(14));
                    row.put("ev_motor",c.isNull(15)?JSONObject.NULL:c.getString(15));
                    row.put("vehicle_class",c.isNull(16)?JSONObject.NULL:c.getString(16));
                    row.put("co2_g_mile",c.isNull(17)?JSONObject.NULL:c.getDouble(17));
                    row.put("ghg_score",c.isNull(18)?JSONObject.NULL:c.getString(18));
                    row.put("source","FuelEconomy.gov · US DOE/EPA");
                    results.put(row);
                }
            } catch (Exception e) { state = "خطای جست‌وجوی بانک EPA: " + e.getMessage(); }
            finally { if (c != null) c.close(); if (db != null) db.close(); }
            return results.toString();
        }

        @JavascriptInterface public String searchDtc(String query) {
            JSONArray results = new JSONArray();
            if (!dtcDatabaseReady || query == null || query.trim().length() < 2) return results.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(dtcDbFile().getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String q = query.trim().toUpperCase(); String like = "%" + q + "%";
                c = db.rawQuery("SELECT code,category,title_en,title_de,description_en,description_de,components_json,causes_json,symptoms_json,repair_json,flags_json,related_json,sources_json,reviewed FROM dtc WHERE code LIKE ? OR UPPER(title_en) LIKE ? OR UPPER(title_de) LIKE ? OR UPPER(description_en) LIKE ? OR UPPER(description_de) LIKE ? ORDER BY CASE WHEN code=? THEN 0 ELSE 1 END, code LIMIT 30", new String[]{like,like,like,like,like,q});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject();
                    row.put("code", c.getString(0)); row.put("category", c.getString(1));
                    row.put("title_en", c.getString(2)); row.put("title_de", c.getString(3));
                    row.put("description_en", c.getString(4)); row.put("description_de", c.getString(5));
                    row.put("components", new JSONArray(c.getString(6)));
                    row.put("causes", new JSONArray(c.getString(7)));
                    row.put("symptoms", new JSONArray(c.getString(8)));
                    row.put("repair", new JSONObject(c.getString(9)));
                    row.put("flags", new JSONObject(c.getString(10)));
                    row.put("related_codes", new JSONArray(c.getString(11)));
                    row.put("sources", new JSONArray(c.getString(12)));
                    row.put("reviewed", c.getString(13));
                    row.put("source", "OBDex · CC0-1.0 · generic OBD-II");
                    results.put(row);
                }
            } catch (Exception e) { state = "خطای جست‌وجوی DTC: " + e.getMessage(); }
            finally { if (c != null) c.close(); if (db != null) db.close(); }
            return results.toString();
        }
        @JavascriptInterface public String searchPid(String query) {
            JSONArray results = new JSONArray();
            if (!dtcDatabaseReady || query == null || query.trim().length() < 1) return results.toString();
            SQLiteDatabase db = null; Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(dtcDbFile().getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String q=query.trim().toUpperCase(); String like="%"+q+"%";
                c=db.rawQuery("SELECT mode,pid,bytes,name_en,name_de,formula,unit,range_json,sources_json FROM pids WHERE pid LIKE ? OR UPPER(name_en) LIKE ? OR UPPER(name_de) LIKE ? ORDER BY mode,pid LIMIT 60",new String[]{like,like,like});
                while(c.moveToNext()){
                    JSONObject row=new JSONObject(); row.put("mode",c.getString(0)); row.put("pid",c.getString(1));
                    row.put("bytes",c.isNull(2)?JSONObject.NULL:c.getInt(2)); row.put("name_en",c.getString(3)); row.put("name_de",c.getString(4));
                    row.put("formula",c.isNull(5)?JSONObject.NULL:c.getString(5)); row.put("unit",c.isNull(6)?JSONObject.NULL:c.getString(6));
                    row.put("range",c.isNull(7)?JSONObject.NULL:new JSONArray(c.getString(7))); row.put("sources",new JSONArray(c.getString(8)));
                    results.put(row);
                }
            } catch(Exception e){ state="خطای جست‌وجوی PID: "+e.getMessage(); }
            finally { if(c!=null)c.close(); if(db!=null)db.close(); }
            return results.toString();
        }

        @JavascriptInterface public void decodeVin(String vin, String callbackName) {
            executor.execute(() -> { JSONObject result = new JSONObject(); try { result = decodeVinAndRecalls(vin); result.put("ok",true); } catch(Exception e) { resultPut(result,"ok",false); resultPut(result,"error",e.getMessage()); } callback(callbackName,result); });
        }
        @JavascriptInterface public String pairedBluetoothDevices() {
            JSONArray list = new JSONArray();
            try {
                if (!hasBluetoothConnectPermission()) return new JSONObject().put("error","مجوز بلوتوث داده نشده است.").toString();
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null) return new JSONObject().put("error","Bluetooth پشتیبانی نمی‌شود.").toString();
                if (!adapter.isEnabled()) return new JSONObject().put("error","بلوتوث گوشی خاموش است.").toString();
                Set<BluetoothDevice> devices = adapter.getBondedDevices();
                for (BluetoothDevice d : devices) { JSONObject x = new JSONObject(); x.put("name",d.getName()); x.put("address",d.getAddress()); x.put("bonded",true); list.put(x); }
                return new JSONObject().put("devices",list).toString();
            } catch (Exception e) { return "{\"error\":" + JSONObject.quote(e.getMessage()) + "}"; }
        }
        @JavascriptInterface public void startBleDiscovery(String callbackName) { startBleScan(callbackName); }
        @JavascriptInterface public void connectBleGatt(String address, String callbackName) { connectBleGatt(address, callbackName); }
        @JavascriptInterface public void disconnectBleGatt() { disconnectBleGatt(); }
        @JavascriptInterface public void stopBleDiscovery() { runOnUiThread(() -> finishBleScan(bleScanCallbackName, null)); }
        @JavascriptInterface public void connectObdBluetooth(String address, String callbackName) { connectObd(address, callbackName); }
        @JavascriptInterface public void sendObdCommand(String command, String callbackName) {
            executor.execute(() -> { JSONObject r = new JSONObject(); try {
                if (!obdReady) throw new Exception("راه‌اندازی آداپتور تأیید نشده است؛ اتصال را دوباره بررسی کنید.");
                String normalized = command == null ? "" : command.replaceAll("\\s+", "").toUpperCase(java.util.Locale.ROOT);
                if (!normalized.matches("(?:03|0100|0120|0140|0160|0180|01A0|01C0|01E0|010C|010D|0105|0104|010B|010F|0111|0142|01A6|0902|0202|020C|020D|0205|0204)"))
                    throw new Exception("این مسیر فقط فرمان‌های خواندنی استاندارد فعلی را می‌پذیرد.");
                writeObd(normalized); String response = readObd(normalized.equals("0902") ? 8000 : 3500);
                r.put("ok",true); r.put("command",normalized); r.put("operationClass","read_only"); r.put("response",response);
            } catch(Exception e) { resultPut(r,"ok",false); resultPut(r,"error",e.getMessage()); } callback(callbackName,r); });
        }
        @JavascriptInterface public void disconnectObd() { try { obdReady=false; BluetoothSocket s=obdSocket; obdSocket=null; if(s!=null)s.close(); obdState="آداپتور قطع شد"; } catch(Exception e){obdState="خطا در قطع اتصال: "+e.getMessage();} }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent resultData) {
        super.onActivityResult(requestCode, resultCode, resultData);
        if (requestCode == REQUEST_OPEN_APP_FILE) {
            ValueCallback<Uri[]> fileCallback = pendingFileChooserCallback;
            pendingFileChooserCallback = null;
            if (fileCallback != null) {
                Uri[] selected = null;
                if (resultCode == RESULT_OK) {
                    try {
                        selected = WebChromeClient.FileChooserParams.parseResult(resultCode, resultData);
                    } catch (Exception ignored) {
                        selected = null;
                    }
                }
                fileCallback.onReceiveValue(selected);
            }
            return;
        }
        if (requestCode != REQUEST_SAVE_JSON_BACKUP) return;

        String callbackName = pendingJsonBackupCallback;
        String content = pendingJsonBackupContent;
        JSONObject response = new JSONObject();
        try {
            if (resultCode != RESULT_OK || resultData == null || resultData.getData() == null) {
                response.put("ok", false);
                response.put("cancelled", true);
                response.put("message", "ذخیره فایل لغو شد.");
            } else if (content == null) {
                response.put("ok", false);
                response.put("message", "محتوای پشتیبان در دسترس نیست.");
            } else {
                Uri destination = resultData.getData();
                try (OutputStream out = getContentResolver().openOutputStream(destination, "w")) {
                    if (out == null) throw new Exception("Cannot open selected backup destination.");
                    out.write(content.getBytes("UTF-8"));
                    out.flush();
                }
                response.put("ok", true);
                response.put("message", "فایل پشتیبان ذخیره شد.");
                response.put("uri", destination.toString());
            }
        } catch (Exception e) {
            resultPut(response, "ok", false);
            resultPut(response, "message", "ذخیره فایل پشتیبان ناموفق بود: " + e.getMessage());
        } finally {
            pendingJsonBackupFilename = null;
            pendingJsonBackupContent = null;
            pendingJsonBackupCallback = null;
        }
        callback(callbackName, response);
    }

    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() {
        stopBleScanInternal();
        disconnectBleGatt();
        try { if(obdSocket!=null)obdSocket.close(); } catch(Exception ignored){}
        if (pendingFileChooserCallback != null) {
            pendingFileChooserCallback.onReceiveValue(null);
            pendingFileChooserCallback = null;
        }
        executor.shutdownNow();
        dataExecutor.shutdownNow();
        super.onDestroy();
    }
}
