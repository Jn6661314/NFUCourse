package com.jn.schedule;

import org.json.JSONArray;
import org.json.JSONObject;

import android.util.Base64;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/** 与应用内 server.js 等价的纯本地 API 路由。 */
public class ApiService {
    public static class Result {
        public final String contentType;
        public final byte[] data;
        Result(String contentType, byte[] data) { this.contentType = contentType; this.data = data; }
        static Result json(JSONObject o) {
            return new Result("application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
        }
        static Result json(String s) {
            return new Result("application/json; charset=utf-8", s.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static final byte[] PNG_1X1 = Base64.decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
            Base64.NO_WRAP);

    private static final String[] ANNOUNCEMENT_TEXT = {
            "Jn自营版本，公益免费，仅内部学习使用哦！"
    };

    private static final class ScoreCache {
        final JSONArray courses;
        final long expire;
        ScoreCache(JSONArray courses, long expire) { this.courses = courses; this.expire = expire; }
    }
    private final ConcurrentHashMap<String, ScoreCache> scoreCache = new ConcurrentHashMap<>();

    private static String mondayOfThisWeek() {
        Calendar c = Calendar.getInstance();
        int dow = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7; // Mon=0
        c.add(Calendar.DAY_OF_MONTH, -dow);
        return String.format("%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    private static JSONArray demoCourses() throws Exception {
        JSONArray arr = new JSONArray();
        String[] titles = {"高等数学 A(下)", "大学英语 (三)", "数据结构与算法", "线性代数", "计算机组成原理", "体育 (羽毛球)"};
        String[] places = {"教学楼 A101", "外语楼 305", "实验楼 B202", "教学楼 C108", "实验楼 A401", "体育馆"};
        String[] teachers = {"李明", "王芳", "陈刚", "赵敏", "刘洋", "周涛"};
        String[] credits = {"4.0", "3.0", "3.5", "2.5", "3.5", "1.0"};
        String[] sessions = {"1-2", "3-4", "6-7", "1-2", "3-4", "9-10"};
        int[] weekdays = {1, 1, 2, 3, 4, 5};
        String[] cn = {"", "一", "二", "三", "四", "五", "六", "日"};
        for (int i = 0; i < titles.length; i++) {
            JSONArray weeks = new JSONArray();
            for (int w = 1; w <= 20; w++) weeks.put(w);
            JSONArray ss = new JSONArray();
            String[] sp = sessions[i].split("-");
            for (int s = Integer.parseInt(sp[0]); s <= Integer.parseInt(sp[1]); s++) ss.put(s);
            arr.put(new JSONObject()
                    .put("title", titles[i]).put("place", places[i]).put("teacher", teachers[i])
                    .put("credit", credits[i]).put("sessions", sessions[i])
                    .put("time", "周" + cn[weekdays[i]] + " " + sessions[i])
                    .put("weekday", weekdays[i]).put("list_weeks", weeks).put("list_sessions", ss));
        }
        return arr;
    }

    private static boolean isDemoRequest(JSONObject body) {
        String u = body.optString("username", "");
        String p = body.optString("password", "");
        return u.isEmpty() || p.isEmpty() || "demo".equals(u) || "demo".equals(p);
    }

    private static String termToXqm(String term) {
        String s = term == null ? "" : term;
        if ("1".equals(s) || "3".equals(s)) return "3";
        if ("2".equals(s) || "12".equals(s)) return "12";
        return "";
    }

    private static JSONArray filterTerm(JSONArray courses, String year, String term) throws Exception {
        String xqm = termToXqm(term);
        if ((year == null || year.isEmpty()) && xqm.isEmpty()) return courses;
        JSONArray out = new JSONArray();
        for (int i = 0; i < courses.length(); i++) {
            JSONObject c = courses.getJSONObject(i);
            boolean okYear = year == null || year.isEmpty() || String.valueOf(c.opt("year")).equals(year);
            boolean okTerm = xqm.isEmpty() || String.valueOf(c.opt("term")).equals(xqm);
            if (okYear && okTerm) out.put(c);
        }
        return out;
    }

    private static double num(Object v) {
        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception e) { return 0; }
    }

    private static JSONObject computeGpa(JSONArray courses, int startYear) throws Exception {
        Map<Integer, double[]> groups = new HashMap<>();
        double wJd = 0, wScore = 0, wAll = 0, credits = 0;
        for (int i = 0; i < courses.length(); i++) {
            JSONObject c = courses.getJSONObject(i);
            double xf = num(c.opt("credit")), jd = num(c.opt("grade_point")), cj = num(c.opt("grade"));
            if (xf > 0) credits += xf;
            if (xf > 0 && jd > 0) wJd += jd * xf;
            if (xf > 0 && cj > 0) wScore += cj * xf;
            if (xf > 0 && jd > 0) wAll += xf;
            int xnm = (int) num(c.opt("year"));
            String term = c.optString("term", "");
            if (xnm > 0 && startYear > 0 && !term.isEmpty()) {
                int seq = (xnm - startYear) * 2 + ("12".equals(term) ? 2 : 1);
                if (seq >= 1) {
                    double[] g = groups.get(seq);
                    if (g == null) { g = new double[2]; groups.put(seq, g); }
                    if (xf > 0 && jd > 0) { g[0] += jd * xf; g[1] += xf; }
                }
            }
        }
        JSONObject semesters = new JSONObject();
        for (Map.Entry<Integer, double[]> e : groups.entrySet()) {
            if (e.getValue()[1] > 0) semesters.put(String.valueOf(e.getKey()), String.format("%.2f", e.getValue()[0] / e.getValue()[1]));
        }
        return new JSONObject()
                .put("avg_gpa", wAll > 0 ? String.format("%.2f", wJd / wAll) : "0.00")
                .put("total_credits", credits)
                .put("total_avg_score", credits > 0 ? String.format("%.2f", wScore / credits) : "0.00")
                .put("semesters", semesters);
    }

    private JSONArray getAllScores(String username, String password) throws Exception {
        ScoreCache hit = scoreCache.get(username);
        if (hit != null && hit.expire > System.currentTimeMillis()) return hit.courses;
        JSONObject r = JwxtClient.fetchScores(username, password, "", "");
        JSONArray courses = r.getJSONObject("data").getJSONArray("courses");
        scoreCache.put(username, new ScoreCache(courses, System.currentTimeMillis() + 5 * 60 * 1000L));
        return courses;
    }

    public Result handle(String path, String method, String query, String rawBody) {
        try {
            JSONObject body = parseBody(query, rawBody);
            if (path.startsWith("/remote/")) {
                String raw = path.substring("/remote/".length());
                String remote = "";
                try {
                    String b64 = raw.replace('-', '+').replace('_', '/');
                    remote = raw.contains("://") ? raw : new String(Base64.decode(b64, Base64.NO_WRAP), StandardCharsets.UTF_8);
                } catch (Exception ignored) {}
                if (!Pattern.compile("^https?://(c-ssl\\.duitang\\.com|s3\\.bmp\\.ovh)/", Pattern.CASE_INSENSITIVE).matcher(remote).find())
                    return new Result("image/png", PNG_1X1);
                try { return new Result("image/png", JwxtClient.proxyImage(remote)); }
                catch (Exception e) { return new Result("image/png", PNG_1X1); }
            }
            if (path.startsWith("/uploads/")) {
                try { return new Result("image/png", JwxtClient.proxyImage("https://nfu2006.asia" + path)); }
                catch (Exception e) { return new Result("image/png", PNG_1X1); }
            }
            return Result.json(apiRoute(path, body));
        } catch (Exception e) {
            android.util.Log.e("ApiService", "api " + path + ": " + e.getMessage());
            try { return Result.json(new JSONObject().put("code", 1005).put("msg", "无")); }
            catch (Exception ignored) { return Result.json("{\"code\":1005,\"msg\":\"无\"}"); }
        }
    }

    private static JSONObject parseBody(String query, String rawBody) throws Exception {
        JSONObject body = new JSONObject();
        for (String pair : query.split("&")) {
            if (pair.isEmpty()) continue;
            int i = pair.indexOf('=');
            String k = i >= 0 ? pair.substring(0, i) : pair;
            String v = i >= 0 ? pair.substring(i + 1) : "";
            try { body.put(URLDecoder.decode(k, "UTF-8"), URLDecoder.decode(v, "UTF-8")); }
            catch (UnsupportedEncodingException ignored) {}
        }
        if (rawBody != null && !rawBody.trim().isEmpty()) {
            try {
                JSONObject j = new JSONObject(rawBody);
                java.util.Iterator<String> it = j.keys();
                while (it.hasNext()) { String k = it.next(); body.put(k, j.opt(k)); }
            } catch (Exception e) {
                for (String pair : rawBody.split("&")) {
                    if (pair.isEmpty()) continue;
                    int i = pair.indexOf('=');
                    String k = i >= 0 ? pair.substring(0, i) : pair;
                    String v = i >= 0 ? pair.substring(i + 1) : "";
                    try { body.put(URLDecoder.decode(k, "UTF-8"), URLDecoder.decode(v, "UTF-8")); }
                    catch (UnsupportedEncodingException ignored) {}
                }
            }
        }
        return body;
    }

    private JSONObject apiRoute(String p, JSONObject body) throws Exception {
        if ("/get_config".equals(p)) {
            JSONObject config = new JSONObject()
                    .put("SEMESTER_START_DATE", mondayOfThisWeek())
                    .put("ANNOUNCEMENT_VERSION", 5)
                    .put("SCHEDULE_CACHE_VERSION", 2)
                    .put("GRADE_CACHE_VERSION", 1)
                    .put("GRADE_DETAIL_CACHE_VERSION", 2)
                    .put("EMPTY_ROOM_CACHE_VERSION", 1);
            return new JSONObject().put("code", 1000).put("config", config);
        }
        if ("/get_openid".equals(p)) return new JSONObject().put("openid", "local_openid_0001");
        if ("/get_announcements".equals(p)) {
            JSONArray contents = new JSONArray().put(new JSONObject().put("type", "text").put("text", ANNOUNCEMENT_TEXT[0]));
            JSONArray announcements = new JSONArray().put(new JSONObject()
                    .put("id", 1).put("icon", "✨").put("title", "Jn Schedule").put("content", contents));
            return new JSONObject().put("code", 1000).put("data", new JSONObject().put("announcements", announcements));
        }
        if ("/get_schedule/".equals(p)) {
            String u = body.optString("username", "");
            String pw = body.optString("password", "");
            if (!u.isEmpty() && !pw.isEmpty() && !"demo".equals(u)) {
                try {
                    return new JSONObject().put("schedule",
                            JwxtClient.fetchSchedule(u, pw, body.optString("xnm", ""), body.optString("xqm", "")));
                } catch (Exception e) {
                    android.util.Log.w("ApiService", "登录或抓取课表失败: " + e.getMessage());
                    return new JSONObject().put("schedule", new JSONObject()
                            .put("code", 1001).put("msg", e.getMessage() == null ? "教务登录失败" : e.getMessage()));
                }
            }
            return new JSONObject().put("schedule", new JSONObject()
                    .put("code", 1000).put("data", new JSONObject().put("courses", demoCourses())));
        }
        if ("/get_grade/".equals(p)) {
            if (isDemoRequest(body)) {
                JSONArray courses = new JSONArray()
                        .put(new JSONObject().put("title", "高等数学 A(下)").put("grade", 88).put("grade_point", 3.7)
                                .put("teacher", "李明").put("nature", "必修").put("credit", 4.0))
                        .put(new JSONObject().put("title", "数据结构与算法").put("grade", 92).put("grade_point", 4.0)
                                .put("teacher", "陈刚").put("nature", "专业必修").put("credit", 3.5));
                return new JSONObject().put("grades", new JSONObject().put("code", 1000).put("data", new JSONObject()
                        .put("year", body.optString("year", "2025")).put("term", body.optString("term", "2"))
                        .put("courses", courses)));
            }
            try {
                JSONArray all = getAllScores(body.optString("username"), body.optString("password"));
                JSONArray courses = filterTerm(all, body.optString("year", ""), body.optString("term", ""));
                if (courses.length() == 0) return new JSONObject().put("grades", new JSONObject().put("code", 1005).put("msg", "无"));
                return new JSONObject().put("grades", new JSONObject().put("code", 1000).put("data", new JSONObject()
                        .put("year", body.opt("year")).put("term", body.opt("term")).put("courses", courses)));
            } catch (Exception e) {
                android.util.Log.w("ApiService", "成绩查询失败: " + e.getMessage());
                return new JSONObject().put("grades", new JSONObject().put("code", 1005).put("msg", "无"));
            }
        }
        if ("/get_grade_detail/".equals(p)) {
            return new JSONObject().put("code", 1000).put("data", new JSONObject()
                    .put("usual", "-").put("final", "-").put("total", "-"));
        }
        if ("/get_exam/".equals(p)) {
            JSONArray exams = new JSONArray().put(new JSONObject()
                    .put("title", "数据结构与算法").put("time", "2026-12-20 09:00-11:00")
                    .put("place", "实验楼 B202").put("seat", "A01"));
            return new JSONObject().put("code", 1000).put("data", new JSONObject().put("exams", exams));
        }
        if ("/get_avg_gpa/".equals(p)) {
            if (isDemoRequest(body)) {
                JSONObject d = new JSONObject().put("avg_gpa", 3.68).put("total_credits", 82)
                        .put("total_avg_score", 86.4)
                        .put("semesters", new JSONObject().put("1", 3.72).put("2", 3.65).put("3", 3.70).put("4", 3.61).put("5", 3.74));
                return new JSONObject().put("code", 1000).put("data", d);
            }
            try {
                JSONArray all = getAllScores(body.optString("username"), body.optString("password"));
                String u = body.optString("username", "");
                int startYear = 0;
                if (u.length() >= 2) {
                    try { startYear = 2000 + Integer.parseInt(u.substring(0, 2)); } catch (Exception ignored) {}
                }
                return new JSONObject().put("code", 1000).put("data", computeGpa(all, startYear));
            } catch (Exception e) {
                android.util.Log.w("ApiService", "GPA 查询失败: " + e.getMessage());
                return new JSONObject().put("code", 1000).put("data", new JSONObject()
                        .put("avg_gpa", "0.00").put("total_credits", 0)
                        .put("total_avg_score", "0.00").put("semesters", new JSONObject()));
            }
        }
        if ("/upload_schedule/".equals(p) || "/delete_schedule".equals(p) || "/score/".equals(p))
            return new JSONObject().put("code", 200).put("msg", "ok");
        return new JSONObject().put("code", 1000).put("data", new JSONObject());
    }
}
