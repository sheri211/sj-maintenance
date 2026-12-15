package com.sj.maintenance;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.widget.Toast;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String DB_URL = "https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/vehicles.sqlite";
    private WebView web;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile String state = "در حال بررسی دیتابیس…";
    private volatile boolean databaseReady = false;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return url == null || !url.startsWith("file:///android_asset/");
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "SJBridge");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        executor.execute(this::ensureDatabase);
    }

    private File dbFile() { return new File(getFilesDir(), "vehicles.sqlite"); }

    private void ensureDatabase() {
        File target = dbFile();
        if (target.exists() && validateDatabase(target)) {
            databaseReady = true;
            state = "پایگاه داده محلی آماده است.";
            return;
        }
        state = "در حال دریافت دیتابیس خودروها…";
        File temp = new File(getFilesDir(), "vehicles.sqlite.download");
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(DB_URL).openConnection();
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(60000);
            connection.setInstanceFollowRedirects(true);
            connection.connect();
            if (connection.getResponseCode() != 200) throw new Exception("HTTP " + connection.getResponseCode());
            try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(temp)) {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                out.getFD().sync();
            }
            if (!validateDatabase(temp)) throw new Exception("ساختار دیتابیس معتبر نیست.");
            if (target.exists()) target.delete();
            if (!temp.renameTo(target)) throw new Exception("نصب دیتابیس ناموفق بود.");
            databaseReady = true;
            state = "دیتابیس خودرو با موفقیت نصب شد.";
        } catch (Exception e) {
            temp.delete();
            state = "دریافت دیتابیس ناموفق بود: " + e.getMessage();
        } finally {
            if (connection != null) connection.disconnect();
            runOnUiThread(() -> web.evaluateJavascript("window.SJRefreshStatus && window.SJRefreshStatus()", null));
        }
    }

    private boolean validateDatabase(File file) {
        SQLiteDatabase db = null;
        try {
            db = SQLiteDatabase.openDatabase(file.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
            Cursor c = db.rawQuery("PRAGMA integrity_check", null);
            boolean ok = c.moveToFirst() && "ok".equalsIgnoreCase(c.getString(0));
            c.close();
            if (!ok) return false;
            String[] tables = {"makes","models","generations","engines","engine_specs"};
            for (String table : tables) {
                Cursor t = db.rawQuery("SELECT name FROM sqlite_master WHERE type='table' AND name=?", new String[]{table});
                boolean found = t.moveToFirst(); t.close();
                if (!found) return false;
            }
            return true;
        } catch (Exception e) { return false; }
        finally { if (db != null) db.close(); }
    }

    public class Bridge {
        @JavascriptInterface public String status() {
            JSONObject o = new JSONObject();
            try { o.put("database_installed", databaseReady); o.put("message", state); }
            catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface public String search(String query) {
            JSONArray items = new JSONArray();
            if (query == null || query.trim().length() < 2) return items.toString();
            File f = dbFile();
            if (!f.exists()) return items.toString();
            SQLiteDatabase db = null;
            Cursor c = null;
            try {
                db = SQLiteDatabase.openDatabase(f.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                String like = "%" + query.trim() + "%";
                c = db.rawQuery("SELECT m.name AS make, mo.name AS model, mo.year_start, mo.year_end, COUNT(DISTINCT g.id) AS generations, COUNT(DISTINCT e.id) AS engines FROM makes m JOIN models mo ON mo.make_id=m.id LEFT JOIN generations g ON g.model_id=mo.id LEFT JOIN engines e ON e.generation_id=g.id WHERE m.name LIKE ? OR mo.name LIKE ? GROUP BY m.id, mo.id ORDER BY m.name, mo.name LIMIT 100", new String[]{like,like});
                while (c.moveToNext()) {
                    JSONObject row = new JSONObject();
                    row.put("make", c.getString(0)); row.put("model", c.getString(1));
                    row.put("year_start", c.isNull(2) ? JSONObject.NULL : c.getString(2));
                    row.put("year_end", c.isNull(3) ? JSONObject.NULL : c.getString(3));
                    row.put("generations", c.getInt(4)); row.put("engines", c.getInt(5));
                    items.put(row);
                }
            } catch (Exception e) { state = "خطای جست‌وجو: " + e.getMessage(); }
            finally { if (c != null) c.close(); if (db != null) db.close(); }
            return items.toString();
        }
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
    @Override protected void onDestroy() { executor.shutdownNow(); super.onDestroy(); }
}
