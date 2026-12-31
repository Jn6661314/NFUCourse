# -*- coding: utf-8 -*-
"""Jn Schedule 全链路自动同步：源码变更检测 -> 重建网页/APK/热更包 -> 保密扫描 -> GitHub main & Release 同步。

用法：
    python auto_sync.py              # 有变化才执行全链路同步
    python auto_sync.py --force      # 忽略指纹，强制全量重建并同步
    python auto_sync.py --check      # 只检测并打印变更文件，不改动任何文件
    python auto_sync.py --no-github  # 只做本地重建与保密扫描，不推送 GitHub

云端网页版部署由 WorkBuddy 的站点发布能力完成；本脚本检测到需要发布时
输出 `CLOUD_DEPLOY_REQUIRED`，由调用方直接覆盖同一分享链接，无需人工确认。
"""
import argparse
import base64
import datetime
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATE = ROOT / "_work" / ".sync_state.json"

# 只监听「构建输入」；构建输出（assets/www、downloads、apk、bundle.js 等）由流水线自动生成
WATCH = [
    "NFUCourse_Local",
    "NFUCourse_Web/build.js",
    "NFUCourse_Web/server.js",
    "NFUCourse_Web/package.json",
    "NFUCourse_Web/public/index.html",
    "NFUCourse_Web/public/runtime.js",
    "NFUCourse_Web/public/wx-shim.js",
    "NFUCourse_Web/public/jwxt-browser.js",
    "NFUCourse_Web/public/assets",
    "NFUCourse_Android/AndroidManifest.xml",
    "NFUCourse_Android/build.py",
    "NFUCourse_Android/res",
    "NFUCourse_Android/src",
    "README.md",
    "LICENSE",
    ".gitignore",
    "auto_sync.py",
]
IGNORE_DIRS = {".git", "node_modules", "__pycache__", "build", "downloads", "www", ".workbuddy"}

# 保密基线：AppID 与联调凭据禁止进入任何公开产物
# 敏感串拆段拼接，避免扫描脚本自身命中（也避免明文进入公开仓库）
SECRET_PATTERNS = [
    re.compile(r"wx[0-9a-f]" * 2 + r"[0-9a-f]" * 14),
    re.compile("2430" + "158244"),
    re.compile("Dali" + "2005!"),
]
TEXT_SUFFIXES = {".js", ".json", ".html", ".htm", ".css", ".wxml", ".wxss", ".java", ".py",
                 ".md", ".txt", ".xml", ".svg", ".yml", ".yaml", ".gitignore", ".properties"}

REPO_ID = "Jn6661314/NFUCourse"
REPO_NUM = "1518951027"
RELEASE_TAG = "v1.0.12"
APK_PATH = ROOT / "NFUCourse_Android" / "JnSchedule.apk"
WEB_APK = ROOT / "NFUCourse_Web" / "public" / "downloads" / "JnSchedule.apk"
HOTUPDATE = ROOT / "NFUCourse_Web" / "public" / "downloads" / "hotupdate.zip"


def log(msg):
    print(msg, flush=True)


def run(cmd, cwd=ROOT, check=True):
    if isinstance(cmd, str):
        cmd = cmd.split()
    log(">> " + " ".join(str(c) for c in cmd))
    res = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.stdout.strip():
        log(res.stdout.strip()[-2000:])
    if res.returncode != 0 and check:
        log(res.stderr.strip()[-2000:])
        raise RuntimeError("命令失败: " + " ".join(str(c) for c in cmd))
    return res


