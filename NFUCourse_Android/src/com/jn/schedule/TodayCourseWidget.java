package com.jn.schedule;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * 桌面「今日课程」挂件：仅展示当天课程的时间与地点，点击打开 Jn Schedule。
 * 课表与开学日期由 WebView 侧 JnNative.syncReminders / saveState 同步到原生共享存储，
 * 挂件不依赖网络、不解析教务接口，系统按 30 分钟与日期变更自动刷新。
 *
 * 兼容性要点：布局采用扁平预置行（所有行在 XML 中预置，不动态插入视图，
 * 也不在嵌套视图中使用 match_parent），避免部分桌面启动器加载失败而一直显示加载圈。
 */
public class TodayCourseWidget extends AppWidgetProvider {
    public static final String ACTION_REFRESH = "com.jn.schedule.ACTION_REFRESH_TODAY_WIDGET";
    private static final int[] ROW_IDS = {
            R.id.item_0, R.id.item_1, R.id.item_2, R.id.item_3, R.id.item_4
    };
    private static final int MAX_ROWS = ROW_IDS.length;

    // 与 ReminderManager 中课表节次时间保持一致
    static final String[] START_TIME = {
            "", "08:00", "08:50", "09:45", "10:35", "11:20",
            "12:50", "13:40", "14:30", "15:15", "16:10", "16:55",
            "18:45", "19:30", "20:15", "21:05"
    };
    static final String[] END_TIME = {
            "", "08:40", "09:30", "10:25", "11:15", "12:00",
            "13:30", "14:20", "15:10", "15:55", "16:50", "17:35",
            "19:25", "20:10", "20:55", "21:45"
    };
    private static final String[] WEEK_CN = {"", "周日", "周一", "周二", "周三", "周四", "周五", "周六"};

    /** 一条合并后的今日课程：时间与地点 + 课程名。 */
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

    private static class Raw {
        final String title;
        final String place;
        final int firstSession;
        final int lastSession;

        Raw(String title, String place, int firstSession, int lastSession) {
            this.title = title;
            this.place = place;
            this.firstSession = firstSession;
            this.lastSession = lastSession;
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) {
            refreshAll(context);
            return;
        }
        RemoteViews views = buildViews(context, System.currentTimeMillis());
        android.util.Log.i("TodayCourseWidget", "onUpdate ids=" + java.util.Arrays.toString(appWidgetIds));
        for (int id : appWidgetIds) {
            try {
                appWidgetManager.updateAppWidget(id, views);
            } catch (Exception e) {
                android.util.Log.w("TodayCourseWidget", "updateAppWidget(" + id + "): " + e.getMessage());
            }
        }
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

