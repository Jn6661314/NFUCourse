package com.jn.schedule;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

/**
 * 桌面「今日课程 · 大尺寸（含明日）」挂件：上半今日课程、下半明日课程，
 * 不显示版本号，按实际尺寸自适应行数，点击打开 Jn Schedule。
 */
public class WideCourseWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) {
            WidgetData.refreshAll(context);
            return;
        }
        long now = System.currentTimeMillis();
        for (int id : appWidgetIds) {
            try {
                int[] size = WidgetData.sizeOf(mgr, id, WidgetData.STYLE_WIDE);
                mgr.updateAppWidget(id,
                        WidgetData.buildViews(context, WidgetData.STYLE_WIDE, size[0], size[1], now));
            } catch (Exception e) {
                android.util.Log.w("WideCourseWidget", "updateAppWidget(" + id + "): " + e.getMessage());
            }
        }
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        WidgetData.refreshAll(context);
    }

    @Override
    public void onRestored(Context context, int[] oldIds, int[] newIds) {
        super.onRestored(context, oldIds, newIds);
        WidgetData.refreshAll(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? "" : intent.getAction();
        if (AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(action)
                || AppWidgetManager.ACTION_APPWIDGET_ENABLED.equals(action)
                || AppWidgetManager.ACTION_APPWIDGET_RESTORED.equals(action)) {
            int[] ids = intent.getIntArrayExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS);
            if (ids == null || ids.length == 0) WidgetData.refreshAll(context);
            else onUpdate(context, AppWidgetManager.getInstance(context), ids);
            return;
        }
        if (TodayCourseWidget.ACTION_REFRESH.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            WidgetData.refreshAll(context);
            return;
        }
        super.onReceive(context, intent);
    }
}
