package com.jn.schedule;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * 三种桌面挂件（超迷你 / 标准 / 大尺寸含明日）共用的课表解析、尺寸估算与文本排版。
 * 所有布局都只有一个 TextView，仅调用 setTextViewText 与 setOnClickPendingIntent，
 * 以保证 OriginOS 等定制桌面也能稳定 inflate，不出现白屏。
 */
final class WidgetData {
    static final int STYLE_MINI = 0;
    static final int STYLE_STANDARD = 1;
    static final int STYLE_WIDE = 2;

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

    private WidgetData() {}

    /** 一条合并后的课程：时间与地点 + 课程名。 */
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

        public String startTime() {
            return firstSession >= 1 && firstSession < START_TIME.length ? START_TIME[firstSession] : "";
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

    /** 兼容 wx.setStorageSync('schedule', JSON.stringify(r)) 与再次 JSON.stringify 造成的双重/三重编码。 */
    static String unwrapJson(String raw) {
        String s = raw;
        for (int i = 0; i < 4 && s != null; i++) {
            s = s.trim();
            if (!s.startsWith("\"")) break;
            try {
                Object v = new JSONTokener(s).nextValue();
                if (!(v instanceof String)) break;
                s = (String) v;
            } catch (Exception e) {
                break;
            }
        }
        return s == null ? "" : s.trim();
    }

    /** 读取原生持久化的课表与开学日期，供挂件与诊断弹窗共用。 */
    static String[] loadScheduleAndStart(Context c) {
        String sched = "";
        String start = "";
        SharedPreferences prefs = c.getSharedPreferences(ReminderManager.PREFS, Context.MODE_PRIVATE);
        sched = unwrapJson(prefs.getString(ReminderManager.KEY_SCHEDULE, ""));
        start = prefs.getString(ReminderManager.KEY_START, "");
        if (start == null) start = "";
        if (sched.isEmpty() || start.isEmpty()) {
            try {
                JSONObject state = new JSONObject(c.getSharedPreferences("jn_web_state", Context.MODE_PRIVATE)
                        .getString("state", "{}"));
                if (sched.isEmpty()) {
                    Object s = state.opt("schedule");
                    if (s instanceof String) sched = unwrapJson((String) s);
                    else if (s instanceof JSONObject) sched = s.toString();
                }
                if (start.isEmpty()) {
                    start = state.optString("semesterStartDate", "");
                    if (start.isEmpty()) {
                        JSONObject cfg = state.optJSONObject("remoteConfig");
                        if (cfg != null) start = cfg.optString("SEMESTER_START_DATE", "");
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return new String[]{sched, start};
    }

    /** 默认参数：当天课程（dayOffset = 0）。 */
    static List<Entry> parseEntries(String scheduleJson, String startDate, long nowMs) {
        return parseEntries(scheduleJson, startDate, nowMs, 0);
    }

    /**
     * 根据课表 JSON、开学日期与当前时刻解析指定日期的课程，自动合并同一门课的连续节次。
     * dayOffset = 0 表示今天，1 表示明天；教学周算法与前端 utils.getCurrentWeek 一致。
     */
    static List<Entry> parseEntries(String scheduleJson, String startDate, long nowMs, int dayOffset) {
        List<Entry> result = new ArrayList<>();
        scheduleJson = unwrapJson(scheduleJson);
        if (scheduleJson.isEmpty() || startDate == null || startDate.isEmpty()) {
            return result;
        }
        try {
            Calendar target = Calendar.getInstance();
            target.setTimeInMillis(nowMs);
            target.set(Calendar.HOUR_OF_DAY, 0);
            target.set(Calendar.MINUTE, 0);
            target.set(Calendar.SECOND, 0);
            target.set(Calendar.MILLISECOND, 0);
            if (dayOffset != 0) target.add(Calendar.DAY_OF_YEAR, dayOffset);
            int dow = target.get(Calendar.DAY_OF_WEEK);
            int weekday = dow == 1 ? 7 : dow - 1;

            String[] p = startDate.split("-");
            if (p.length != 3) return result;
            Calendar start = Calendar.getInstance();
            start.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]), 0, 0, 0);
            start.set(Calendar.MILLISECOND, 0);
            long days = Math.round((target.getTimeInMillis() - start.getTimeInMillis()) / 86400000.0);
            int week = (int) Math.floor(days / 7.0) + 1;
            if (week < 1) return result;

            JSONObject root = new JSONObject(scheduleJson);
            JSONObject data = root.optJSONObject("data");
            JSONArray courses = null;
            if (data != null) courses = data.optJSONArray("courses");
            if (courses == null) courses = root.optJSONArray("courses");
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
            android.util.Log.w("WidgetData", "parseEntries: " + e.getMessage());
        }
        return result;
    }

    private static Entry toEntry(Raw r) {
        String time = START_TIME[r.firstSession] + "-" + END_TIME[r.lastSession];
        return new Entry(r.title, r.place, time, r.firstSession, r.lastSession);
    }

    /** 从 AppWidgetOptions 估算实际宽高（dp）；桌面未提供时使用各样式默认尺寸。 */
    static int[] sizeOf(AppWidgetManager mgr, int id, int style) {
        int defW = style == STYLE_MINI ? 72 : (style == STYLE_WIDE ? 250 : 170);
        int defH = style == STYLE_MINI ? 60 : (style == STYLE_WIDE ? 190 : 130);
        try {
            Bundle o = mgr.getAppWidgetOptions(id);
            if (o == null) return new int[]{defW, defH};
            int minW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
            int maxW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0);
            int minH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
            int maxH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            int w = minW > 0 && maxW > 0 ? (minW + maxW) / 2 : (minW > 0 ? minW : maxW);
            int h = minH > 0 && maxH > 0 ? (minH + maxH) / 2 : (minH > 0 ? minH : maxH);
            return new int[]{w > 0 ? w : defW, h > 0 ? h : defH};
        } catch (Exception e) {
            return new int[]{defW, defH};
        }
    }

    /** 生成指定样式、指定尺寸的 RemoteViews；挂件内容不含版本号。 */
    static RemoteViews buildViews(Context c, int style, int widthDp, int heightDp, long nowMs) {
        int layout = style == STYLE_MINI ? R.layout.widget_mini
                : (style == STYLE_WIDE ? R.layout.widget_wide : R.layout.widget_today);
        int textId = style == STYLE_MINI ? R.id.widget_mini_text : R.id.widget_text;
        RemoteViews views = new RemoteViews(c.getPackageName(), layout);
        try {
            views.setOnClickPendingIntent(textId, openAppIntent(c));
            views.setTextViewText(textId, render(c, style, widthDp, heightDp, nowMs));
        } catch (Exception e) {
            android.util.Log.w("WidgetData", "buildViews: " + e.getMessage());
            try {
                views.setTextViewText(textId, "📅 今日课程\n打开 Jn Schedule 查看");
            } catch (Exception ignored) {
            }
        }
        return views;
    }

    /** 按样式与实际尺寸排版文本；不显示版本号，宽屏/大尺寸下方自动补明日课程。 */
    static String render(Context c, int style, int widthDp, int heightDp, long nowMs) {
        String[] data = loadScheduleAndStart(c);
        String sched = data[0];
        String start = data[1];
        Calendar now = Calendar.getInstance();
        now.setTimeInMillis(nowMs);

        if (style == STYLE_MINI) {
            return renderMini(sched, start, nowMs, widthDp, heightDp);
        }

        List<Entry> today = sched.isEmpty()
                ? Collections.<Entry>emptyList() : parseEntries(sched, start, nowMs, 0);
        List<Entry> tomorrow = sched.isEmpty()
                ? Collections.<Entry>emptyList() : parseEntries(sched, start, nowMs, 1);

        String dateText = new SimpleDateFormat("M月d日", Locale.CHINA).format(now.getTime())
                + " " + WEEK_CN[now.get(Calendar.DAY_OF_WEEK)];
        StringBuilder sb = new StringBuilder();
        sb.append("📅 今日课程");
        if (widthDp >= 175) sb.append("  ").append(dateText);
        sb.append("\n");

        int lines = Math.max(3, (int) Math.floor((heightDp - 16) / 18.0));
        int used = 1; // 标题行
        if (sched.isEmpty()) {
            sb.append("尚未同步课表，打开 Jn Schedule 登录即可查看");
            used += 1;
        } else if (today.isEmpty()) {
            sb.append("😴 今天没有课，好好休息～");
            used += 1;
        } else {
            int maxToday = style == STYLE_WIDE
                    ? Math.max(1, Math.min(today.size(), (lines - 2) / 2))
                    : Math.min(today.size(), Math.max(1, lines - 2));
            for (int i = 0; i < maxToday; i++) {
                if (i > 0) sb.append("\n");
                sb.append(courseLine(today.get(i), widthDp));
                used++;
            }
            if (today.size() > maxToday && used < lines) {
                sb.append("\n还有 ").append(today.size() - maxToday).append(" 门课，点击查看完整课表");
                used++;
            }
        }

        // 明日课程填充下方空白：只要还有标题 + 至少一行空间就展示
        if (used + 2 <= lines && !tomorrow.isEmpty()) {
            sb.append("\n🌙 明日课程");
            used++;
            int maxTomorrow = Math.min(tomorrow.size(), lines - used);
            for (int i = 0; i < maxTomorrow; i++) {
                sb.append("\n").append(courseLine(tomorrow.get(i), widthDp));
                used++;
            }
        }
        return trimTrailingNewline(sb.toString());
    }

    /** 超迷你版：只显示下一节课的时间与地点（空间足够时附课程名），无版本号、无日期、无标题。 */
    private static String renderMini(String sched, String start, long nowMs, int widthDp, int heightDp) {
        if (sched.isEmpty()) return "📅 课表";
        List<Entry> today = parseEntries(sched, start, nowMs, 0);
        Entry next = nextUpcoming(today, nowMs);
        boolean isTomorrow = false;
        if (next == null) {
            List<Entry> tomorrow = parseEntries(sched, start, nowMs, 1);
            if (!tomorrow.isEmpty()) {
                next = tomorrow.get(0);
                isTomorrow = true;
            }
        }
        if (next == null) return "😴 无课";

        String time = next.startTime();
        String place = shortPlace(next.place);
        int avail = Math.max(34, widthDp - 12);
        StringBuilder sb = new StringBuilder();
        if (isTomorrow) sb.append("明 ");
        if (widthDp < 78) {
            // 1x1 小卡：时间一行、地点一行
            sb.append(time).append("\n").append(fit(place, avail, 11));
        } else if (widthDp < 125) {
            sb.append(time).append(" ").append(fit(place, Math.max(20, avail - 34), 11));
            if (heightDp >= 62) sb.append("\n").append(fit(next.title, avail, 11));
        } else {
            sb.append(time).append(" ").append(place);
            if (heightDp >= 58) sb.append("\n").append(fit(next.title, avail, 11));
        }
        return trimTrailingNewline(sb.toString());
    }

    /** 选择当前时间之后尚未结束的第一门今日课程；若都已结束则取今日第一门。 */
    private static Entry nextUpcoming(List<Entry> today, long nowMs) {
        if (today == null || today.isEmpty()) return null;
        Calendar now = Calendar.getInstance();
        now.setTimeInMillis(nowMs);
        int cur = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        for (Entry e : today) {
            String[] parts = e.time.split("-");
            if (parts.length == 2) {
                int end = hhmm(parts[1]);
                if (end > cur) return e;
            }
        }
        return today.get(0);
    }

    private static int hhmm(String s) {
        try {
            String[] p = s.split(":");
            return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]);
        } catch (Exception e) {
            return 0;
        }
    }

    private static String shortPlace(String place) {
        if (place == null) return "";
        String p = place.trim();
        return p.length() > 9 ? p.substring(0, 9) : p;
    }

    /** 按估算宽度生成单行课程文本：优先保留课程名与地点，逐级精简图标与时间，避免窄尺寸折行。 */
    private static String courseLine(Entry e, int widthDp) {
        int avail = Math.max(56, widthDp - 10);
        String time = widthDp >= 150 ? e.time : e.startTime();
        String full = "🕒 " + time + "  📍 " + e.place + "  " + e.title;
        if (estimate(full, 12) <= avail) return full;
        String noIcon = time + "  " + e.place + "  " + e.title;
        if (estimate(noIcon, 12) <= avail) return noIcon;
        String compact = e.startTime() + " " + e.place + " " + e.title;
        if (estimate(compact, 12) <= avail) return compact;
        return fit(e.startTime() + " " + e.place + " " + e.title, avail, 12);
    }

    /** 按中文/emoji 约 0.92sp、ASCII 约 0.50sp、空格约 0.25sp 估算显示宽度。 */
    private static double charWidth(char ch, int sp) {
        if (ch == ' ') return sp * 0.25;
        return ch < 128 ? sp * 0.50 : sp * 0.92;
    }

    private static double estimate(String s, int sp) {
        double w = 0;
        for (int i = 0; i < s.length(); i++) w += charWidth(s.charAt(i), sp);
        return w;
    }

    /** 超宽则截断并加省略号。 */
    static String fit(String s, int widthDp, int sp) {
        if (s == null) return "";
        double limit = widthDp - 2;
        double w = 0;
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            double cw = charWidth(ch, sp);
            if (w + cw > limit - sp * 0.96) {
                out.append("…");
                break;
            }
            out.append(ch);
            w += cw;
        }
        return out.toString();
    }

    private static String trimTrailingNewline(String s) {
        while (s.endsWith("\n")) s = s.substring(0, s.length() - 1);
        return s;
    }

    private static PendingIntent openAppIntent(Context c) {
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, 0, open, flags);
    }

    /** 刷新桌面上全部三种样式的挂件，逐个按实际尺寸渲染。 */
    static void refreshAll(Context context) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            refreshProvider(context, mgr, MiniCourseWidget.class, STYLE_MINI);
            refreshProvider(context, mgr, TodayCourseWidget.class, STYLE_STANDARD);
            refreshProvider(context, mgr, WideCourseWidget.class, STYLE_WIDE);
        } catch (Exception e) {
            android.util.Log.w("WidgetData", "refreshAll: " + e.getMessage());
        }
    }

    private static void refreshProvider(Context c, AppWidgetManager mgr, Class<?> cls, int style) {
        int[] ids = mgr.getAppWidgetIds(new ComponentName(c, cls));
        if (ids == null || ids.length == 0) return;
        long now = System.currentTimeMillis();
        for (int id : ids) {
            try {
                int[] size = sizeOf(mgr, id, style);
                mgr.updateAppWidget(id, buildViews(c, style, size[0], size[1], now));
            } catch (Exception e) {
                android.util.Log.w("WidgetData", "updateAppWidget(" + id + "): " + e.getMessage());
            }
        }
    }

    static int widgetCount(Context context, Class<?> cls) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(context, cls));
            return ids == null ? 0 : ids.length;
        } catch (Exception e) {
            return -1;
        }
    }

    static int totalWidgetCount(Context context) {
        return widgetCount(context, MiniCourseWidget.class)
                + widgetCount(context, TodayCourseWidget.class)
                + widgetCount(context, WideCourseWidget.class);
    }
}
