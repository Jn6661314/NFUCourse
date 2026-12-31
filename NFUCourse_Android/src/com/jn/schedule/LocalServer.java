package com.jn.schedule;

import android.content.res.AssetManager;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 仅监听 127.0.0.1 的本地静态 + API 服务，替代云端 server.js。 */
public class LocalServer {
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put(".html", "text/html; charset=utf-8");
        MIME.put(".js", "application/javascript; charset=utf-8");
        MIME.put(".css", "text/css; charset=utf-8");
        MIME.put(".json", "application/json; charset=utf-8");
        MIME.put(".png", "image/png");
        MIME.put(".jpg", "image/jpeg");
        MIME.put(".jpeg", "image/jpeg");
        MIME.put(".gif", "image/gif");
        MIME.put(".svg", "image/svg+xml");
        MIME.put(".webp", "image/webp");
        MIME.put(".ico", "image/x-icon");
        MIME.put(".woff", "font/woff");
        MIME.put(".woff2", "font/woff2");
        MIME.put(".ttf", "font/ttf");
        MIME.put(".apk", "application/vnd.android.package-archive");
    }

    private final AssetManager assets;
    private final File overrideDir;
    private final ApiService api;
    private ServerSocket serverSocket;
    private ExecutorService pool;
    private volatile boolean running = true;

    public LocalServer(AssetManager assets, File overrideDir) {
        this.assets = assets;
        this.overrideDir = overrideDir;
        this.api = new ApiService();
    }

    public int start() throws IOException {
        // 固定端口优先：WebView 的 localStorage 按 origin（含端口）隔离，
        // 端口稳定后本地缓存可跨启动复用，避免每次进入都要重新登录。
        InetAddress loopback = InetAddress.getByName("127.0.0.1");
        IOException lastErr = null;
        for (int p = 18080; p <= 18099; p++) {
            try {
                serverSocket = new ServerSocket(p, 64, loopback);
                break;
            } catch (IOException e) {
                lastErr = e;
            }
        }
        if (serverSocket == null) {
            try {
                serverSocket = new ServerSocket(0, 64, loopback);
            } catch (IOException e) {
                throw lastErr != null ? lastErr : e;
            }
        }
        pool = Executors.newFixedThreadPool(8);
        final int port = serverSocket.getLocalPort();
        Thread accept = new Thread(new Runnable() {
            @Override public void run() {
                while (running) {
                    try {
                        final Socket client = serverSocket.accept();
                        pool.execute(new Runnable() {
                            @Override public void run() { handle(client); }
                        });
                    } catch (IOException e) {
                        if (running) android.util.Log.w("LocalServer", "accept: " + e.getMessage());
                    }
                }
            }
        }, "local-http-accept");
        accept.setDaemon(true);
        accept.start();
        return port;
    }

    public void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) {}
        if (pool != null) pool.shutdownNow();
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1) {
            if (b == '\n') break;
            if (b != '\r') buf.write(b);
        }
        if (buf.size() == 0 && b == -1) return null;
        return new String(buf.toByteArray(), StandardCharsets.ISO_8859_1);
    }

    private void handle(Socket socket) {
        try {
            socket.setSoTimeout(30000);
            InputStream in = socket.getInputStream();
            String line = readLine(in);
            if (line == null) return;
            String[] parts = line.split(" ");
            if (parts.length < 2) return;
            String method = parts[0].toUpperCase(Locale.US);
            String rawTarget = parts[1];

            Map<String, String> reqHeaders = new HashMap<>();
            String h;
            while ((h = readLine(in)) != null && !h.isEmpty()) {
                int c = h.indexOf(':');
                if (c > 0) reqHeaders.put(h.substring(0, c).trim().toLowerCase(Locale.US), h.substring(c + 1).trim());
            }

            int q = rawTarget.indexOf('?');
            String path = q >= 0 ? rawTarget.substring(0, q) : rawTarget;
            String query = q >= 0 ? rawTarget.substring(q + 1) : "";
            path = URLDecoder.decode(path, "UTF-8");

            int contentLength = 0;
            try { contentLength = Integer.parseInt(reqHeaders.get("content-length")); } catch (Exception ignored) {}
            byte[] body = new byte[0];
            if (contentLength > 0 && contentLength <= 4 * 1024 * 1024) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream(contentLength);
                byte[] chunk = new byte[Math.min(contentLength, 8192)];
                int remain = contentLength;
                while (remain > 0) {
                    int n = in.read(chunk, 0, Math.min(remain, chunk.length));
                    if (n < 0) break;
                    bo.write(chunk, 0, n);
                    remain -= n;
                }
                body = bo.toByteArray();
            }

            if (method.equals("OPTIONS")) {
                write(socket, 200, "application/json; charset=utf-8", "{}".getBytes(StandardCharsets.UTF_8));
                return;
            }

            if (path.startsWith("/api/")) {
                String apiPath = path.substring(4);
                ApiService.Result result = api.handle(apiPath, method, query, new String(body, StandardCharsets.UTF_8));
                write(socket, 200, result.contentType, result.data);
                return;
            }

            String rel = path.equals("/") ? "www/index.html" : "www/" + path.replaceFirst("^/+", "");
            byte[] data = readAsset(rel);
            if (data == null) data = readAsset("www/index.html");
            String ext = "";
            int dot = rel.lastIndexOf('.');
            if (dot >= 0) ext = rel.substring(dot).toLowerCase(Locale.US);
            String type = MIME.get(ext);
            if (type == null) type = "application/octet-stream";
            write(socket, 200, type, data != null ? data : new byte[0]);
        } catch (Exception e) {
            android.util.Log.w("LocalServer", "handle: " + e.getMessage());
        } finally {
            try { socket.close(); } catch (IOException ignored) {}
        }
    }

    private byte[] readAsset(String rel) {
        if (rel.contains("..")) return null;
        if (overrideDir != null && rel.startsWith("www/")) {
            File local = new File(overrideDir, rel.substring(4));
            if (local.isFile()) {
                try {
                    InputStream is = new FileInputStream(local);
                    try { return readAll(is); } finally { is.close(); }
                } catch (IOException ignored) {}
            }
        }
        try {
            InputStream is = assets.open(rel);
            try {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) != -1) bo.write(buf, 0, n);
                return bo.toByteArray();
            } finally {
                is.close();
            }
        } catch (IOException e) {
            return null;
        }
    }

    private static byte[] readAll(InputStream is) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) != -1) bo.write(buf, 0, n);
        return bo.toByteArray();
    }

    private static void write(Socket socket, int status, String contentType, byte[] body) throws IOException {
        OutputStream out = socket.getOutputStream();
        String reason = status == 200 ? "OK" : "Error";
        String head = "HTTP/1.1 " + status + " " + reason + "\r\n"
                + "Content-Type: " + contentType + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Cache-Control: no-store\r\n"
                + "Access-Control-Allow-Origin: *\r\n"
                + "Access-Control-Allow-Headers: *\r\n"
                + "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n"
                + "Connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.ISO_8859_1));
        out.write(body);
        out.flush();
    }
}
