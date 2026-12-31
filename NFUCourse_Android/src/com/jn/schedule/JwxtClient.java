package com.jn.schedule;

import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Cipher;

/** 正方教务系统直连客户端：纯本地 RSA 加密 + Cookie 会话，不经过任何第三方服务。 */
public class JwxtClient {
    private static final String BASE = "https://jwxt.nfu.edu.cn";
    private static final String LOGIN_PAGE = BASE + "/jwglxt/xtgl/login_slogin.html";
    private static final String PUBLIC_KEY = BASE + "/jwglxt/xtgl/login_getPublicKey.html";
    private static final String CHECK_LOGIN = BASE + "/jwglxt/xtgl/login_cxDlxgxx.html";
    private static final String KB_INDEX = BASE + "/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151&layout=default";
    private static final String KB_QUERY = BASE + "/jwglxt/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151&layout=default";
    private static final String SCORE_INDEX = BASE + "/jwglxt/cjcx/cjcx_cxDgXscj.html?gnmkdm=N305005&layout=default";
    private static final String SCORE_QUERY = BASE + "/jwglxt/cjcx/cjcx_cxXsgrcj.html?doType=query&gnmkdm=N305005";
    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    private static final class Session {
        final String cookie;
        final long expire;
        Session(String cookie, long expire) { this.cookie = cookie; this.expire = expire; }
    }
    private static final ConcurrentHashMap<String, Session> SESSIONS = new ConcurrentHashMap<>();

    public static class Resp {
        int status;
        String location;
        String body;
        Map<String, String> cookies = new LinkedHashMap<>();
    }

