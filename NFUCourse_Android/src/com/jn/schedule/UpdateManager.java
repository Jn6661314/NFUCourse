package com.jn.schedule;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.DialogInterface;
import android.net.Uri;
import android.os.Environment;
import android.os.StatFs;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;

/** 连接云服务手动检查更新；热更新前先做生效性预检，无法生效时提示必须下载完整包。 */
public class UpdateManager {
    private static final String UPDATE_URL = "https://nfucourse-web.app.workbuddy.host/api/app_update?sharecode=FSQSAVLVSJ";
    private static final String[] REQUIRED_FILES = {
            "index.html", "manifest.js", "bundle.js", "runtime.js", "wx-shim.js"
    };
    private static final long MIN_FREE_BYTES = 16L * 1024 * 1024;
    private final Activity activity;
    private final WebView webView;

    public UpdateManager(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    public String localVersion() {
        File f = new File(activity.getFilesDir(), "www_version.txt");
        try {
            if (f.exists()) {
                String v = new String(readBytes(new java.io.FileInputStream(f)), StandardCharsets.UTF_8).trim();
                if (!v.isEmpty()) return v;
            }
        } catch (Exception ignored) {}
        try {
            android.content.pm.PackageInfo pi = activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0);
            if (pi.versionName != null && !pi.versionName.isEmpty()) return pi.versionName;
        } catch (Exception ignored) {}
        return "1.0.12";
    }