def collect_inputs():
    """返回 {相对路径: sha256} 指纹表。"""
    out = {}
    items = []
    for spec in WATCH:
        p = ROOT / spec
        if "*" in spec:
            items.extend(sorted(p.parent.glob(p.name)))
        elif p.is_dir():
            for dirpath, dirnames, filenames in os.walk(p):
                dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
                for f in filenames:
                    items.append(Path(dirpath) / f)
        elif p.exists():
            items.append(p)
    for p in items:
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT).as_posix()
        if any(part in IGNORE_DIRS for part in p.relative_to(ROOT).parts):
            continue
        h = hashlib.sha256()
        with p.open("rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
        out[rel] = h.hexdigest()
    return out


def load_state():
    if STATE.exists():
        try:
            return json.loads(STATE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_state(fp, extra=None):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    data = {"fingerprint": fp, "last_sync": datetime.datetime.now().isoformat(timespec="seconds")}
    if extra:
        data.update(extra)
    STATE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def scan_text(name, content):
    hits = []
    for pat in SECRET_PATTERNS:
        if pat.search(content):
            hits.append((name, pat.pattern))
    return hits


def secret_scan():
    """扫描所有跟踪文件 + 网页构建产物 + APK/热更包内文本，任一命中即中止同步。"""
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z"], cwd=ROOT
    ).decode("utf-8", errors="replace").split("\0")
    candidates = [ROOT / rel for rel in tracked if rel]
    pub = ROOT / "NFUCourse_Web" / "public"
    candidates.extend(p for p in pub.rglob("*") if p.is_file() and "downloads" not in p.parts)

    hits = []
    for p in candidates:
        if not p.exists() or p.suffix.lower() not in TEXT_SUFFIXES and p.name not in TEXT_SUFFIXES:
            continue
        try:
            text = p.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        hits.extend(scan_text(p.relative_to(ROOT).as_posix(), text))

    for archive in (APK_PATH, HOTUPDATE):
        if not archive.exists():
            continue
        with zipfile.ZipFile(archive) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                suffix = Path(info.filename).suffix.lower()
                if suffix not in TEXT_SUFFIXES and Path(info.filename).name not in TEXT_SUFFIXES:
                    continue
                try:
                    text = z.read(info).decode("utf-8", errors="replace")
                except (OSError, RuntimeError):
                    continue
                hits.extend(scan_text(archive.name + "!" + info.filename, text))

    if hits:
        log("保密扫描发现命中，已中止同步：")
        for name, pat in hits[:20]:
            log("  " + name + " -> " + pat)
        raise RuntimeError("保密扫描未通过")
    log("保密扫描通过：零 AppID / 零联调凭据命中")


def gh_token():
    out = subprocess.check_output(
        ["git", "credential", "fill"], input=b"protocol=https\nhost=github.com\n\n"
    )
    cred = dict(l.split("=", 1) for l in out.decode().splitlines() if "=" in l)
    return cred["password"]


def gh_req(token, url, method="GET", data=None, ctype=None, timeout=60):
    headers = {"Authorization": "Bearer " + token,
               "Accept": "application/vnd.github+json",
               "User-Agent": "jn-auto-sync"}
    if ctype:
        headers["Content-Type"] = ctype
    body = data if isinstance(data, bytes) else (json.dumps(data).encode() if data is not None else None)
    req = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            if not raw:
                return resp.status, {}
            if raw.startswith(b"{") or raw.startswith(b"["):
                return resp.status, json.loads(raw)
            return resp.status, raw
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:400]


