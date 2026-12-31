# -*- coding: utf-8 -*-
"""纯本地 Jn Schedule Android APK 构建脚本：仅依赖 JDK + Android SDK，无需 Gradle/云服务。"""
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AND = ROOT / "NFUCourse_Android"
WEB_PUB = ROOT / "NFUCourse_Web" / "public"
BUILD = AND / "build"
ASSETS = AND / "assets" / "www"

def _first_existing_dir(paths):
    for p in paths:
        if p and p.exists():
            return p
    return None

def _pick_latest(base, prefix):
    if not base or not base.exists():
        return None
    cands = [p for p in base.iterdir() if p.is_dir() and p.name.startswith(prefix)
             and (p.name[len(prefix):][:1].isdigit())]
    def key(p):
        tail = p.name[len(prefix):]
        nums = []
        for part in tail.split("."):
            if part.isdigit():
                nums.append(int(part))
            else:
                break
        return nums
    return max(cands, key=key) if cands else None

JDK = _first_existing_dir([
    Path(os.environ["JAVA_HOME"]) / "bin" if os.environ.get("JAVA_HOME") else None,
    Path(r"C:\Program Files\Microsoft\jdk-17.0.8.7-hotspot\bin"),
    Path("/usr/lib/jvm/java-17-openjdk-amd64/bin"),
])
SDK = _first_existing_dir([
    Path(os.environ["ANDROID_HOME"]) if os.environ.get("ANDROID_HOME") else None,
    Path(os.environ["ANDROID_SDK_ROOT"]) if os.environ.get("ANDROID_SDK_ROOT") else None,
    Path.home() / "AppData" / "Local" / "Android" / "Sdk",
    Path.home() / "Android" / "Sdk",
])
BT = _pick_latest(SDK / "build-tools", "") if SDK else None
PLATFORM = _pick_latest(SDK / "platforms", "android-") if SDK else None
ANDROID_JAR = PLATFORM / "android.jar" if PLATFORM else None
TARGET_SDK = int(PLATFORM.name.split("-")[-1]) if PLATFORM else 35

KEYSTORE = Path(os.environ["JN_KEYSTORE"]) if os.environ.get("JN_KEYSTORE") else AND / "jn-local.jks"
KEY_PASS = os.environ.get("JN_KEY_PASS", "jnschedule2026")
KEY_ALIAS = os.environ.get("JN_KEY_ALIAS", "jnlocal")
OUT_APK = AND / "JnSchedule.apk"

EXE = ".exe" if os.name == "nt" else ""
BIN = BT / "" if BT else Path(".")
def _tool(name):
    return (JDK / (name + EXE)) if JDK else Path(name + EXE)

TOOLS = {
    "java": _tool("java"),
    "keytool": _tool("keytool"),
    "javac": _tool("javac"),
    "aapt2": BIN / ("aapt2" + EXE),
    "aapt": BIN / ("aapt" + EXE),
    "zipalign": BIN / ("zipalign" + EXE),
    "d8": BIN / "lib" / "d8.jar",
    "apksigner": BIN / "lib" / "apksigner.jar",
}


def run(cmd, **kw):
    print("[run]", " ".join(str(c) for c in cmd[:6]))
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode != 0:
        print(r.stdout)
        print(r.stderr)
        raise RuntimeError(f"failed ({r.returncode}): {cmd[0]}")
    if r.stdout.strip():
        print(r.stdout.strip()[-1500:])
    return r


