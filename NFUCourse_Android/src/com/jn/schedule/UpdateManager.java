package com.jn.schedule;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.DialogInterface;
import android.net.Uri;
import android.os.Environment;
import android.webkit.WebView;
import android.widget.Toast;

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
import java.util.zip.ZipInputStream;

/** 连接云服务手动检查更新；热更新仅替换本地 WebView 资源，无需重装 APK。 */
public class UpdateManager {
    private static final String UPDATE_URL = "https://nfucourse-web.app.workbuddy.host/api/app_update?sharecode=FSQSAVLVSJ";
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
        return "1.0.5";
    }

    public void check() {
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    final JSONObject info = fetchJson(UPDATE_URL);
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

    private void showDialog(final JSONObject info) {
        try {
            String remote = info.optString("version", "1.0.5");
            String notes = info.optString("notes", "");
            final JSONObject hot = info.optJSONObject("hotUpdate");
            final JSONObject apk = info.optJSONObject("apk");
            final String hotUrl = hot != null ? hot.optString("url", "") : "";
            final String hotVer = hot != null ? hot.optString("version", remote) : remote;
            final String apkUrl = apk != null ? apk.optString("url", "") : "";
            String local = localVersion();
            boolean newer = compareVersion(remote, local) > 0;
            String msg = (newer ? "发现新版本 " : "已是最新版本 ") + remote + "（当前 " + local + "）"
                    + (notes.isEmpty() ? "" : "\n\n" + notes)
                    + "\n\n热更新：免重新安装，直接替换界面资源；完整安装包：覆盖安装 APK。";

            AlertDialog.Builder b = new AlertDialog.Builder(activity);
            b.setTitle("检查更新");
            b.setMessage(msg);
            if (!hotUrl.isEmpty()) {
                b.setPositiveButton(newer ? "立即热更新（免重装）" : "同步最新资源",
                        new DialogInterface.OnClickListener() {
                            @Override public void onClick(DialogInterface d, int which) { applyHotUpdate(hotUrl, hotVer); }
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

    private void applyHotUpdate(final String url, final String version) {
        Toast.makeText(activity, "正在下载热更新包...", Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    File pkg = new File(activity.getFilesDir(), "hotupdate.zip");
                    downloadToFile(url, pkg, 30 * 1024 * 1024);
                    File staging = new File(activity.getFilesDir(), "www_staging");
                    deleteDir(staging);
                    staging.mkdirs();
                    unzip(pkg, staging);
                    File index = new File(staging, "index.html");
                    if (!index.exists()) throw new IOException("热更包缺少 index.html");
                    File current = new File(activity.getFilesDir(), "www");
                    File backup = new File(activity.getFilesDir(), "www_old");
                    deleteDir(backup);
                    if (current.exists() && !current.renameTo(backup)) throw new IOException("无法备份当前资源");
                    if (!staging.renameTo(current)) {
                        if (backup.exists()) backup.renameTo(current);
                        throw new IOException("无法应用新资源");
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
                    activity.runOnUiThread(new Runnable() {
                        @Override public void run() {
                            Toast.makeText(activity, "热更新失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
                        }
                    });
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
