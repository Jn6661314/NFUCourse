package com.jn.schedule;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.content.SharedPreferences;
import android.webkit.CookieManager;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.util.List;

/** 纯本地运行入口：WebView 只连接应用内 127.0.0.1 服务。 */
public class MainActivity extends Activity {
    private WebView webView;
    private LocalServer server;
    private UpdateManager updateManager;
    private String origin;
    private long lastBack = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try { TodayCourseWidget.refreshAll(this); } catch (Exception ignored) {}
        try { CookieManager.getInstance().setAcceptCookie(true); } catch (Exception ignored) {}
        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " JnScheduleLocal/1.0");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (origin != null && url.startsWith(origin)) return false;
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                    catch (Exception ignored) {}
                    return true;
                }
                return true;
            }
        });
        // WebView 默认吞掉 window.alert，导致设置页诊断等按钮点击无任何反馈；
        // 这里接管为原生弹窗，保证所有 JS 提示都能看见。
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                try {
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle("Jn Schedule")
                            .setMessage(message)
                            .setPositiveButton(android.R.string.ok, new android.content.DialogInterface.OnClickListener() {
                                @Override public void onClick(android.content.DialogInterface d, int w) { result.confirm(); }
                            })
                            .setOnCancelListener(new android.content.DialogInterface.OnCancelListener() {
                                @Override public void onCancel(android.content.DialogInterface d) { result.cancel(); }
                            })
                            .show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
                    result.confirm();
                }
                return true;
            }
        });

        updateManager = new UpdateManager(this, webView);
        final File filesDir = getFilesDir();
        webView.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public void checkUpdate() {
                runOnUiThread(new Runnable() {
                    @Override public void run() { updateManager.check(); }
                });
            }
            @android.webkit.JavascriptInterface
            public String getVersion() {
                return updateManager.localVersion();
            }
            /** 原生持久化登录态与课表缓存，彻底绕开 WebView origin/端口隔离 */
            @android.webkit.JavascriptInterface
            public String loadState() {
                SharedPreferences sp = getSharedPreferences("jn_web_state", MODE_PRIVATE);
                return sp.getString("state", "{}");
            }
            @android.webkit.JavascriptInterface
            public void saveState(String json) {
                if (json == null || json.length() > 2 * 1024 * 1024) return;
                // 同步落盘：用户点完「收到啦」后立刻退出 APP 也不能丢失公告已读标记
                getSharedPreferences("jn_web_state", MODE_PRIVATE).edit().putString("state", json).commit();
            }
            @android.webkit.JavascriptInterface
            public boolean isReminderEnabled() {
                return ReminderManager.isEnabled(MainActivity.this);
            }
            @android.webkit.JavascriptInterface
            public void setReminderEnabled(final boolean enabled) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (enabled && Build.VERSION.SDK_INT >= 33 &&
                                checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                                        != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 901);
                        } else {
                            ReminderManager.setEnabled(MainActivity.this, enabled);
                            notifyReminderChanged();
                        }
                    }
                });
            }
            @android.webkit.JavascriptInterface
            public void syncReminders(String scheduleJson, String startDate) {
                ReminderManager.sync(MainActivity.this, scheduleJson, startDate);
                TodayCourseWidget.refreshAll(MainActivity.this);
            }
            /** 课表或开学日期变更后立即刷新桌面「今日课程」挂件 */
            @android.webkit.JavascriptInterface
            public void refreshWidget() {
                TodayCourseWidget.refreshAll(MainActivity.this);
            }
            /** 选择桌面挂件尺寸（超迷你 / 标准 / 大尺寸含明日）并请求固定到桌面 */
            @android.webkit.JavascriptInterface
            public void requestAddWidget() {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        final String[] labels = {
                                "超迷你（1x1/2x1，下一节课时间·地点）",
                                "标准（自适应尺寸，今日 + 明日课程）",
                                "大尺寸（今日 + 明日双区）"
                        };
                        final Class<?>[] classes = {
                                MiniCourseWidget.class, TodayCourseWidget.class, WideCourseWidget.class
                        };
                        new AlertDialog.Builder(MainActivity.this)
                                .setTitle("选择桌面挂件尺寸")
                                .setItems(labels, new DialogInterface.OnClickListener() {
                                    @Override public void onClick(DialogInterface d, int which) {
                                        pinWidget(classes[which], labels[which]);
                                    }
                                })
                                .setNegativeButton(android.R.string.cancel, null)
                                .show();
                    }
                });
            }
            private void pinWidget(Class<?> cls, String label) {
                boolean requested = false;
                if (Build.VERSION.SDK_INT >= 26) {
                    try {
                        AppWidgetManager mgr = AppWidgetManager.getInstance(MainActivity.this);
                        if (mgr.isRequestPinAppWidgetSupported()) {
                            PendingIntent cb = PendingIntent.getBroadcast(MainActivity.this, 0,
                                    new Intent(MainActivity.this, TodayCourseWidget.class)
                                            .setAction(TodayCourseWidget.ACTION_REFRESH),
                                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                            requested = mgr.requestPinAppWidget(
                                    new ComponentName(MainActivity.this, cls), null, cb);
                        }
                    } catch (Exception ignored) {}
                }
                Toast.makeText(MainActivity.this, requested
                                ? "已发起添加「" + label + "」挂件，请在桌面确认；也可长按桌面 → 小组件 → Jn Schedule 选择尺寸"
                                : "长按桌面空白处 → 小组件 → Jn Schedule，可选「超迷你 / 标准 / 大尺寸」",
                        Toast.LENGTH_LONG).show();
            }
            /** 挂件状态诊断：版本、桌面挂件数、原生课表同步情况，供设置页自证 */
            @android.webkit.JavascriptInterface
            public String widgetDiagnostics() {
                try {
                    SharedPreferences sp = getSharedPreferences("jn_web_state", MODE_PRIVATE);
                    JSONObject state = new JSONObject(sp.getString("state", "{}"));
                    Object sched = state.opt("schedule");
                    String s = sched instanceof String ? (String) sched : (sched == null ? "" : sched.toString());
                    String start = state.optString("semesterStartDate", "");
                    if (start.isEmpty()) {
                        JSONObject cfg = state.optJSONObject("remoteConfig");
                        if (cfg != null) start = cfg.optString("SEMESTER_START_DATE", "");
                    }
                    JSONObject d = new JSONObject();
                    d.put("version", updateManager.localVersion());
                    d.put("versionCode", localVersionCode());
                    d.put("widgetCount", WidgetData.totalWidgetCount(MainActivity.this));
                    d.put("miniCount", WidgetData.widgetCount(MainActivity.this, MiniCourseWidget.class));
                    d.put("standardCount", TodayCourseWidget.widgetCount(MainActivity.this));
                    d.put("wideCount", WidgetData.widgetCount(MainActivity.this, WideCourseWidget.class));
                    d.put("hasSchedule", !s.isEmpty() && !"{}".equals(s));
                    d.put("scheduleLength", s.length());
                    d.put("startDate", start);
                    return d.toString();
                } catch (Exception e) {
                    return "{\"version\":\"unknown\",\"versionCode\":0,\"widgetCount\":-1,\"hasSchedule\":false,\"scheduleLength\":0,\"startDate\":\"\"}";
                }
            }
            /** 设置页「挂件状态诊断」：原生弹窗直接显示版本、挂件数、课表同步与今日课程明细 */
            @android.webkit.JavascriptInterface
            public void showWidgetDiagnostics() {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        try {
                            String[] data = TodayCourseWidget.loadScheduleAndStart(MainActivity.this);
                            String sched = data[0];
                            String start = data[1];
                            long now = System.currentTimeMillis();
                            List<TodayCourseWidget.Entry> entries = sched.isEmpty()
                                    ? java.util.Collections.<TodayCourseWidget.Entry>emptyList()
                                    : TodayCourseWidget.parseEntries(sched, start, now);
                            List<TodayCourseWidget.Entry> tomorrow = sched.isEmpty()
                                    ? java.util.Collections.<TodayCourseWidget.Entry>emptyList()
                                    : TodayCourseWidget.parseEntries(sched, start, now, 1);
                            StringBuilder msg = new StringBuilder();
                            msg.append("版本：v").append(updateManager.localVersion())
                                    .append("（versionCode ").append(localVersionCode()).append("）\n")
                                    .append("桌面挂件数：").append(WidgetData.totalWidgetCount(MainActivity.this))
                                    .append("（超迷你 ").append(WidgetData.widgetCount(MainActivity.this, MiniCourseWidget.class))
                                    .append(" / 标准 ").append(TodayCourseWidget.widgetCount(MainActivity.this))
                                    .append(" / 大尺寸 ").append(WidgetData.widgetCount(MainActivity.this, WideCourseWidget.class))
                                    .append("）\n")
                                    .append("原生课表：").append(sched.isEmpty() ? "未同步" : ("已同步 " + sched.length() + " 字符")).append("\n")
                                    .append("开学日期：").append(start.isEmpty() ? "未设置" : start).append("\n")
                                    .append("今日课程：").append(entries.size()).append(" 门，明日课程：")
                                    .append(tomorrow.size()).append(" 门\n");
                            for (TodayCourseWidget.Entry e : entries) {
                                msg.append("  · ").append(e.time).append("  ").append(e.place)
                                        .append("  ").append(e.title).append("\n");
                            }
                            msg.append("\n挂件为纯本地显示，添加与刷新不发起网络请求；仅「检查更新」会请求服务器。");
                            new AlertDialog.Builder(MainActivity.this)
                                    .setTitle("🔍 挂件状态诊断")
                                    .setMessage(msg.toString())
                                    .setPositiveButton(android.R.string.ok, null)
                                    .show();
                        } catch (Exception e) {
                            Toast.makeText(MainActivity.this, "诊断失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
                        }
                    }
                });
            }
            private int localVersionCode() {
                try {
                    return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
                } catch (Exception e) {
                    return 0;
                }
            }
        }, "JnNative");

        try {
            server = new LocalServer(getAssets(), filesDir);
            int port = server.start();
            origin = "http://127.0.0.1:" + port;
            webView.loadUrl(origin + "/");
        } catch (Exception e) {
            android.util.Log.e("MainActivity", "启动本地服务失败", e);
            webView.loadData("<h3 style='font-family:sans-serif;padding:24px'>本地服务启动失败：" + e.getMessage() + "</h3>", "text/html; charset=utf-8", "UTF-8");
        }
    }

    private void notifyReminderChanged() {
        if (webView != null) {
            webView.post(new Runnable() {
                @Override public void run() {
                    webView.evaluateJavascript("window.dispatchEvent(new Event('jn-reminder-changed'))", null);
                }
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 901) {
            boolean granted = grantResults.length > 0
                    && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (granted) {
                ReminderManager.setEnabled(this, true);
            } else {
                android.widget.Toast.makeText(this, "未授予通知权限，请在系统设置中开启上课提醒",
                        android.widget.Toast.LENGTH_LONG).show();
            }
            notifyReminderChanged();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBack < 2000) {
            super.onBackPressed();
        } else {
            lastBack = now;
            android.widget.Toast.makeText(this, "再按一次退出", android.widget.Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        try { CookieManager.getInstance().flush(); } catch (Exception ignored) {}
        if (server != null) server.stop();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
