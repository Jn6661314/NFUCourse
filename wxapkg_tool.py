"""微信 PC 4.x 缓存 wxapkg 解密与解包工具（离线本地使用）"""
import os
import sys
import glob
import json
import hashlib
import struct
import shutil
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

BASE = r"C:\Users\Jn\AppData\Roaming\Tencent\xwechat\radium\users\2302af641f746de3eba1eb63fdd5c5da\applet"
WORK = r"F:\WorkBuddy\2026-12-31-09-32-02\_work"


def decrypt_wxapkg(data: bytes, appid: str) -> bytes:
    """V1MMWX 复合加密：PBKDF2-SHA1 + AES-256-CBC(前1024B) + XOR(剩余)"""
    if data[:6] != b"V1MMWX":
        return data
    key = hashlib.pbkdf2_hmac("sha1", appid.encode("utf-8"), b"saltiest", 1000, 32)
    dec = Cipher(algorithms.AES(key), modes.CBC(b"the iv: 16 bytes")).decryptor()
    # 明文前 1023 字节走 AES-CBC（补足 1024 字节），从明文第 1023 字节起走 XOR
    head = (dec.update(data[6:1030]) + dec.finalize())[:1023]
    xor_key = ord(appid[-2]) if len(appid) >= 2 else 0x66
    return head + bytes(b ^ xor_key for b in data[1030:])


def unpack_wxapkg(buf: bytes, outdir: str, verbose: bool = False):
    """解析 wxapkg V1 索引并写出所有文件，返回文件列表"""
    if buf[:1] != b"\xbe":
        raise ValueError("not a decrypted wxapkg (0xBE missing)")
    file_count = struct.unpack_from(">I", buf, 14)[0]
    pos = 18
    files = []
    for _ in range(file_count):
        name_len = struct.unpack_from(">I", buf, pos)[0]
        pos += 4
        name = buf[pos:pos + name_len].decode("utf-8", "replace")
        pos += name_len
        off, size = struct.unpack_from(">II", buf, pos)
        pos += 8
        if off + size > len(buf):
            if verbose:
                print("  SKIP out-of-range: %s off=%d size=%d" % (name, off, size))
            continue
        rel = name.lstrip("/")
        dest = os.path.join(outdir, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(buf[off:off + size])
        files.append((rel, size))
    return files


def unpack_app(appid: str, version_dir: str, outdir: str, verbose: bool = False):
    src_dir = os.path.join(BASE, "packages", appid, version_dir)
    os.makedirs(outdir, exist_ok=True)
    all_files = []
    for p in sorted(glob.glob(os.path.join(src_dir, "*.wxapkg"))):
        data = open(p, "rb").read()
        dec = decrypt_wxapkg(data, appid)
        if dec[:1] != b"\xbe":
            print("  BAD:", os.path.basename(p))
            continue
        fs = unpack_wxapkg(dec, outdir, verbose)
        all_files.extend(fs)
        if verbose:
            print("  %s -> %d files" % (os.path.basename(p), len(fs)))
    return all_files


if __name__ == "__main__":
    keyword = "南苑"
    apps = sorted(set(os.path.basename(os.path.dirname(os.path.dirname(p)))
                      for p in glob.glob(os.path.join(BASE, "packages", "wx*", "*", "__APP__.wxapkg"))))
    print("Scanning %d apps for '%s' ..." % (len(apps), keyword))
    for appid in apps:
        vers = sorted(os.listdir(os.path.join(BASE, "packages", appid)))
        for ver in vers:
            pkg = os.path.join(BASE, "packages", appid, ver, "__APP__.wxapkg")
            if not os.path.exists(pkg):
                continue
            outdir = os.path.join(WORK, "scan", appid + "_" + ver)
            os.makedirs(outdir, exist_ok=True)
            try:
                dec = decrypt_wxapkg(open(pkg, "rb").read(), appid)
                files = unpack_wxapkg(dec, outdir)
            except Exception as e:
                print(appid, ver, "ERROR", e)
                continue
            hits = []
            for rel, _ in files:
                if rel.endswith((".js", ".json", ".wxml", ".wxss", ".html")):
                    try:
                        txt = open(os.path.join(outdir, rel), "r", encoding="utf-8", errors="replace").read()
                    except Exception:
                        continue
                    for kw in ("南苑", "Course", "course", "课表", "课程", "教务"):
                        if kw in txt:
                            hits.append("%s:%s" % (rel, kw))
                            break
            cfg = ""
            for cf in ("app-config.json", "app.json"):
                cp = os.path.join(outdir, cf)
                if os.path.exists(cp):
                    cfg = open(cp, "r", encoding="utf-8", errors="replace").read()[:300]
                    break
            print("%-22s ver=%-5s files=%-4d hits=%-3d cfg=%s" % (appid, ver, len(files), len(hits), cfg[:120].replace("\n", " ")))
            if hits:
                print("   HITS:", hits[:10])