def prepare_assets():
    if ASSETS.exists():
        shutil.rmtree(ASSETS)
    shutil.copytree(WEB_PUB, ASSETS, ignore=shutil.ignore_patterns("downloads"))
    stray = ASSETS / "jwxt-browser.js"
    if stray.exists(): stray.unlink()
    # 去掉云端统计脚本与云端下载引导，纯本地零外链依赖
    idx = ASSETS / "index.html"
    text = idx.read_text(encoding="utf-8")
    text = "\n".join(line for line in text.splitlines()
                     if "workbuddy-analytics" not in line and "cdn.jsdelivr.net" not in line
                     and "jwxt-browser.js" not in line)
    import re
    text = re.sub(r"<script>\s*/\* 轻量、可关闭的安卓本地 APP 下载引导[\s\S]*?</script>", "", text)
    # 注入安卓本地版「检查更新（免重装）」入口：设置页内嵌一行，不悬浮遮挡
    android_entry = """<script>
(function () {
  if (!window.JnNative) return;
  var KEY_UPD = 'jn_update_row';

  // ---- 登录态跨启动持久化 ----
  // 1) 1.0.2+ APK：Java 层固定 127.0.0.1 端口 + SharedPreferences 原生持久化（JnNative.loadState/saveState）
  // 2) 旧版 APK 仅热更新资源时：回退到按 host 共享的 Cookie 分片，尽量保持兼容
  var STATE_KEYS = ['username', 'password', 'schedule', 'scheduleCacheVersion',
    'semesterStartDate', 'remoteConfig', 'userInfo', 'notifications',
    'announcement', 'announcement_cache', 'jnFontScale'];
  var CK_U = 'jn_u', CK_P = 'jn_p', CK_N = 'jn_s_n', CK_S = 'jn_s_';
  var hasNativeState = !!(window.JnNative && window.JnNative.loadState && window.JnNative.saveState);
  function getCookie(name) {
    try {
      var parts = document.cookie.split(';');
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i].trim();
        if (p.indexOf(name + '=') === 0) return decodeURIComponent(p.slice(name.length + 1));
      }
    } catch (e) {}
    return '';
  }
  function setCookie(name, val) {
    try {
      document.cookie = name + '=' + encodeURIComponent(val) + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (e) {}
  }
  function delCookie(name) {
    try { document.cookie = name + '=; path=/; max-age=0'; } catch (e) {}
  }
  function clearCredCookies() {
    delCookie(CK_U); delCookie(CK_P); delCookie(CK_N);
    for (var i = 0; i < 40; i++) delCookie(CK_S + i);
  }
  function currentCred() {
    try {
      return { u: wx.getStorageSync('username') || '', p: wx.getStorageSync('password') || '' };
    } catch (e) { return { u: '', p: '' }; }
  }
  var credSyncTimer = null;
  function saveNativeState() {
    if (!hasNativeState) return;
    try {
      var o = {};
      STATE_KEYS.forEach(function (k) {
        var v = wx.getStorageSync(k);
        if (v !== '' && v !== null && v !== undefined) o[k] = v;
      });
      window.JnNative.saveState(JSON.stringify(o));
    } catch (e) {}
  }
  function saveStateToCookie() {
    var u = wx.getStorageSync('username') || '', p = wx.getStorageSync('password') || '';
    var s = wx.getStorageSync('schedule') || '';
    if (!u || !p || u === 'demo' || p === 'demo') { clearCredCookies(); return; }
    setCookie(CK_U, u);
    setCookie(CK_P, p);
    var str = typeof s === 'string' ? s : JSON.stringify(s);
    var pieces = [], buf = '', sz = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i), cl = encodeURIComponent(ch).length;
      if (sz + cl > 1800) { pieces.push(buf); buf = ch; sz = cl; }
      else { buf += ch; sz += cl; }
    }
    if (buf) pieces.push(buf);
    if (pieces.length > 40) pieces = pieces.slice(0, 40);
    for (var j = 0; j < pieces.length; j++) setCookie(CK_S + j, pieces[j]);
    setCookie(CK_N, String(pieces.length));
  }
  function scheduleCredSync() {
    saveNativeState();
    if (credSyncTimer) clearTimeout(credSyncTimer);
    credSyncTimer = setTimeout(saveStateToCookie, 80);
  }
  function restoreState() {
    var st = {};
    if (hasNativeState) {
      try { st = JSON.parse(window.JnNative.loadState() || '{}') || {}; } catch (e) { st = {}; }
    }
    // 公告已读标记独立于登录凭据恢复，避免凭据异常时重复弹窗
    if (st.announcement !== undefined && st.announcement !== null && st.announcement !== '') {
      try { wx.setStorageSync('announcement', st.announcement); } catch (e) {}
    }
    var u = st.username || getCookie(CK_U), p = st.password || getCookie(CK_P);
    if (!u || !p) return;
    var n = parseInt(getCookie(CK_N) || '0', 10), cs = '';
    for (var i = 0; i < n && i < 40; i++) cs += getCookie(CK_S + i);
    var s = st.schedule || cs;
    try {
      var lu = wx.getStorageSync('username') || '', lp = wx.getStorageSync('password') || '';
      var ls = wx.getStorageSync('schedule') || '';
      if (lu !== u || lp !== p || (s && String(ls) !== s)) {
        if (lu === 'demo') {
          ['scheduleCacheVersion', 'scheduleUploaded', 'scoreList', 'gradeCache']
            .forEach(function (k) { wx.removeStorageSync(k); });
        }
        wx.setStorageSync('username', u);
        wx.setStorageSync('password', p);
        if (s) wx.setStorageSync('schedule', s);
      }
      STATE_KEYS.forEach(function (k) {
        if (st[k] !== undefined && st[k] !== null && st[k] !== '') {
          if (String(wx.getStorageSync(k) || '') !== String(st[k])) wx.setStorageSync(k, st[k]);
        }
      });
    } catch (e) {}
  }
  restoreState();
  // 老用户迁移：此前公告已读标记未随原生状态持久化，而公告内容（版本 5）未变更，
  // 升级后不再重复弹窗；新用户（无登录凭据）保持首次打开弹一次。
  try {
    var cu = wx.getStorageSync('username') || '';
    if (cu && cu !== 'demo') {
      var seen = Number(wx.getStorageSync('announcement')) || 0;
      if (seen < 5) wx.setStorageSync('announcement', 5);
    }
  } catch (e) {}

  function syncReminders() {
    try {
      var s = wx.getStorageSync('schedule');
      var start = wx.getStorageSync('semesterStartDate');
      if (!start) {
        var cfg = wx.getStorageSync('remoteConfig') || {};
        start = cfg.SEMESTER_START_DATE || '';
      }
      // schedule 在部分版本已以 JSON 字符串落盘；若直接 JSON.stringify 会造成双重编码，
      // 导致 Java 侧 new JSONObject 解析失败、挂件永远显示「今天没有课」。
      if (typeof s !== 'string') s = s ? JSON.stringify(s) : '';
      else {
        var guard = 0;
        while (s.charAt(0) === '"' && guard++ < 3) {
          try { var parsed = JSON.parse(s); if (typeof parsed !== 'string') break; s = parsed; }
          catch (_) { break; }
        }
        if (typeof s !== 'string') s = JSON.stringify(s);
      }
      window.JnNative.syncReminders(s || '', start || '');
      if (window.JnNative.refreshWidget) window.JnNative.refreshWidget();
    } catch (e) {}
  }
  var origSet = wx.setStorageSync;
  wx.setStorageSync = function (k, v) {
    var r = origSet.apply(wx, arguments);
    if (STATE_KEYS.indexOf(k) >= 0) scheduleCredSync();
    if (k === 'schedule' || k === 'semesterStartDate' || k === 'remoteConfig') setTimeout(syncReminders, 120);
    return r;
  };
  var origRemove = wx.removeStorageSync;
  wx.removeStorageSync = function (k) {
    var r = origRemove.apply(wx, arguments);
    if (STATE_KEYS.indexOf(k) >= 0) scheduleCredSync();
    return r;
  };
  var origClear = wx.clearStorageSync;
  wx.clearStorageSync = function () {
    var r = origClear.apply(wx, arguments);
    clearCredCookies();
    if (hasNativeState) { try { window.JnNative.saveState('{}'); } catch (e) {} }
    return r;
  };
  saveNativeState();
  setTimeout(syncReminders, 600);
  window.addEventListener('hashchange', function () { setTimeout(syncReminders, 200); });

  // 有持久化凭据时自动完成登录，无需每次进入手动点登录
  var autoLoginTried = false;
  function tryAutoLogin() {
    if (autoLoginTried) return;
    var c = currentCred();
    if (!c.u || !c.p || c.u === 'demo' || c.p === 'demo') return;
    var hash = location.hash || '';
    if (hash && hash.indexOf('#/pages/login/login') !== 0) return;
    var btn = document.querySelector('#mp-view .login-btn');
    if (!btn || btn.disabled) return;
    autoLoginTried = true;
    setTimeout(function () { btn.click(); }, 100);
  }
  var autoLoginTicks = 0;
  var autoLoginTimer = setInterval(function () {
    autoLoginTicks++;
    tryAutoLogin();
    if (autoLoginTicks > 60 || autoLoginTried) clearInterval(autoLoginTimer);
  }, 200);
  window.addEventListener('hashchange', function () { setTimeout(tryAutoLogin, 200); });

  function makeRow(id, icon, label, rightHtml, onClick) {
    var row = document.createElement('div');
    row.id = id;
    row.className = 'setting-item clickable';
    row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #f5edf2;cursor:pointer';
    row.innerHTML = '<span style="font-size:18px">' + icon + '</span><span class="text" style="flex:1;font-size:15px">'
      + label + '</span>' + rightHtml + '<span class="arrow">›</span>';
    row.addEventListener('click', onClick);
    return row;
  }
  function ensure() {
    var list = document.querySelector('.settings-list');
    if (!list) return;
    var oldRem = list.querySelector('#jn_reminder_row');
    if (oldRem) oldRem.remove();
    if (!list.querySelector('#' + KEY_UPD)) {
      var upd = makeRow(KEY_UPD, '⬆️', '检查更新（免重装）',
        '<span id="jn_upd_ver" style="font-size:11px;color:#b99aab">v' + (window.JnNative.getVersion ? window.JnNative.getVersion() : '1.0.12') + '</span>',
        function () {
          if (window.JnNative.checkUpdate) window.JnNative.checkUpdate();
          else alert('当前不是安卓原生 APP，无法检查更新');
        });
      list.appendChild(upd);
    }
    var updVer = list.querySelector('#jn_upd_ver');
    if (updVer && window.JnNative.getVersion) updVer.textContent = 'v' + window.JnNative.getVersion();
    if (!list.querySelector('#jn_widget_row')) {
      var widget = makeRow('jn_widget_row', '📅', '添加桌面挂件（今日课程）',
        '<span id="jn_widget_status" style="font-size:11px;color:#b99aab">超迷你/标准/大尺寸</span>',
        function () {
          if (window.JnNative.requestAddWidget) window.JnNative.requestAddWidget();
          else alert('当前不是安卓原生 APP，无法添加桌面挂件');
        });
      list.appendChild(widget);
    }
    if (!list.querySelector('#jn_diag_row')) {
      var diag = makeRow('jn_diag_row', '🔍', '挂件状态诊断',
        '<span style="font-size:11px;color:#b99aab">今日·明日课程</span>',
        function () {
          if (window.JnNative.showWidgetDiagnostics) {
            window.JnNative.showWidgetDiagnostics();
            return;
          }
          var d = {};
          try { d = JSON.parse(window.JnNative.widgetDiagnostics() || '{}'); } catch (e) {}
          alert('版本：' + (d.version || '未知') + '（versionCode ' + d.versionCode + '）\\n'
            + '桌面挂件数：' + d.widgetCount + '\\n'
            + '原生课表：' + (d.hasSchedule ? ('已同步 ' + d.scheduleLength + ' 字符') : '未同步') + '\\n'
            + '开学日期：' + (d.startDate || '未设置') + '\\n\\n'
            + '桌面挂件为纯本地显示，不发起网络请求；添加与刷新均在本机完成。');
        });
      list.appendChild(diag);
    }
    var wst = list.querySelector('#jn_widget_status');
    if (wst && window.JnNative.widgetDiagnostics) {
      try {
        var wd = JSON.parse(window.JnNative.widgetDiagnostics() || '{}');
        wst.textContent = 'v' + (wd.version || '?') + '｜已添加 ' + wd.widgetCount + ' 个';
      } catch (e) {}
    }
  }
  setInterval(ensure, 400);
  window.addEventListener('hashchange', function () { setTimeout(ensure, 120); });
})();
</script>"""
    # 必须在 bundle.js 之前恢复登录态，否则 app.js 启动校验会因缓存缺失清掉凭据
    anchor = '<script src="/runtime.js"></script>'
    text = text.replace(anchor, android_entry + "\n" + anchor, 1)
    idx.write_text(text, encoding="utf-8")
    # 仅在本地源图标存在时重新生成；仓库内已内置 ic_launcher.png
    logo_src = ROOT / "_work" / "logo2.png"
    if logo_src.exists():
        try:
            from PIL import Image
            src = Image.open(logo_src).convert("RGBA")
            bg = Image.new("RGBA", (512, 512), (255, 255, 255, 255))
            src.thumbnail((470, 470), Image.LANCZOS)
            bg.paste(src, ((512 - src.width) // 2, (512 - src.height) // 2), src)
            icon = AND / "res" / "mipmap-xxhdpi" / "ic_launcher.png"
            bg.convert("RGB").resize((192, 192), Image.LANCZOS).save(icon)
        except Exception as e:
            print("[warn] icon:", e)
    print("[assets] ready:", len(list(ASSETS.rglob("*"))), "entries")


def ensure_keystore():
    if KEYSTORE.exists():
        return
    run([TOOLS["keytool"], "-genkeypair", "-v", "-keystore", KEYSTORE,
         "-alias", KEY_ALIAS, "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
         "-storepass", KEY_PASS, "-keypass", KEY_PASS,
         "-dname", "CN=Jn Schedule, OU=Local, O=Jn, L=Zhongshan, ST=Guangdong, C=CN"])


def main():
    for k, p in TOOLS.items():
        if not p.exists():
            raise SystemExit(f"missing tool {k}: {p}")
    if not ANDROID_JAR or not ANDROID_JAR.exists():
        raise SystemExit("missing android.jar: set ANDROID_HOME to your Android SDK")

    BUILD.mkdir(exist_ok=True)
    prepare_assets()
    ensure_keystore()

    res_zip = BUILD / "res.zip"
    base_apk = BUILD / "base.apk"
    aligned = BUILD / "aligned.apk"
    classes = BUILD / "classes"
    dex_dir = BUILD / "dex"
    gen_dir = BUILD / "gen"

    for p in (res_zip, base_apk, aligned):
        if p.exists(): p.unlink()
    for d in (classes, dex_dir, gen_dir):
        if d.exists(): shutil.rmtree(d)
        d.mkdir(parents=True)

    run([TOOLS["aapt2"], "compile", "--dir", AND / "res", "-o", res_zip])
    run([TOOLS["aapt2"], "link", "-o", base_apk, "-I", ANDROID_JAR,
         "--manifest", AND / "AndroidManifest.xml", "-R", res_zip,
         "--auto-add-overlay", "-A", AND / "assets",
         "--java", gen_dir,
         "--min-sdk-version", "24", "--target-sdk-version", str(TARGET_SDK)])

    srcs = sorted((AND / "src" / "com" / "jn" / "schedule").glob("*.java")) + sorted(gen_dir.rglob("R.java"))
    run([TOOLS["javac"], "-source", "8", "-target", "8", "-encoding", "UTF-8",
         "-bootclasspath", ANDROID_JAR, "-d", classes] + srcs)

    class_files = sorted(classes.rglob("*.class"))
    run([TOOLS["java"], "-cp", TOOLS["d8"], "com.android.tools.r8.D8",
         "--min-api", "24", "--lib", ANDROID_JAR, "--output", dex_dir] + class_files)

    dex = dex_dir / "classes.dex"
    if not dex.exists():
        raise SystemExit("d8 did not produce classes.dex")
    with zipfile.ZipFile(base_apk, "a", zipfile.ZIP_DEFLATED) as z:
        z.write(dex, "classes.dex")

    run([TOOLS["zipalign"], "-f", "-p", "4", base_apk, aligned])
    # 固定 APK 内所有条目的时间戳，保证相同源码重建得到相同的 APK SHA-256
    normalized = BUILD / "normalized.apk"
    with zipfile.ZipFile(aligned, "r") as zin, zipfile.ZipFile(normalized, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info)
            ni = zipfile.ZipInfo(info.filename, date_time=(1980, 1, 1, 0, 0, 0))
            ni.compress_type = info.compress_type
            ni.external_attr = info.external_attr
            ni.create_system = info.create_system
            ni.flag_bits = info.flag_bits & ~0x0008
            ni.extra = b""
            zout.writestr(ni, data)
    run([TOOLS["zipalign"], "-f", "-p", "4", normalized, aligned])
    if OUT_APK.exists(): OUT_APK.unlink()
    run([TOOLS["java"], "-cp", TOOLS["apksigner"], "com.android.apksigner.ApkSignerTool",
         "sign", "--ks", KEYSTORE, "--ks-key-alias", KEY_ALIAS,
         "--ks-pass", "pass:" + KEY_PASS, "--key-pass", "pass:" + KEY_PASS,
         "--v1-signing-enabled", "true", "--v2-signing-enabled", "true",
         "--out", OUT_APK, aligned])

    run([TOOLS["java"], "-cp", TOOLS["apksigner"], "com.android.apksigner.ApkSignerTool",
         "verify", "--verbose", "--print-certs", OUT_APK])
    run([TOOLS["aapt"], "dump", "badging", OUT_APK])
    print("[done]", OUT_APK, OUT_APK.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
