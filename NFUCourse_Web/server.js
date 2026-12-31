/* Jn Schedule 网页版：静态资源 + 极简同源转发（登录/解析/缓存全部在浏览器前端完成） */
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = Number(process.env.PORT || 3000);
const PUB = path.join(__dirname, 'public');
const JWXT_ORIGIN = 'https://jwxt.nfu.edu.cn/';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.apk': 'application/vnd.android.package-archive', '.zip': 'application/zip'
};

function mondayOfThisWeek() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const weeks = (n = 20) => Array.from({ length: n }, (_, i) => i + 1);
const COURSES = [
  { title: '高等数学 A(下)', place: '教学楼 A101', teacher: '李明', credit: '4.0',
    sessions: '1-2', time: '周一 1-2 节', weekday: 1, list_weeks: weeks(), list_sessions: [1, 2] },
  { title: '大学英语 (三)', place: '外语楼 305', teacher: '王芳', credit: '3.0',
    sessions: '3-4', time: '周一 3-4 节', weekday: 1, list_weeks: weeks(), list_sessions: [3, 4] },
  { title: '数据结构与算法', place: '实验楼 B202', teacher: '陈刚', credit: '3.5',
    sessions: '6-7', time: '周二 6-7 节', weekday: 2, list_weeks: weeks(), list_sessions: [6, 7] },
  { title: '线性代数', place: '教学楼 C108', teacher: '赵敏', credit: '2.5',
    sessions: '1-2', time: '周三 1-2 节', weekday: 3, list_weeks: weeks(), list_sessions: [1, 2] },
  { title: '计算机组成原理', place: '实验楼 A401', teacher: '刘洋', credit: '3.5',
    sessions: '3-4', time: '周四 3-4 节', weekday: 4, list_weeks: weeks(), list_sessions: [3, 4] },
  { title: '体育 (羽毛球)', place: '体育馆', teacher: '周涛', credit: '1.0',
    sessions: '9-10', time: '周五 9-10 节', weekday: 5, list_weeks: weeks(), list_sessions: [9, 10] }
];

const ANNOUNCEMENTS = [
  { id: 1, icon: '✨', title: 'Jn Schedule',
    content: [{ type: 'text', text: 'Jn自营版本，公益免费，仅内部学习使用哦！' }] }
];

const APP_UPDATE = {
  version: '1.0.10',
  versionCode: 11,
  hotUpdateVersion: '1.0.10',
  minApkVersionCode: 11,
  notes: '针对 vivo OriginOS 等桌面提示「无法添加小部件 / 白屏加载圈」，将桌面「今日课程」挂件精简为单个 TextView 的极简布局（无嵌套、无自定义 drawable/color、无 previewLayout），并新增设置页「挂件状态诊断」与检查更新即时反馈。本次涉及原生组件，1.0.9 及更早版本需下载完整安装包覆盖安装。'
};

function send(res, data, status = 200, type = 'application/json; charset=utf-8') {
  const body = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data), 'utf8');
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Content-Length': body.length
  });
  res.end(body);
}

function isDemoRequest(body) {
  return !body.username || !body.password || body.username === 'demo' || body.password === 'demo';
}

/** 唯一业务转发：仅白名单 jwxt.nfu.edu.cn，原样透传请求与响应，不解析、不存凭据 */
async function relay(target) {
  const u = String((target && target.url) || '');
  if (!u.startsWith(JWXT_ORIGIN)) throw new Error('forbidden target');
  const method = String((target && target.method) || 'GET').toUpperCase();
  const h = Object.assign({}, target.headers || {});
  for (const k of Object.keys(h)) {
    if (/^(host|content-length|accept-encoding|connection)$/i.test(k)) delete h[k];
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const r = await fetch(u, {
      method, headers: h, redirect: 'manual', signal: controller.signal,
      body: method === 'GET' || method === 'HEAD' ? undefined : String(target.body || '')
    });
    const text = await r.text();
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie()
      : (r.headers.get('set-cookie') ? [r.headers.get('set-cookie')] : []);
    return { status: r.status, location: r.headers.get('location') || '', headers: { 'set-cookie': cookies }, body: text };
  } finally { clearTimeout(timer); }
}

