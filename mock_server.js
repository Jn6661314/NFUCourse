// 南苑Course 本地模拟后端（零依赖，Node 18+）
// 用法: node mock_server.js [port]
const http = require('http');
const url = require('url');

const PORT = Number(process.argv[2] || 8787);
const HOST = '127.0.0.1';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function mondayOfThisWeek() {
  const d = new Date();
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

function weeks(n = 20) {
  return Array.from({ length: n }, (_, i) => i + 1);
}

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

function send(res, data, status = 200, type = 'application/json; charset=utf-8') {
  const body = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data), 'utf8');
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Content-Length': body.length
  });
  res.end(body);
}

function route(pathname, body) {
  if (pathname === '/get_config') {
    return { code: 1000, config: {
      SEMESTER_START_DATE: mondayOfThisWeek(),
      ANNOUNCEMENT_VERSION: 3,
      SCHEDULE_CACHE_VERSION: 2,
      GRADE_CACHE_VERSION: 1,
      GRADE_DETAIL_CACHE_VERSION: 2,
      EMPTY_ROOM_CACHE_VERSION: 1
    } };
  }
  if (pathname === '/get_openid') return { openid: 'local_openid_0001' };
  if (pathname === '/get_announcements') {
    return { code: 1000, data: { announcements: [
      { id: 1, title: '本地化测试公告', content: '当前运行在本地模拟后端，数据为示例数据。' }
    ] } };
  }
  if (pathname === '/get_schedule/') {
    return { schedule: { code: 1000, data: { courses: COURSES } } };
  }
  if (pathname === '/get_grade/') {
    return { grades: { code: 1000, data: {
      year: body.year || '2025', term: body.term || '2',
      courses: [
        { title: '高等数学 A(下)', grade: 88, grade_point: 3.7, teacher: '李明',
          nature: '必修', credit: 4.0 },
        { title: '数据结构与算法', grade: 92, grade_point: 4.0, teacher: '陈刚',
          nature: '专业必修', credit: 3.5 }
      ]
    } } };
  }
  if (pathname === '/get_grade_detail/') {
    return { code: 1000, data: { usual: 90, final: 87, total: 88 } };
  }
  if (pathname === '/get_exam/') {
    return { code: 1000, data: { exams: [
      { title: '数据结构与算法', time: '2026-12-20 09:00-11:00', place: '实验楼 B202', seat: 'A01' }
    ] } };
  }
  if (pathname === '/get_avg_gpa/') return { code: 1000, data: { avg_gpa: 3.68 } };
  if (pathname === '/upload_schedule/' || pathname === '/delete_schedule' || pathname === '/score/') {
    return { code: 200, msg: 'ok' };
  }
  return { code: 1000, data: {} };
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  if (req.method === 'OPTIONS') return send(res, {}, 200);
  let raw = '';
  req.on('data', chunk => { raw += chunk; });
  req.on('end', () => {
    let body = {};
    try {
      if (parsed.query && Object.keys(parsed.query).length) body = parsed.query;
      if (raw) body = Object.assign(body, JSON.parse(raw));
    } catch (_) {
      body = Object.fromEntries(new URLSearchParams(raw).entries());
    }
    if (pathname.startsWith('/uploads/')) {
      return send(res, PNG_1X1, 200, 'image/png');
    }
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${pathname}`);
    send(res, route(pathname, body));
  });
});

server.listen(PORT, HOST, () => {
  console.log(`南苑Course 本地模拟后端已启动: http://${HOST}:${PORT}`);
});
