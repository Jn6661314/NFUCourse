package com.jn.schedule;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

/** 纯本地上课提醒：依据已加载课表计算未来两周课程时间并注册系统闹钟通知。 */
public class ReminderManager {
    static final String PREFS = "jn_prefs";
    private static final String KEY_ENABLED = "reminder_enabled";
    static final String KEY_SCHEDULE = "reminder_schedule";
    static final String KEY_START = "reminder_start";
    private static final String KEY_IDS = "reminder_alarm_ids";
    public static final String CHANNEL = "jn_class_reminder";
    private static final int LEAD_MINUTES = 10;

    // 与课表页 time.morning / afternoon / evening 一致
    private static final String[] START_TIME = {
            "", "08:00", "08:50", "09:45", "10:35", "11:20",
            "12:50", "13:40", "14:30", "15:15", "16:10", "16:55",
            "18:45", "19:30", "20:15", "21:05"
    };
    private static final String[] END_TIME = {
            "", "08:40", "09:30", "10:25", "11:15", "12:00",
            "13:30", "14:20", "15:10", "15:55", "16:50", "17:35",
            "19:25", "20:10", "20:55", "21:45"
    };

    public static boolean isEnabled(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ENABLED, false);
    }

    public static void setEnabled(Context c, boolean on) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ENABLED, on).apply();
        if (on) {
            createChannel(c);
            rescheduleFromStored(c);
        } else {
            cancelAll(c);
        }
    }

    public static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "上课提醒", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("上课前 10 分钟提醒课程与教室");
                ch.enableVibration(true);
                nm.createNotificationChannel(ch);
            }
        }
    }

    /** 由网页 JS 桥调用：缓存课表并重新排程 */
    public static void sync(Context c, String scheduleJson, String startDate) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String clean = TodayCourseWidget.unwrapJson(scheduleJson);
        if (!clean.isEmpty()) {
            sp.edit().putString(KEY_SCHEDULE, clean).apply();
        }
        if (startDate != null && !startDate.isEmpty()) {
            sp.edit().putString(KEY_START, startDate).apply();
        }
        if (isEnabled(c)) {
            createChannel(c);
            rescheduleFromStored(c);
        }
        TodayCourseWidget.refreshAll(c);
    }

    public static void rescheduleFromStored(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!isEnabled(c)) return;
        String sched = TodayCourseWidget.unwrapJson(sp.getString(KEY_SCHEDULE, ""));
        String start = sp.getString(KEY_START, "");
        if (sched.isEmpty() || start == null || start.isEmpty()) return;
        try {
            buildAlarms(c, new JSONObject(sched), parseDate(start));
        } catch (Exception e) {
            android.util.Log.w("ReminderManager", "reschedule: " + e.getMessage());
        }
    }

    private static Calendar parseDate(String s) throws Exception {
        String[] p = s.split("-");
        Calendar cal = Calendar.getInstance();
        cal.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]), 0, 0, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal;
    }

    private static void buildAlarms(Context c, JSONObject schedule, Calendar startDate) throws Exception {
        cancelAll(c);
        JSONObject data = schedule.optJSONObject("data");
        JSONArray courses = data != null ? data.optJSONArray("courses") : null;
        if (courses == null || courses.length() == 0) return;

        Calendar now = Calendar.getInstance();
        long nowMs = now.getTimeInMillis();
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Set<String> ids = new HashSet<>();

        for (int i = 0; i < courses.length(); i++) {
            JSONObject course = courses.getJSONObject(i);
            int weekday = course.optInt("weekday", 0);
            if (weekday < 1 || weekday > 7) continue;
            JSONArray weeks = course.optJSONArray("list_weeks");
            JSONArray sessions = course.optJSONArray("list_sessions");
            if (weeks == null || sessions == null) continue;
            String title = course.optString("title", "课程");
            String place = course.optString("place", "");
            String teacher = course.optString("teacher", "");

            for (int wi = 0; wi < weeks.length(); wi++) {
                int week = weeks.optInt(wi, 0);
                if (week < 1 || week > 30) continue;
                Calendar day = (Calendar) startDate.clone();
                day.add(Calendar.DAY_OF_MONTH, (week - 1) * 7 + (weekday - 1));
                if (day.getTimeInMillis() < nowMs - 24L * 3600 * 1000) continue;
                if (day.getTimeInMillis() > nowMs + 21L * 24 * 3600 * 1000) continue;

                for (int si = 0; si < sessions.length(); si++) {
                    int sec = sessions.optInt(si, 0);
                    if (sec < 1 || sec > 15) continue;
                    String[] st = START_TIME[sec].split(":");
                    String[] et = END_TIME[sec].split(":");
                    Calendar when = (Calendar) day.clone();
                    when.set(Calendar.HOUR_OF_DAY, Integer.parseInt(st[0]));
                    when.set(Calendar.MINUTE, Integer.parseInt(st[1]));
                    when.add(Calendar.MINUTE, -LEAD_MINUTES);
                    if (when.getTimeInMillis() <= nowMs) continue;

                    int code = (int) ((when.getTimeInMillis() / 60000L) % 1000000) * 31 + i * 7 + sec;
                    Intent intent = new Intent(c, ReminderReceiver.class);
                    intent.putExtra("title", title);
                    intent.putExtra("place", place);
                    intent.putExtra("teacher", teacher);
                    intent.putExtra("time", START_TIME[sec] + "-" + END_TIME[sec]);
                    intent.putExtra("id", code);
                    PendingIntent pi = PendingIntent.getBroadcast(c, code, intent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
                    if (am != null) {
                        if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pi);
                        else am.set(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pi);
                    }
                    ids.add(String.valueOf(code));
                }
            }
        }
        sp.edit().putStringSet(KEY_IDS, ids).apply();
    }

    private static void cancelAll(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Set<String> ids = sp.getStringSet(KEY_IDS, new HashSet<String>());
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        for (String s : ids) {
            try {
                int code = Integer.parseInt(s);
                PendingIntent pi = PendingIntent.getBroadcast(c, code, new Intent(c, ReminderReceiver.class),
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (pi != null && am != null) am.cancel(pi);
            } catch (Exception ignored) {}
        }
        sp.edit().putStringSet(KEY_IDS, new HashSet<String>()).apply();
    }
}