    public static Resp request(String url, String method, String cookie, Map<String, String> extra, String body) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(20000);
        conn.setRequestMethod(method);
        conn.setRequestProperty("User-Agent", UA);
        conn.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8");
        conn.setRequestProperty("Accept-Language", "zh-CN,zh;q=0.9");
        conn.setRequestProperty("Referer", LOGIN_PAGE);
        if (cookie != null && !cookie.isEmpty()) conn.setRequestProperty("Cookie", cookie);
        if (extra != null) for (Map.Entry<String, String> e : extra.entrySet()) {
            if (e.getValue() != null) conn.setRequestProperty(e.getKey(), e.getValue());
        }
        if (body != null && !method.equals("GET")) {
            conn.setDoOutput(true);
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            conn.setFixedLengthStreamingMode(bytes.length);
            OutputStream os = conn.getOutputStream();
            os.write(bytes);
            os.close();
        }
        Resp r = new Resp();
        r.status = conn.getResponseCode();
        r.location = conn.getHeaderField("Location");
        List<String> setCookies = conn.getHeaderFields().get("Set-Cookie");
        if (setCookies != null) for (String raw : setCookies) {
            String pair = raw.split(";", 2)[0].trim();
            int eq = pair.indexOf('=');
            if (eq > 0) r.cookies.put(pair.substring(0, eq).trim(), pair.substring(eq + 1).trim());
        }
        InputStream is = r.status >= 400 ? conn.getErrorStream() : conn.getInputStream();
        r.body = is == null ? "" : readAll(is);
        conn.disconnect();
        return r;
    }

    private static String readAll(InputStream is) throws IOException {
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) bo.write(buf, 0, n);
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            try { is.close(); } catch (IOException ignored) {}
        }
    }

    private static String mergeCookie(String oldC, Map<String, String> add) {
        Map<String, String> map = new LinkedHashMap<>();
        if (oldC != null) for (String part : oldC.split(";")) {
            int i = part.indexOf('=');
            if (i > 0) map.put(part.substring(0, i).trim(), part.substring(i + 1).trim());
        }
        map.putAll(add);
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : map.entrySet()) {
            if (sb.length() > 0) sb.append("; ");
            sb.append(e.getKey()).append('=').append(e.getValue());
        }
        return sb.toString();
    }

    private static String parseHidden(String html, String name) {
        if (html == null) return "";
        Matcher tag = Pattern.compile("<input[^>]*name=[\"']" + Pattern.quote(name) + "[\"'][^>]*>", Pattern.CASE_INSENSITIVE).matcher(html);
        if (!tag.find()) return "";
        Matcher v = Pattern.compile("value\\s*=\\s*[\"']?([^\"'\\s>]*)", Pattern.CASE_INSENSITIVE).matcher(tag.group());
        return v.find() ? v.group(1) : "";
    }

    private static boolean isLoginHtml(String html) {
        return html != null && Pattern.compile("name=[\"']yhm[\"']", Pattern.CASE_INSENSITIVE).matcher(html).find()
                && Pattern.compile("id=[\"']mm[\"']", Pattern.CASE_INSENSITIVE).matcher(html).find();
    }

    private static String parseSelectedOption(String html, String name) {
        if (html == null) return "";
        Matcher sel = Pattern.compile("<select[^>]*name=[\"']" + Pattern.quote(name) + "[\"'][\\s\\S]*?</select>", Pattern.CASE_INSENSITIVE).matcher(html);
        if (!sel.find()) return "";
        Matcher opt = Pattern.compile("<option[^>]*value=[\"']([^\"']+)[\"'][^>]*selected", Pattern.CASE_INSENSITIVE).matcher(sel.group());
        return opt.find() ? opt.group(1) : "";
    }

    private static List<String> parseOptions(String html, String name) {
        List<String> out = new ArrayList<>();
        if (html == null) return out;
        Matcher sel = Pattern.compile("<select[^>]*name=[\"']" + Pattern.quote(name) + "[\"'][\\s\\S]*?</select>", Pattern.CASE_INSENSITIVE).matcher(html);
        if (!sel.find()) return out;
        Matcher opt = Pattern.compile("<option[^>]*value=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(sel.group());
        while (opt.find()) out.add(opt.group(1));
        return out;
    }

    /** 自动学期：教务提前开放下学期后默认选中会跳到下学期，需按日期锁定当前学期。 */
    private static String resolveTermOption(String html, String name, String expected) {
        List<String> opts = parseOptions(html, name);
        if (opts.contains(expected)) return expected;
        if ("3".equals(expected) && opts.contains("1")) return "1";
        if ("12".equals(expected) && opts.contains("2")) return "2";
        String selected = firstNonEmpty2(parseSelectedOption(html, name), parseHidden(html, name), "");
        return selected.isEmpty() ? expected : selected;
    }

    private static String form(Map<String, String> params) throws IOException {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : params.entrySet()) {
            if (sb.length() > 0) sb.append('&');
            sb.append(URLEncoder.encode(e.getKey(), "UTF-8")).append('=')
              .append(URLEncoder.encode(e.getValue() == null ? "" : e.getValue(), "UTF-8"));
        }
        return sb.toString();
    }

    private static Map<String, String> map(String... kv) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < kv.length; i += 2) m.put(kv[i], kv[i + 1]);
        return m;
    }

    public static String encryptPassword(String password, String modulus, String exponent) throws Exception {
        byte[] nBytes = Base64.decode(modulus.replace('-', '+').replace('_', '/'), Base64.NO_WRAP);
        byte[] eBytes = Base64.decode(exponent.replace('-', '+').replace('_', '/'), Base64.NO_WRAP);
        BigInteger n = new BigInteger(1, nBytes);
        BigInteger e = new BigInteger(1, eBytes);
        RSAPublicKey key = (RSAPublicKey) KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(n, e));
        Cipher cipher = Cipher.getInstance("RSA/ECB/PKCS1Padding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        byte[] enc = cipher.doFinal(password.getBytes(StandardCharsets.ISO_8859_1));
        return Base64.encodeToString(enc, Base64.NO_WRAP);
    }

    public static String login(String username, String password) throws Exception {
        if (username == null || username.isEmpty() || password == null || password.isEmpty())
            throw new IOException("缺少学号或密码");
        Session cached = SESSIONS.get(username);
        if (cached != null && cached.expire > System.currentTimeMillis()) return cached.cookie;

        String cookie = "";
        Resp r1 = request(LOGIN_PAGE + "?time=" + System.currentTimeMillis(), "GET", "", null, null);
        cookie = mergeCookie(cookie, r1.cookies);
        String html = r1.body;
        String csrftoken = parseHidden(html, "csrftoken");
        String mmsfjm = parseHidden(html, "mmsfjm");
        String dlsfbxyzm = parseHidden(html, "dlsfbxyzm");
        String mmsrddcshkzfs = parseHidden(html, "mmsrddcshkzfs");
        if (csrftoken.isEmpty()) throw new IOException("未能从教务登录页获取 csrftoken");
        if ("1".equals(dlsfbxyzm)) throw new IOException("教务系统当前要求图形验证码，暂无法免验证码登录");

        String mm = password;
        if ("1".equals(mmsfjm)) {
            Resp r2 = request(PUBLIC_KEY + "?time=" + System.currentTimeMillis(), "GET", cookie, null, null);
            cookie = mergeCookie(cookie, r2.cookies);
            JSONObject pub = new JSONObject(r2.body);
            String modulus = pub.optString("modulus", "");
            String exponent = pub.optString("exponent", "");
            if (modulus.isEmpty() || exponent.isEmpty()) throw new IOException("获取教务 RSA 公钥失败");
            mm = encryptPassword(mm, modulus, exponent);
        }

        if ("1".equals(mmsrddcshkzfs)) {
            Resp rc = request(CHECK_LOGIN, "POST", cookie,
                    map("Content-Type", "application/x-www-form-urlencoded"),
                    form(map("yhm", username)));
            String status = rc.body.trim().replaceAll("^\"|\"$", "");
            if ("0".equals(status)) throw new IOException("教务系统用户不存在");
            String[] parts = status.split("_");
            double fails = toNum(parts.length > 0 ? parts[0] : "0");
            double last = toNum(parts.length > 1 ? parts[1] : "0");
            double lock = toNum(parseHidden(html, "dlsbsdsj")) * 60000.0;
            double yzcskz = toNum(parseHidden(html, "yzcskz"));
            if (yzcskz > 0 && fails >= yzcskz && last + lock > System.currentTimeMillis())
                throw new IOException("登录失败次数过多，请稍后再试");
        }

        Map<String, String> formMap = map(
                "csrftoken", csrftoken, "language", "zh_CN", "yhm", username,
                "mm", mm, "hidMm", mm, "ydType", "");
        Map<String, String> extra = map("Content-Type", "application/x-www-form-urlencoded", "Origin", BASE);
        Resp r3 = request(LOGIN_PAGE, "POST", cookie, extra, form(formMap));
        cookie = mergeCookie(cookie, r3.cookies);
        String body = r3.body;
        String loc = r3.location == null ? "" : r3.location;
        boolean failed = (r3.status != 302 && (isLoginHtml(body) || (body.length() > 4000 ? body.substring(0, 4000) : body)
                .matches("(?s).*(用户名|密码错误|验证码).*"))) || Pattern.compile("error|tips|msg=", Pattern.CASE_INSENSITIVE).matcher(loc).find();
        if (failed) {
            Matcher m = Pattern.compile("id=[\"']tips[\"'][^>]*>([\\s\\S]*?)<", Pattern.CASE_INSENSITIVE).matcher(body);
            String tip = m.find() ? m.group(1).replaceAll("<[^>]+>", "").trim() : "";
            throw new IOException("教务登录失败：" + (tip.isEmpty() ? "学号或密码错误" : tip));
        }
        SESSIONS.put(username, new Session(cookie, System.currentTimeMillis() + 25 * 60 * 1000L));
        return cookie;
    }

    private static double toNum(String s) {
        try { return Double.parseDouble(s.trim()); } catch (Exception e) { return 0; }
    }

    private static String currentTerm() {
        Calendar c = Calendar.getInstance();
        int y = c.get(Calendar.YEAR), m = c.get(Calendar.MONTH) + 1;
        if (m >= 9) return y + ",3";
        if (m <= 1) return (y - 1) + ",3";
        return (y - 1) + ",12";
    }

    private static List<Integer> parseWeeks(String zcd) {
        Set<Integer> out = new TreeSet<>();
        String raw = String.valueOf(zcd == null ? "" : zcd).replaceAll("周|第|小节", "");
        boolean oddOnly = zcd != null && zcd.contains("单");
        boolean evenOnly = zcd != null && zcd.contains("双");
        for (String seg : raw.split("[,，、]")) {
            Matcher m = Pattern.compile("(\\d+)\\s*[-~至]\\s*(\\d+)").matcher(seg);
            if (m.find()) {
                int a = Integer.parseInt(m.group(1)), b = Integer.parseInt(m.group(2));
                for (int w = Math.min(a, b); w <= Math.max(a, b); w++) {
                    if (oddOnly && w % 2 == 0) continue;
                    if (evenOnly && w % 2 == 1) continue;
                    out.add(w);
                }
            } else {
                Matcher n = Pattern.compile("\\d+").matcher(seg);
                if (n.find()) out.add(Integer.parseInt(n.group()));
            }
        }
        return new ArrayList<>(out);
    }

    private static List<Integer> parseSessions(String jc) {
        List<Integer> out = new ArrayList<>();
        String raw = String.valueOf(jc == null ? "" : jc).replaceAll("节|第", "");
        for (String seg : raw.split("[,，、]")) {
            Matcher m = Pattern.compile("(\\d+)\\s*[-~至]\\s*(\\d+)").matcher(seg);
            if (m.find()) {
                int a = Integer.parseInt(m.group(1)), b = Integer.parseInt(m.group(2));
                for (int s = Math.min(a, b); s <= Math.max(a, b); s++) out.add(s);
            } else {
                Matcher n = Pattern.compile("\\d+").matcher(seg);
                if (n.find()) out.add(Integer.parseInt(n.group()));
            }
        }
        return out;
    }

    private static int weekdayNumber(String xqj) {
        String s = xqj == null ? "" : xqj.trim();
        if (s.matches("[1-7]")) return Integer.parseInt(s);
        String[] keys = {"一", "二", "三", "四", "五", "六", "日", "天"};
        for (int i = 0; i < keys.length; i++) if (s.contains(keys[i])) return Math.min(i + 1, 7);
        return 0;
    }

    private static JSONArray convertKbList(JSONArray list) throws Exception {
        JSONArray out = new JSONArray();
        String[] cn = {"", "一", "二", "三", "四", "五", "六", "日"};
        if (list == null) return out;
        for (int i = 0; i < list.length(); i++) {
            JSONObject k = list.getJSONObject(i);
            int weekday = weekdayNumber(k.optString("xqj"));
            List<Integer> sessions = parseSessions(k.optString("jc"));
            if (weekday <= 0 || sessions.isEmpty()) continue;
            JSONObject c = new JSONObject();
            c.put("title", firstNonEmpty(k, "kcmc", "kc_name", "未知课程"));
            c.put("place", firstNonEmpty(k, "cdmc", "jxcdmc", "未知教室"));
            c.put("teacher", firstNonEmpty(k, "xm", "jsxm", "未知教师"));
            c.put("credit", k.has("xf") && !k.isNull("xf") ? String.valueOf(k.opt("xf")) : k.optString("credit", ""));
            c.put("sessions", k.optString("jc", ""));
            c.put("time", "周" + cn[weekday] + " " + k.optString("jc", ""));
            c.put("weekday", weekday);
            c.put("list_weeks", new JSONArray(parseWeeks(k.optString("zcd"))));
            c.put("list_sessions", new JSONArray(sessions));
            out.put(c);
        }
        return out;
    }

    private static String firstNonEmpty(JSONObject o, String a, String b, String def) {
        String v = o.optString(a, "");
        if (v != null && !v.isEmpty()) return v;
        v = o.optString(b, "");
        return (v != null && !v.isEmpty()) ? v : def;
    }

    public static JSONObject fetchSchedule(String username, String password) throws Exception {
        return fetchSchedule(username, password, "", "");
    }

    public static JSONObject fetchSchedule(String username, String password, String reqXnm, String reqXqm) throws Exception {
        String cookie = login(username, password);
        Resp ri = request(KB_INDEX, "GET", cookie, map("Referer", LOGIN_PAGE), null);
        String idxHtml = ri.body;
        if (isLoginHtml(idxHtml) || (ri.location != null && ri.location.contains("login_slogin"))) {
            SESSIONS.remove(username);
            throw new IOException("教务会话失效，请重新登录");
        }
        String[] term = currentTerm().split(",");
        String xnm = (reqXnm != null && !reqXnm.isEmpty()) ? reqXnm
                : resolveTermOption(idxHtml, "xnm", term[0]);
        String xqm = (reqXqm != null && !reqXqm.isEmpty()) ? reqXqm
                : resolveTermOption(idxHtml, "xqm", term[1]);
        String body = form(map("xnm", xnm, "xqm", xqm, "kzlx", "ck", "xsdm", "", "kclbdm", "", "kclxdm", ""));
        Resp rq = request(KB_QUERY, "POST", cookie, map(
                "Content-Type", "application/x-www-form-urlencoded; charset=UTF-8",
                "X-Requested-With", "XMLHttpRequest", "Referer", KB_INDEX), body);
        String raw = rq.body;
        JSONObject data;
        try { data = new JSONObject(raw); } catch (Exception e) {
            if (isLoginHtml(raw)) { SESSIONS.remove(username); throw new IOException("教务会话失效，请重新登录"); }
            throw new IOException("教务课表接口返回格式异常");
        }
        if ("true".equals(data.optString("xnxqsfkz"))) return new JSONObject().put("code", 1005).put("msg", "当前学期课表尚未开放查询");
        JSONArray rawList = data.optJSONArray("kbList");
        if (rawList == null && data.optJSONObject("data") != null) rawList = data.optJSONObject("data").optJSONArray("kbList");
        JSONArray courses = convertKbList(rawList);
        if (courses.length() == 0) return new JSONObject().put("code", 1005).put("msg", "当前学期课表为空或格式未识别");
        JSONObject xsxx = data.optJSONObject("xsxx");
        String stuName = xsxx != null ? firstNonEmpty2(xsxx.optString("XM"), xsxx.optString("xm"), "") : "";
        String stuId = xsxx != null ? firstNonEmpty2(xsxx.optString("XH"), xsxx.optString("xh"), "") : "";
        if (stuId.isEmpty()) stuId = username;
        JSONObject meta = new JSONObject()
                .put("xnm", xsxx != null && xsxx.has("XNM") ? xsxx.optString("XNM") : xnm)
                .put("xqm", xsxx != null && xsxx.has("XQM") ? xsxx.optString("XQM") : xqm)
                .put("name", stuName)
                .put("sid", stuId)
                .put("count", courses.length())
                .put("source", "jwxt.nfu.edu.cn");
        JSONObject payload = new JSONObject().put("courses", courses)
                .put("name", stuName).put("sid", stuId);
        return new JSONObject().put("code", 1000).put("data", payload).put("meta", meta);
    }

    private static String firstNonEmpty2(String a, String b, String def) {
        if (a != null && !a.isEmpty()) return a;
        if (b != null && !b.isEmpty()) return b;
        return def;
    }

    private static JSONArray convertScoreItems(JSONArray items) throws Exception {
        JSONArray out = new JSONArray();
        if (items == null) return out;
        for (int i = 0; i < items.length(); i++) {
            JSONObject r = items.getJSONObject(i);
            String title = firstNonEmpty2(r.optString("kcmc"), r.optString("kc_name"), "");
            if (title.isEmpty()) continue;
            String grade;
            if (r.has("cj") && !r.isNull("cj") && !r.optString("cj").isEmpty()) grade = String.valueOf(r.opt("cj"));
            else if (r.has("bfzcj1") && !r.isNull("bfzcj1")) grade = String.valueOf(r.opt("bfzcj1"));
            else grade = r.optString("bfzcj", "");
            JSONObject c = new JSONObject();
            c.put("title", title);
            c.put("grade", grade);
            c.put("grade_point", r.has("jd") && !r.isNull("jd") ? String.valueOf(r.opt("jd")) : r.optString("xfjd", ""));
            c.put("teacher", r.optString("jsxm", ""));
            c.put("nature", firstNonEmpty2(r.optString("kcxzmc"), r.optString("kclbmc"), ""));
            c.put("credit", r.has("xf") && !r.isNull("xf") ? String.valueOf(r.opt("xf")) : "");
            c.put("jxb_id", r.optString("jxb_id", ""));
            c.put("year", r.optString("xnm", ""));
            c.put("term", r.optString("xqm", ""));
            c.put("exam_nature", r.optString("ksxz", ""));
            out.put(c);
        }
        return out;
    }

    public static JSONObject fetchScores(String username, String password, String xnm, String xqm) throws Exception {
        String cookie = login(username, password);
        Resp ri = request(SCORE_INDEX, "GET", cookie, map("Referer", LOGIN_PAGE), null);
        String idxHtml = ri.body;
        if (isLoginHtml(idxHtml) || (ri.location != null && ri.location.contains("login_slogin"))) {
            SESSIONS.remove(username);
            throw new IOException("教务会话失效，请重新登录");
        }
        String qXnm = (xnm != null && !xnm.isEmpty()) ? xnm : parseSelectedOption(idxHtml, "xnm");
        String qXqm = (xqm != null && !xqm.isEmpty()) ? xqm : parseSelectedOption(idxHtml, "xqm");
        String body = form(map(
                "xnm", qXnm, "xqm", qXqm, "sfzgcj", "", "cxbkjgcj", "", "kcbj", "", "pkey", "",
                "_search", "false", "nd", String.valueOf(System.currentTimeMillis()),
                "queryModel.showCount", "500", "queryModel.currentPage", "1",
                "queryModel.sortName", " ", "queryModel.sortOrder", "asc", "time", "0"));
        Resp rq = request(SCORE_QUERY, "POST", cookie, map(
                "Content-Type", "application/x-www-form-urlencoded; charset=UTF-8",
                "X-Requested-With", "XMLHttpRequest", "Referer", SCORE_INDEX), body);
        String raw = rq.body;
        if (isLoginHtml(raw)) { SESSIONS.remove(username); throw new IOException("教务会话失效，请重新登录"); }
        JSONObject data;
        try { data = new JSONObject(raw); } catch (Exception e) { throw new IOException("教务成绩接口返回格式异常"); }
        JSONArray items = data.optJSONArray("items");
        if (items == null) items = data.optJSONArray("rows");
        if (items == null) items = new JSONArray();
        JSONArray courses = convertScoreItems(items);
        JSONObject meta = new JSONObject().put("xnm", qXnm).put("xqm", qXqm)
                .put("count", items.length()).put("totalResult", data.optInt("totalResult", 0))
                .put("source", "jwxt.nfu.edu.cn");
        return new JSONObject().put("code", 1000).put("data", new JSONObject().put("courses", courses)).put("meta", meta);
    }

    /** 供 /api/remote/ 与 /api/uploads/ 使用的纯本地图片代理。 */
    public static byte[] proxyImage(String url) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(5000);
        conn.setRequestProperty("User-Agent", UA);
        try {
            if (conn.getResponseCode() != 200) throw new IOException("status " + conn.getResponseCode());
            return readAllBytes(conn.getInputStream());
        } finally { conn.disconnect(); }
    }

    private static byte[] readAllBytes(InputStream is) throws IOException {
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) bo.write(buf, 0, n);
            return bo.toByteArray();
        } finally { try { is.close(); } catch (IOException ignored) {} }
    }
}