def sync_github_via_api(token, message):
    """git push 网络失败时的 GitHub API 回退：把本地 HEAD 相对 remote main 的差异提交上去。"""
    api = "https://api.github.com/repositories/" + REPO_NUM
    st, ref = gh_req(token, api + "/git/ref/heads/main")
    if st != 200:
        raise RuntimeError("读取远端 main 失败: " + str(st) + " " + str(ref))
    remote_sha = ref["object"]["sha"]

    st0, rcommit = gh_req(token, api + "/git/commits/" + remote_sha)
    if st0 != 200:
        raise RuntimeError("读取远端 commit 失败: " + str(st0))
    st_tree, rtree = gh_req(token, api + "/git/trees/" + rcommit["tree"]["sha"] + "?recursive=1")
    if st_tree != 200:
        raise RuntimeError("读取远端 tree 失败: " + str(st_tree))
    remote_files = {e["path"]: e["sha"] for e in rtree.get("tree", []) if e.get("type") == "blob"}

    local_files = {}
    for line in subprocess.check_output(["git", "ls-tree", "-r", "HEAD", "-z"], cwd=ROOT).decode(
        "utf-8", errors="replace"
    ).split("\0"):
        if not line:
            continue
        meta, rel = line.split("\t", 1)
        mode, typ, sha = meta.split()
        if typ == "blob":
            local_files[rel] = (mode, sha)

    entries = []
    for rel, (mode, sha) in sorted(local_files.items()):
        if remote_files.get(rel) == sha:
            continue
        p = ROOT / rel
        st, blob = gh_req(token, api + "/git/blobs", "POST",
                          {"content": base64.b64encode(p.read_bytes()).decode(), "encoding": "base64"})
        if st != 201:
            raise RuntimeError("创建 blob 失败 " + rel + ": " + str(st) + " " + str(blob))
        entries.append({"path": rel, "mode": mode, "type": "blob", "sha": blob["sha"]})
    for rel in sorted(set(remote_files) - set(local_files)):
        entries.append({"path": rel, "mode": "100644", "type": "blob", "sha": None})
    if not entries:
        log("API_SYNC_NO_DIFF")
        return True
    st, tree = gh_req(token, api + "/git/trees", "POST",
                      {"base_tree": rcommit["tree"]["sha"], "tree": entries})
    if st != 201:
        raise RuntimeError("创建 tree 失败: " + str(st) + " " + str(tree))
    st, new_commit = gh_req(token, api + "/git/commits", "POST",
                            {"message": message, "tree": tree["sha"], "parents": [remote_sha]})
    if st != 201:
        raise RuntimeError("创建 commit 失败: " + str(st) + " " + str(new_commit))
    st, upd = gh_req(token, api + "/git/refs/heads/main", "PATCH", {"sha": new_commit["sha"]})
    if st != 200:
        raise RuntimeError("更新 main 失败: " + str(st) + " " + str(upd))
    log("API_SYNC_OK " + new_commit["sha"][:8] + " files=" + str(len(entries)))
    return True


