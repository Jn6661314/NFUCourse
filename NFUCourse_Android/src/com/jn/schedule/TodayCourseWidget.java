package com.jn.schedule;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.List;

/**
 * 桌面「今日课程 · 标准」挂件：标题不含版本号，按实际桌面尺寸自适应排版，
 * 仅显示当天课程；明日课程由 WideCourseWidget（大尺寸）展示。点击打开 Jn Schedule。
 * 另有 MiniCourseWidget（超迷你）与 WideCourseWidget（大尺寸含明日）共用 WidgetData。
 */
public class TodayCourseWidget extends AppWidgetProvider {
    public static final String ACTION_REFRESH = "com.jn.schedule.ACTION_REFRESH_TODAY_WIDGET";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) {
            refreshAll(context);
            return;
        }
        long now = System.currentTimeMillis();
        for (int id : appWidgetIds) {
            try {
                int[] size = WidgetData.sizeOf(appWidgetManager, id, WidgetData.STYLE_STANDARD);
                appWidgetManager.updateAppWidget(id,
                        WidgetData.buildViews(context, WidgetData.STYLE_STANDARD, size[0], size[1], now));
            } catch (Exception e) {
                android.util.Log.w("TodayCourseWidget", "updateAppWidget(" + id + "): " + e.getMessage());
            }
        }
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        refreshAll(context);
    }

    @Override
    public void onRestored(Context context, int[] oldWidgetIds, int[] newWidgetIds) {
        super.onRestored(context, oldWidgetIds, newWidgetIds);
        refreshAll(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? "" : intent.getAction();
        if (AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(action)
                || AppWidgetManager.ACTION_APPWIDGET_ENABLED.equals(action)
                || AppWidgetManager.ACTION_APPWIDGET_RESTORED.equals(action)) {
            int[] ids = intent == null ? null : intent.getIntArrayExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS);
            if (ids == null || ids.length == 0) {
                refreshAll(context);
            } else {
                onUpdate(context, AppWidgetManager.getInstance(context), ids);
            }
            return;
        }
        if (ACTION_REFRESH.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            refreshAll(context);
            return;
        }
        super.onReceive(context, intent);
    }

    /** 由 JS 桥或更新流程主动触发全部样式挂件重绘。 */
    public static void refreshAll(Context context) {
        WidgetData.refreshAll(context);
    }

    /** 返回当前已添加到桌面的标准挂件数量，供设置页诊断显示。 */
    public static int widgetCount(Context context) {
        return WidgetData.widgetCount(context, TodayCourseWidget.class);
    }

    static String unwrapJson(String raw) {
        return WidgetData.unwrapJson(raw);
    }

    static String[] loadScheduleAndStart(Context c) {
        return WidgetData.loadScheduleAndStart(c);
    }

    static List<Entry> parseEntries(String scheduleJson, String startDate, long nowMs) {
        return parseEntries(scheduleJson, startDate, nowMs, 0);
    }

    static List<Entry> parseEntries(String scheduleJson, String startDate, long nowMs, int dayOffset) {
        List<Entry> out = new java.util.ArrayList<Entry>();
        for (WidgetData.Entry e : WidgetData.parseEntries(scheduleJson, startDate, nowMs, dayOffset)) {
            out.add(new Entry(e.title, e.place, e.time, e.firstSession, e.lastSession));
        }
        return out;
    }

    /** 兼容既有单元测试入口：按标准默认尺寸渲染。 */
    static RemoteViews buildViews(Context c, long nowMs) {
        return WidgetData.buildViews(c, WidgetData.STYLE_STANDARD, 210, 160, nowMs);
    }

    static RemoteViews buildViews(Context c, long nowMs, int widthDp, int heightDp) {
        return WidgetData.buildViews(c, WidgetData.STYLE_STANDARD, widthDp, heightDp, nowMs);
    }

    public static class Entry {
        public final String title;
        public final String place;
        public final String time;
        public final int firstSession;
        public final int lastSession;

        Entry(String title, String place, String time, int firstSession, int lastSession) {
            this.title = title;
            this.place = place;
            this.time = time;
            this.firstSession = firstSession;
            this.lastSession = lastSession;
        }
    }
}