    /** 由 JS 桥或更新流程主动触发挂件重绘。 */
    public static void refreshAll(Context context) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(context, TodayCourseWidget.class));
            if (ids != null && ids.length > 0) {
                RemoteViews views = buildViews(context, System.currentTimeMillis());
                mgr.updateAppWidget(ids, views);
            }
        } catch (Exception ignored) {
        }
    }

    static RemoteViews buildViews(Context c, long nowMs) {
        RemoteViews views = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        try {
            PendingIntent pi = openAppIntent(c);
            views.setOnClickPendingIntent(R.id.widget_header, pi);

            Calendar now = Calendar.getInstance();
            now.setTimeInMillis(nowMs);
            String dateText = new SimpleDateFormat("M月d日", Locale.CHINA).format(now.getTime())
                    + " " + WEEK_CN[now.get(Calendar.DAY_OF_WEEK)];
            views.setTextViewText(R.id.widget_date, dateText);
            views.setTextViewText(R.id.widget_title, "今日课程 · v1.0.9");
            views.setViewVisibility(R.id.widget_empty, View.GONE);
            views.setViewVisibility(R.id.widget_more, View.GONE);
            for (int rowId : ROW_IDS) {
                views.setViewVisibility(rowId, View.GONE);
                views.setTextViewText(rowId, "");
            }

            String sched = "";
            String start = "";
            SharedPreferences prefs = c.getSharedPreferences(ReminderManager.PREFS, Context.MODE_PRIVATE);
            sched = prefs.getString(ReminderManager.KEY_SCHEDULE, "");
            start = prefs.getString(ReminderManager.KEY_START, "");
            if (sched == null || sched.isEmpty() || start == null || start.isEmpty()) {
                try {
                    JSONObject state = new JSONObject(c.getSharedPreferences("jn_web_state", Context.MODE_PRIVATE)
                            .getString("state", "{}"));
                    if (sched == null || sched.isEmpty()) {
                        Object s = state.opt("schedule");
                        if (s instanceof String) sched = (String) s;
                        else if (s instanceof JSONObject) sched = s.toString();
                    }
                    if (start == null || start.isEmpty()) {
                        start = state.optString("semesterStartDate", "");
                        if (start.isEmpty()) {
                            JSONObject cfg = state.optJSONObject("remoteConfig");
                            if (cfg != null) start = cfg.optString("SEMESTER_START_DATE", "");
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            List<Entry> entries = parseEntries(sched, start, nowMs);
            if (sched == null || sched.isEmpty()) {
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
                views.setTextViewText(R.id.widget_empty, "尚未同步课表，打开 Jn Schedule 登录即可查看今日课程");
                return views;
            }
            if (entries.isEmpty()) {
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
                views.setTextViewText(R.id.widget_empty, "今天没有课，好好休息～");
                return views;
            }

            int shown = Math.min(entries.size(), MAX_ROWS);
            for (int i = 0; i < shown; i++) {
                Entry e = entries.get(i);
                String line = e.title + "\n" + e.time + "  ·  " + e.place;
                views.setTextViewText(ROW_IDS[i], line);
                views.setViewVisibility(ROW_IDS[i], View.VISIBLE);
                views.setOnClickPendingIntent(ROW_IDS[i], pi);
            }
            if (entries.size() > MAX_ROWS) {
                views.setViewVisibility(R.id.widget_more, View.VISIBLE);
                views.setTextViewText(R.id.widget_more, "还有 " + (entries.size() - MAX_ROWS) + " 门课，点击查看完整课表");
            }
        } catch (Exception e) {
            android.util.Log.w("TodayCourseWidget", "buildViews: " + e.getMessage());
            try {
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
                views.setTextViewText(R.id.widget_empty, "打开 Jn Schedule 查看今日课程");
            } catch (Exception ignored) {
            }
        }
        return views;
    }

    private static PendingIntent openAppIntent(Context c) {
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, 0, open, flags);
    }

    /**
     * 根据课表 JSON、开学日期与当前时刻解析今日课程，自动合并同一门课的连续节次。
     * 教学周算法与前端 utils.getCurrentWeek 一致：floor((今日零点 - 开学零点)/86400000 / 7) + 1。
     */
    static List<Entry> parseEntries(String scheduleJson, String startDate, long nowMs) {
        List<Entry> result = new ArrayList<>();
        if (scheduleJson == null || scheduleJson.isEmpty() || startDate == null || startDate.isEmpty()) {
            return result;
        }
        try {
            Calendar today = Calendar.getInstance();
            today.setTimeInMillis(nowMs);
            today.set(Calendar.HOUR_OF_DAY, 0);
            today.set(Calendar.MINUTE, 0);
            today.set(Calendar.SECOND, 0);
            today.set(Calendar.MILLISECOND, 0);
            int dow = today.get(Calendar.DAY_OF_WEEK);
            int weekday = dow == 1 ? 7 : dow - 1;

            String[] p = startDate.split("-");
            if (p.length != 3) return result;
            Calendar start = Calendar.getInstance();
            start.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]), 0, 0, 0);
            start.set(Calendar.MILLISECOND, 0);
            long days = Math.round((today.getTimeInMillis() - start.getTimeInMillis()) / 86400000.0);
            int week = (int) Math.floor(days / 7.0) + 1;
            if (week < 1) return result;

            JSONObject root = new JSONObject(scheduleJson);
            JSONObject data = root.optJSONObject("data");
            JSONArray courses = data != null ? data.optJSONArray("courses") : root.optJSONArray("courses");
            if (courses == null) return result;

            List<Raw> raws = new ArrayList<>();
            for (int i = 0; i < courses.length(); i++) {
                JSONObject course = courses.getJSONObject(i);
                if (course.optInt("weekday", 0) != weekday) continue;
                JSONArray weeks = course.optJSONArray("list_weeks");
                JSONArray sessions = course.optJSONArray("list_sessions");
                if (weeks == null || sessions == null) continue;
                boolean active = false;
                for (int w = 0; w < weeks.length(); w++) {
                    if (weeks.optInt(w, -1) == week) { active = true; break; }
                }
                if (!active) continue;
                String title = course.optString("title", "课程");
                String place = course.optString("place", "");
                if (place.isEmpty()) place = "地点待定";
                for (int s = 0; s < sessions.length(); s++) {
                    int sec = sessions.optInt(s, 0);
                    if (sec >= 1 && sec <= 15) raws.add(new Raw(title, place, sec, sec));
                }
            }
            Collections.sort(raws, new Comparator<Raw>() {
                @Override public int compare(Raw a, Raw b) {
                    if (a.firstSession != b.firstSession) return a.firstSession - b.firstSession;
                    return a.title.compareTo(b.title);
                }
            });
            Raw merged = null;
            for (Raw r : raws) {
                if (merged != null && r.firstSession == merged.lastSession + 1
                        && r.title.equals(merged.title) && r.place.equals(merged.place)) {
                    merged = new Raw(merged.title, merged.place, merged.firstSession, r.lastSession);
                } else {
                    if (merged != null) result.add(toEntry(merged));
                    merged = r;
                }
            }
            if (merged != null) result.add(toEntry(merged));
            Collections.sort(result, new Comparator<Entry>() {
                @Override public int compare(Entry a, Entry b) {
                    return a.firstSession - b.firstSession;
                }
            });
        } catch (Exception e) {
            android.util.Log.w("TodayCourseWidget", "parseEntries: " + e.getMessage());
        }
        return result;
    }

    private static Entry toEntry(Raw r) {
        String time = START_TIME[r.firstSession] + "-" + END_TIME[r.lastSession];
        return new Entry(r.title, r.place, time, r.firstSession, r.lastSession);
    }
}