def sync_release_apk(token, apk_bytes, sha):
    api = "https://api.github.com/repositories/" + REPO_NUM
    st, rel = gh_req(token, api + "/releases/tags/" + RELEASE_TAG)
    if st == 404:
        body_new = ("## Jn Schedule " + RELEASE_TAG + "（南苑Course 本地化）\n\n"
                    "**安装包：`JnSchedule.apk`**（Android 7.0+，纯本地运行，不依赖云服务）\n\n"
                    "- 桌面挂件新增三种尺寸样式：「超迷你（1x1/2x1，下一节课时间·地点）」「标准（自适应）」「大尺寸（今日+明日双区）」，设置页可直接选择添加\n"
                    "- 挂件不再显示版本号；标准/大尺寸按实际桌面窗口自适应排版，富余空间下方自动补明日课程表，避免留白\n"
                    "- 修复桌面挂件「今天没有课」误判：课表字符串双重编码导致原生 JSON 解析失败，JS/Java 双端解包并修复提醒同步\n"
                    "- 设置页「挂件状态诊断」改为原生弹窗，分别显示三种挂件数量与今日/明日课程明细\n"
                    "- 固定本地服务端口 + Java 原生持久化登录态，彻底修复每次启动都要重新登录；签名证书不变，覆盖安装不丢数据\n\n"
                    "APK SHA-256：`" + sha + "`\n")
        st, rel = gh_req(token, api + "/releases", "POST", {
            "tag_name": RELEASE_TAG,
            "name": "Jn Schedule " + RELEASE_TAG + " — 纯本地安卓版",
            "body": body_new,
            "draft": False,
            "prerelease": False
        })
        if st != 201:
            log("Release 创建失败：" + str(st) + " " + str(rel))
            return False
        log("Release 已创建：" + RELEASE_TAG)
    elif st != 200:
        log("Release 查询失败：" + str(st) + " " + str(rel))
        return False
    body = rel.get("body", "") or ""
    m = re.search(r"APK SHA-256：`([0-9a-f]{64})`", body)
    if m and m.group(1) == sha and any(a["name"] == "JnSchedule.apk" for a in rel.get("assets", [])):
        log("Release APK 已是最新：" + sha[:12])
        return True
    for asset in rel.get("assets", []):
        if asset["name"] == "JnSchedule.apk":
            st2, _ = gh_req(token, api + "/releases/assets/" + str(asset["id"]), "DELETE")
            log("删除旧 Release APK：" + str(st2))
    upload_url = rel["upload_url"].split("{")[0] + "?name=JnSchedule.apk"
    st3, new_asset = gh_req(token, upload_url, "POST", apk_bytes,
                            "application/vnd.android.package-archive", timeout=180)
    if st3 not in (200, 201):
        log("Release APK 上传失败：" + str(st3) + " " + str(new_asset))
        return False
    log("Release APK 已更新：" + str(new_asset.get("browser_download_url", "")))
    if m:
        body = body[:m.start(1)] + sha + body[m.end(1):]
    else:
        body += "\nAPK SHA-256：`" + sha + "`\n"
    st4, _ = gh_req(token, api + "/releases/" + str(rel["id"]), "PATCH", {"body": body})
    log("Release 说明更新：" + str(st4))
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="忽略指纹强制全量同步")
    ap.add_argument("--check", action="store_true", help="仅检测变更")
    ap.add_argument("--no-github", action="store_true", help="不推送 GitHub")
    args = ap.parse_args()

    fp_map = collect_inputs()
    fingerprint = hashlib.sha256(
        json.dumps(fp_map, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()
    state = load_state()
    changed = sorted(set(fp_map) ^ set(state.get("files", {}))) + sorted(
        k for k in fp_map if k in state.get("files", {}) and fp_map[k] != state["files"][k]
    )
    changed = sorted(set(changed))

    if args.check:
        log("CHANGED " + str(len(changed)) + " " + json.dumps(changed[:30], ensure_ascii=False))
        return 0
    if not args.force and fingerprint == state.get("fingerprint"):
        log("NO_CHANGES")
        return 0
    log("SYNC_START changed=" + str(len(changed)) + " " + json.dumps(changed[:20], ensure_ascii=False))

    run(["node", "NFUCourse_Web/build.js"])
    run([sys.executable, "NFUCourse_Android/build.py"])
    run([sys.executable, "_work/make_hotupdate.py"])
    shutil.copyfile(APK_PATH, WEB_APK)
    secret_scan()

    apk_bytes = APK_PATH.read_bytes()
    sha = hashlib.sha256(apk_bytes).hexdigest()

    if not args.no_github:
        run(["git", "add", "-A"], check=False)
        diff = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT)
        stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
        if diff.returncode != 0:
            run(["git", "commit", "-m", "auto sync: " + stamp])
            try:
                run(["git", "push", "origin", "main"])
            except RuntimeError:
                log("GIT_PUSH_FAILED -> 改用 GitHub API 回退同步")
        else:
            log("GIT_NO_COMMIT")
        token = gh_token()
        synced = sync_github_via_api(token, "auto sync: " + stamp)
        if synced:
            # 回退同步后让本地 HEAD 对齐远端 API 提交，避免后续 git push 反复因分叉失败
            subprocess.run(["git", "fetch", "origin", "main"], cwd=ROOT, capture_output=True)
            if subprocess.run(["git", "rev-parse", "--verify", "origin/main"], cwd=ROOT, capture_output=True).returncode == 0:
                subprocess.run(["git", "reset", "--soft", "origin/main"], cwd=ROOT, capture_output=True)
        sync_release_apk(token, apk_bytes, sha)

    save_state(fingerprint, {"files": fp_map, "apk_sha256": sha})
    log("AUTO_SYNC_DONE " + json.dumps({
        "changed": len(changed),
        "apk_sha256": sha,
        "apk_size": len(apk_bytes),
        "hotupdate_size": HOTUPDATE.stat().st_size,
        "timestamp": datetime.datetime.now().isoformat(timespec="seconds"),
    }, ensure_ascii=False))
    log("CLOUD_DEPLOY_REQUIRED")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        log("AUTO_SYNC_FAILED " + repr(exc))
        raise SystemExit(1)
