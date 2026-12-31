"""把还原出的 NFUCourse 小程序生成本地化副本（后端指向本机 mock 服务）"""
import os
import sys
import shutil
import argparse

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "NFUCourse")
DEFAULT_OUT = os.path.join(ROOT, "NFUCourse_Local")
TEXT_EXTS = (".js", ".json", ".wxml", ".wxss", ".html", ".svg", ".css", ".txt")
REMOTE_HOSTS = ("https://nfu2006.asia", "http://nfu2006.asia")


def localize(src: str, dst: str, api: str, force: bool = False):
    if not os.path.isdir(src):
        raise FileNotFoundError("源码目录不存在: " + src)
    if os.path.abspath(src) == os.path.abspath(dst):
        raise ValueError("输出目录不能与源码目录相同")
    if os.path.exists(dst) and not force:
        # 覆盖式复制，不删除用户可能新增的文件
        pass
    shutil.copytree(src, dst, dirs_exist_ok=True)
    changed = []
    for base, _, names in os.walk(dst):
        for name in names:
            if not name.lower().endswith(TEXT_EXTS):
                continue
            path = os.path.join(base, name)
            try:
                with open(path, "r", encoding="utf-8") as f:
                    text = f.read()
            except (UnicodeDecodeError, OSError):
                continue
            new = text
            for host in REMOTE_HOSTS:
                new = new.replace(host, api)
            if new != text:
                with open(path, "w", encoding="utf-8", newline="") as f:
                    f.write(new)
                changed.append(os.path.relpath(path, dst))
    return changed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--api", default="http://127.0.0.1:8787")
    ap.add_argument("--restore", action="store_true", help="把本地化副本还原回线上域名")
    args = ap.parse_args()
    api = args.api
    if args.restore:
        api = "https://nfu2006.asia"
    changed = localize(args.src, args.out, api)
    print("输出目录:", args.out)
    print("API 地址:", api)
    print("替换文件数:", len(changed))
    for p in changed[:30]:
        print("  ", p)


if __name__ == "__main__":
    main()