function apiRoute(p, body, req) {
  if (p === '/get_config') return { code: 1000, config: {
    SEMESTER_START_DATE: mondayOfThisWeek(), ANNOUNCEMENT_VERSION: 5,
    SCHEDULE_CACHE_VERSION: 2, GRADE_CACHE_VERSION: 1,
    GRADE_DETAIL_CACHE_VERSION: 2, EMPTY_ROOM_CACHE_VERSION: 1
  } };
  if (p === '/get_openid') return { openid: 'local_openid_0001' };
  if (p === '/app_update') {
    const host = req.headers.host || '127.0.0.1:' + PORT;
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const isCloud = proto === 'https' || !/^(127\.0\.0\.1|localhost)(:|$)/i.test(host);
    const origin = isCloud ? 'https://nfucourse-web.app.workbuddy.host' : 'http://' + host;
    const qs = isCloud ? '?sharecode=FSQSAVLVSJ' : '';
    const clientCode = parseInt(body.versionCode, 10) || 0;
    const eligible = clientCode === 0 || clientCode >= APP_UPDATE.minApkVersionCode;
    return {
      code: 1000, platform: 'android', version: APP_UPDATE.version,
      versionCode: APP_UPDATE.versionCode,
      hasUpdate: clientCode > 0 && APP_UPDATE.versionCode > clientCode,
      notes: APP_UPDATE.notes,
      hotUpdateEligible: eligible,
      requiresFullApk: !eligible,
      hotUpdateReason: eligible ? '' : '当前安装包原生版本过低（需 v1.0.10 及以上，含桌面挂件单 TextView 极简兼容修复），热更新无法生效，必须下载完整安装包',
      hotUpdate: {
        version: APP_UPDATE.hotUpdateVersion,
        minApkVersionCode: APP_UPDATE.minApkVersionCode,
        eligible,
        requiredFiles: ['index.html', 'manifest.js', 'bundle.js', 'runtime.js', 'wx-shim.js'],
        url: origin + '/downloads/hotupdate.zip' + qs
      },
      apk: { version: APP_UPDATE.version, versionCode: APP_UPDATE.versionCode, url: origin + '/downloads/JnSchedule.apk' + qs }
    };
  }
  if (p === '/get_announcements') return { code: 1000, data: { announcements: ANNOUNCEMENTS } };
  if (p === '/get_schedule/') return { schedule: { code: 1000, data: { courses: COURSES } } };
  if (p === '/get_grade/') {
    if (isDemoRequest(body)) return { grades: { code: 1000, data: {
      year: body.year || '2025', term: body.term || '2',
      courses: [
        { title: '高等数学 A(下)', grade: 88, grade_point: 3.7, teacher: '李明', nature: '必修', credit: 4.0 },
        { title: '数据结构与算法', grade: 92, grade_point: 4.0, teacher: '陈刚', nature: '专业必修', credit: 3.5 }
      ]
    } } };
    return { grades: { code: 1005, msg: '无' } };
  }
  if (p === '/get_grade_detail/') return { code: 1000, data: { usual: '-', final: '-', total: '-' } };
  if (p === '/get_exam/') return { code: 1000, data: { exams: [
    { title: '数据结构与算法', time: '2026-12-20 09:00-11:00', place: '实验楼 B202', seat: 'A01' }
  ] } };
  if (p === '/get_avg_gpa/') {
    if (isDemoRequest(body)) return { code: 1000, data: {
      avg_gpa: 3.68, total_credits: 82, total_avg_score: 86.4,
      semesters: { '1': 3.72, '2': 3.65, '3': 3.70, '4': 3.61, '5': 3.74 }
    } };
    return { code: 1000, data: { avg_gpa: '0.00', total_credits: 0, total_avg_score: '0.00', semesters: {} } };
  }
  if (p === '/upload_schedule/' || p === '/delete_schedule' || p === '/score/') return { code: 200, msg: 'ok' };
  return { code: 1000, data: {} };
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = decodeURIComponent(parsed.pathname);
  if (req.method === 'OPTIONS') return send(res, {}, 200);

  if (pathname.startsWith('/api/')) {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      let body = Object.assign({}, parsed.query);
      try { if (raw) body = Object.assign(body, JSON.parse(raw)); }
      catch (_) { body = Object.assign(body, Object.fromEntries(new URLSearchParams(raw).entries())); }
      const p = pathname.slice(4);
      if (p === '/relay') {
        return relay(body)
          .then(data => send(res, data))
          .catch(err => send(res, { status: 502, location: '', headers: {}, body: err.message }));
      }
      if (p.startsWith('/remote/')) {
        const raw = p.slice('/remote/'.length);
        let remote = '';
        try {
          const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
          remote = raw.includes('://') ? raw : Buffer.from(b64, 'base64').toString('utf8');
        } catch (_) {}
        if (!/^https?:\/\/(c-ssl\.duitang\.com|s3\.bmp\.ovh)\//i.test(remote)) return send(res, PNG_1X1, 200, 'image/png');
        return fetch(remote, { signal: AbortSignal.timeout(5000) })
          .then(r => r.ok ? Promise.all([r.arrayBuffer(), Promise.resolve(r.headers.get('content-type') || 'image/png')])
            : Promise.reject(new Error('status ' + r.status)))
          .then(([buf, type]) => send(res, Buffer.from(buf), 200, type))
          .catch(() => send(res, PNG_1X1, 200, 'image/png'));
      }
      if (p.startsWith('/uploads/')) {
        return fetch('https://nfu2006.asia' + p, { signal: AbortSignal.timeout(4000) })
          .then(r => r.ok ? Promise.all([r.arrayBuffer(), Promise.resolve(r.headers.get('content-type') || 'image/png')])
            : Promise.reject(new Error('status ' + r.status)))
          .then(([buf, type]) => send(res, Buffer.from(buf), 200, type))
          .catch(() => send(res, PNG_1X1, 200, 'image/png'));
      }
      Promise.resolve(apiRoute(p, body, req))
        .then(data => send(res, data))
        .catch(err => { console.error('[api]', p, err.message); send(res, { code: 1005, msg: '无' }); });
    });
    return;
  }

  let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  let file = path.resolve(PUB, rel);
  if (!file.startsWith(PUB)) return send(res, { error: 'forbidden' }, 403);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUB, 'index.html');
  const ext = path.extname(file).toLowerCase();
  fs.readFile(file, (err, data) => {
    if (err) return send(res, { error: 'not found' }, 404);
    send(res, data, 200, MIME[ext] || 'application/octet-stream');
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Jn Schedule Web running on 0.0.0.0:' + PORT);
});