    private int localVersionCode() {
        try {
            android.content.pm.PackageInfo pi = activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0);
            return pi.versionCode;
        } catch (Exception ignored) {
            return 0;
        }
    }

    public void check() {
        Toast.makeText(activity, "正在向服务器检查更新…", Toast.LENGTH_SHORT).show();
        final String url = UPDATE_URL + "&versionCode=" + localVersionCode();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    final JSONObject info = fetchJson(url);
                    activity.runOnUiThread(new Runnable() {
                        @Override public void run() { showDialog(info); }
                    });
                } catch (final Exception e) {
                    activity.runOnUiThread(new Runnable() {
                        @Override public void run() {
                            Toast.makeText(activity, "检查更新失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }
        }, "jn-check-update").start();
    }

    /** 返回热更新不可生效的原因；返回 null 表示可以热更新。 */
    private String hotUpdateBlocker(JSONObject info) {
        try {
            if (info.optBoolean("requiresFullApk", false) || !info.optBoolean("hotUpdateEligible", true)) {
                String reason = info.optString("hotUpdateReason", "");
                return reason.isEmpty() ? "当前安装包不支持热更新，必须下载完整安装包" : reason;
            }
            JSONObject hot = info.optJSONObject("hotUpdate");
            if (hot == null || hot.optString("url", "").isEmpty()) {
                return "服务器未提供热更新包";
            }
            int minCode = hot.optInt("minApkVersionCode", 0);
            if (minCode > localVersionCode()) {
                return "当前安装包原生版本过旧，热更新无法生效（需要 versionCode " + minCode + " 及以上）";
            }
            String local = localVersion();
            String hotVer = hot.optString("version", info.optString("version", local));
            if (compareVersion(info.optString("version", local), local) > 0 && compareVersion(hotVer, local) <= 0) {
                return "热更新包版本未高于当前资源，无法覆盖新版本功能";
            }
            File www = new File(activity.getFilesDir(), "www");
            if (www.exists() && !www.canWrite()) {
                return "本地资源目录不可写，无法应用热更新";
            }
            StatFs sf = new StatFs(activity.getFilesDir().getAbsolutePath());
            long avail = sf.getAvailableBytes();
            if (avail < MIN_FREE_BYTES) {
                return "本地存储空间不足（可用 " + (avail / (1024 * 1024)) + " MB），无法应用热更新";
            }
            return null;
        } catch (Exception e) {
            return "热更新环境检查失败：" + e.getMessage();
        }
    }

    private void showDialog(final JSONObject info) {
        try {
            String remote = info.optString("version", "1.0.12");
            String notes = info.optString("notes", "");
            final JSONObject hot = info.optJSONObject("hotUpdate");
            final JSONObject apk = info.optJSONObject("apk");
            final String hotUrl = hot != null ? hot.optString("url", "") : "";
            final String hotVer = hot != null ? hot.optString("version", remote) : remote;
            final String apkUrl = apk != null ? apk.optString("url", "") : "";
            String local = localVersion();
            boolean newer = compareVersion(remote, local) > 0;
            final String blocker = hotUpdateBlocker(info);
            String msg = (newer ? "发现新版本 " : "已是最新版本 ") + remote + "（当前 " + local + "）"
                    + (notes.isEmpty() ? "" : "\n\n" + notes);

            AlertDialog.Builder b = new AlertDialog.Builder(activity);
            b.setTitle("检查更新");
            if (blocker != null && (newer || info.optBoolean("requiresFullApk", false))) {
                // 热更新无法生效：更新页面明确提示必须下载完整包
                b.setMessage("⚠️ 热更新无法生效，必须下载完整安装包\n"
                        + "原因：" + blocker + "\n\n" + msg);
                if (!apkUrl.isEmpty()) {
                    b.setPositiveButton("下载完整安装包", new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int which) { downloadApk(apkUrl); }
                    });
                }
                b.setNegativeButton("取消", null);
                b.show();
                return;
            }
            b.setMessage(msg + "\n\n热更新：免重新安装，直接替换界面资源；完整安装包：覆盖安装 APK。");
            if (blocker == null && !hotUrl.isEmpty()) {
                final String required = hot != null ? hot.optString("requiredFiles", "") : "";
                b.setPositiveButton(newer ? "立即热更新（免重装）" : "同步最新资源",
                        new DialogInterface.OnClickListener() {
                            @Override public void onClick(DialogInterface d, int which) {
                                applyHotUpdate(hotUrl, hotVer, required);
                            }
                        });
            }
            if (!apkUrl.isEmpty()) {
                b.setNeutralButton("下载完整安装包", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int which) { downloadApk(apkUrl); }
                });
            }
            b.setNegativeButton("取消", null);
            b.show();
        } catch (Exception e) {
            Toast.makeText(activity, "解析更新信息失败", Toast.LENGTH_SHORT).show();
        }
    }

    /** 热更新失败或校验不通过时，在更新页面提示必须下载完整包。 */
    private void showFullApkRequired(final String reason, final String apkUrl) {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                AlertDialog.Builder b = new AlertDialog.Builder(activity);
                b.setTitle("热更新无法生效");
                b.setMessage("⚠️ 本次热更新无法生效，必须下载完整安装包覆盖安装。\n\n原因：" + reason);
                if (!apkUrl.isEmpty()) {
                    b.setPositiveButton("下载完整安装包", new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int which) { downloadApk(apkUrl); }
                    });
                }
                b.setNegativeButton("稍后再说", null);
                b.show();
            }
        });
    }

    private String[] requiredFiles(String csv) {
        if (csv == null || csv.trim().isEmpty()) return REQUIRED_FILES;
        String[] parts = csv.split(",");
        String[] out = new String[parts.length];
        for (int i = 0; i < parts.length; i++) out[i] = parts[i].trim();
        return out;
    }

    private void verifyRequired(File dir, String[] files) throws IOException {
        for (String name : files) {
            if (name.isEmpty() || name.contains("..") || name.contains("/")) continue;
            File f = new File(dir, name);
            if (!f.isFile() || f.length() < 16) {
                throw new IOException("热更包缺少必需文件 " + name);
            }
        }
    }

    private void applyHotUpdate(final String url, final String version, final String requiredCsv) {
        Toast.makeText(activity, "正在下载并校验热更新包...", Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override public void run() {
                File current = new File(activity.getFilesDir(), "www");
                File backup = new File(activity.getFilesDir(), "www_old");
                File staging = new File(activity.getFilesDir(), "www_staging");
                String apkUrl = "";
                try {
                    JSONObject info = fetchJson(UPDATE_URL + "&versionCode=" + localVersionCode());
                    JSONObject apk = info.optJSONObject("apk");
                    if (apk != null) apkUrl = apk.optString("url", "");
                    if (hotUpdateBlocker(info) != null) {
                        throw new IOException(hotUpdateBlocker(info));
                    }
                    File pkg = new File(activity.getFilesDir(), "hotupdate_pending.zip");
                    downloadToFile(url, pkg, 30 * 1024 * 1024);
                    // 校验 zip 结构，避免损坏包覆盖现有资源
                    ZipFile checkZip = new ZipFile(pkg);
                    try {
                        if (checkZip.size() < 3) throw new IOException("热更包内容不完整");
                        ZipEntry idx = checkZip.getEntry("index.html");
                        if (idx == null) throw new IOException("热更包缺少 index.html");
                    } finally {
                        checkZip.close();
                    }
                    deleteDir(staging);
                    staging.mkdirs();
                    unzip(pkg, staging);
                    verifyRequired(staging, requiredFiles(requiredCsv));

                    deleteDir(backup);
                    if (current.exists() && !current.renameTo(backup)) throw new IOException("无法备份当前资源");
                    if (!staging.renameTo(current)) {
                        if (backup.exists()) backup.renameTo(current);
                        throw new IOException("无法应用新资源");
                    }
                    try {
                        verifyRequired(current, requiredFiles(requiredCsv));
                    } catch (IOException e) {
                        deleteDir(current);
                        if (backup.exists()) backup.renameTo(current);
                        throw e;
                    }
                    deleteDir(backup);
                    writeVersion(version);
                    activity.runOnUiThread(new Runnable() {
                        @Override public void run() {
                            Toast.makeText(activity, "热更新完成，已生效", Toast.LENGTH_LONG).show();
                            webView.reload();
                        }
                    });
                } catch (final Exception e) {
                    String reason = e.getMessage() == null ? "未知错误" : e.getMessage();
                    showFullApkRequired(reason, apkUrl);
                }
            }
        }, "jn-hot-update").start();
    }

    private void downloadApk(String url) {
        try {
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle("Jn Schedule 安卓安装包");
            req.setDescription("下载完成后点击安装");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "JnSchedule.apk");
            ((DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(req);
            Toast.makeText(activity, "已开始下载安装包，请在通知栏查看", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(activity, "下载失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private static JSONObject fetchJson(String url) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(12000);
        conn.setReadTimeout(15000);
        try {
            if (conn.getResponseCode() != 200) throw new IOException("HTTP " + conn.getResponseCode());
            return new JSONObject(new String(readBytes(conn.getInputStream()), StandardCharsets.UTF_8));
        } finally { conn.disconnect(); }
    }

    private static void downloadToFile(String url, File out, int maxBytes) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        try {
            if (conn.getResponseCode() != 200) throw new IOException("HTTP " + conn.getResponseCode());
            InputStream is = conn.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = is.read(buf)) != -1) {
                total += n;
                if (total > maxBytes) throw new IOException("热更包过大");
                bo.write(buf, 0, n);
            }
            is.close();
            FileOutputStream fos = new FileOutputStream(out);
            fos.write(bo.toByteArray());
            fos.close();
        } finally { conn.disconnect(); }
    }

    private static void unzip(File zip, File dest) throws IOException {
        ZipInputStream zis = new ZipInputStream(new java.io.FileInputStream(zip));
        try {
            ZipEntry e;
            byte[] buf = new byte[8192];
            while ((e = zis.getNextEntry()) != null) {
                String name = e.getName();
                if (name.contains("..") || name.startsWith("/") || name.startsWith("downloads/")) continue;
                File f = new File(dest, name);
                if (e.isDirectory()) { f.mkdirs(); continue; }
                File parent = f.getParentFile();
                if (parent != null) parent.mkdirs();
                FileOutputStream fos = new FileOutputStream(f);
                int n;
                while ((n = zis.read(buf)) != -1) fos.write(buf, 0, n);
                fos.close();
                zis.closeEntry();
            }
        } finally { zis.close(); }
    }

    private static void deleteDir(File dir) {
        if (dir == null || !dir.exists()) return;
        File[] children = dir.listFiles();
        if (children != null) for (File c : children) {
            if (c.isDirectory()) deleteDir(c);
            else c.delete();
        }
        dir.delete();
    }

    private void writeVersion(String v) throws IOException {
        FileOutputStream fos = new FileOutputStream(new File(activity.getFilesDir(), "www_version.txt"));
        fos.write(v.getBytes(StandardCharsets.UTF_8));
        fos.close();
    }

    private static byte[] readBytes(InputStream is) throws IOException {
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) != -1) bo.write(buf, 0, n);
            return bo.toByteArray();
        } finally { try { is.close(); } catch (IOException ignored) {} }
    }

    private static int compareVersion(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? parseInt(x[i]) : 0;
            int q = i < y.length ? parseInt(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }

    private static int parseInt(String s) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return 0; }
    }
}
