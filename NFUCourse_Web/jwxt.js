/* 南苑教务系统（正方 jwglxt）登录与课表抓取模块 */
const crypto = require('crypto');

const BASE = 'https://jwxt.nfu.edu.cn';
const LOGIN_PAGE = BASE + '/jwglxt/xtgl/login_slogin.html';
const PUBLIC_KEY = BASE + '/jwglxt/xtgl/login_getPublicKey.html';
const CHECK_LOGIN = BASE + '/jwglxt/xtgl/login_cxDlxgxx.html';
const KB_INDEX = BASE + '/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151&layout=default';
const KB_QUERY = BASE + '/jwglxt/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151&layout=default';
const SCORE_INDEX = BASE + '/jwglxt/cjcx/cjcx_cxDgXscj.html?gnmkdm=N305005&layout=default';
const SCORE_QUERY = BASE + '/jwglxt/cjcx/cjcx_cxXsgrcj.html?doType=query&gnmkdm=N305005';

const sessions = new Map(); // username -> { cookie, expire }

function extractCookies(res) {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return list.map(s => s.split(';')[0]).filter(Boolean).join('; ');
}
function mergeCookie(oldC, newC) {
  const map = new Map();
  for (const part of (oldC + '; ' + newC).split(';')) {
    const i = part.indexOf('=');
    if (i > 0) map.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return Array.from(map, ([k, v]) => k + '=' + v).join('; ');
}
function headers(cookie, extra) {
  return Object.assign({
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Referer': LOGIN_PAGE,
    'Cookie': cookie || ''
  }, extra || {});
}
function parseHidden(html, name) {
  const re = new RegExp('<input[^>]*name=["\']' + name + '["\'][^>]*>', 'i');
  const tag = html.match(re);
  if (!tag) return '';
  const v = tag[0].match(/value\s*=\s*["']?([^"'\s>]*)/i);
  return v ? v[1] : '';
}
function isLoginHtml(html) {
  return /name=["']yhm["']/i.test(html) && /id=["']mm["']/i.test(html);
}
function parseSelectedOption(html, name) {
  const sel = html.match(new RegExp('<select[^>]*name=["\']' + name + '["\'][\\s\\S]*?</select>', 'i'));
  if (!sel) return '';
  const opt = sel[0].match(/<option[^>]*value=["\']([^"\']+)["\'][^>]*selected/i);
  return opt ? opt[1] : '';
}
function encryptPassword(password, modulus, exponent) {
  const b64url = b => Buffer.from(b, 'base64').toString('base64url');
  const key = crypto.createPublicKey({ key: { kty: 'RSA', n: b64url(modulus), e: b64url(exponent) }, format: 'jwk' });
  return crypto.publicEncrypt(
    { key, padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.from(String(password), 'latin1')
  ).toString('base64');
}

async function login(username, password) {
  if (!username || !password) throw new Error('缺少学号或密码');
  const cached = sessions.get(username);
  if (cached && cached.expire > Date.now()) return cached.cookie;

  // 1. 打开登录页取 csrftoken 与会话 Cookie
  const r1 = await fetch(LOGIN_PAGE + '?time=' + Date.now(), { headers: headers(''), redirect: 'manual' });
  let cookie = extractCookies(r1);
  const html = await r1.text();
  const csrftoken = parseHidden(html, 'csrftoken');
  const mmsfjm = parseHidden(html, 'mmsfjm');
  const dlsfbxyzm = parseHidden(html, 'dlsfbxyzm');
  const mmsrddcshkzfs = parseHidden(html, 'mmsrddcshkzfs');
  if (!csrftoken) throw new Error('未能从教务登录页获取 csrftoken');
  if (dlsfbxyzm === '1') throw new Error('教务系统当前要求图形验证码，暂无法免验证码登录');

  // 2. 获取 RSA 公钥
  let mm = String(password);
  if (mmsfjm === '1') {
    const r2 = await fetch(PUBLIC_KEY + '?time=' + Date.now(), { headers: headers(cookie) });
    cookie = mergeCookie(cookie, extractCookies(r2));
    const pub = await r2.json();
    if (!pub.modulus || !pub.exponent) throw new Error('获取教务 RSA 公钥失败');
    mm = encryptPassword(mm, pub.modulus, pub.exponent);
  }

  // 3. 登录失败次数检查（mmsrddcshkzfs=1 时）
  if (mmsrddcshkzfs === '1') {
    const rc = await fetch(CHECK_LOGIN, {
      method: 'POST', headers: headers(cookie, { 'Content-Type': 'application/x-www-form-urlencoded' }),
      body: new URLSearchParams({ yhm: username }).toString()
    });
    const status = (await rc.text()).trim().replace(/^"|"$/g, '');
    if (status === '0') throw new Error('教务系统用户不存在');
    const parts = status.split('_');
    const fails = Number(parts[0] || 0);
    const last = Number(parts[1] || 0);
    const lock = Number(parseHidden(html, 'dlsbsdsj')) * 60000;
    const yzcskz = Number(parseHidden(html, 'yzcskz'));
    if (yzcskz > 0 && fails >= yzcskz && last + lock > Date.now()) throw new Error('登录失败次数过多，请稍后再试');
  }

  // 4. 提交登录
  const form = new URLSearchParams({
    csrftoken, language: 'zh_CN', yhm: username, mm, hidMm: mm, ydType: ''
  });
  const r3 = await fetch(LOGIN_PAGE, {
    method: 'POST', redirect: 'manual',
    headers: headers(cookie, { 'Content-Type': 'application/x-www-form-urlencoded', 'Origin': BASE }),
    body: form.toString()
  });
  cookie = mergeCookie(cookie, extractCookies(r3));
  const body = await r3.text();
  const loc = r3.headers.get('location') || '';
  const failed = (r3.status !== 302 && (isLoginHtml(body) || /用户名|密码错误|验证码/.test(body.slice(0, 4000)))) ||
    /error|tips|msg=/i.test(loc);
  if (failed) {
    const tip = (body.match(/id=["']tips["'][^>]*>([\s\S]*?)<\//i) || [])[1];
    throw new Error('教务登录失败：' + (tip ? tip.replace(/<[^>]+>/g, '').trim() : '学号或密码错误'));
  }
  sessions.set(username, { cookie, expire: Date.now() + 25 * 60 * 1000 });
  return cookie;
}

function parseWeeks(zcd) {
  const out = new Set();
  const raw = String(zcd || '').replace(/周|第|小节/g, '');
  const oddOnly = /单/.test(zcd);
  const evenOnly = /双/.test(zcd);
  for (const seg of raw.split(/[,，、]/)) {
    const m = seg.match(/(\d+)\s*[-~至]\s*(\d+)/);
    if (m) {
      let a = Number(m[1]), b = Number(m[2]);
      for (let w = Math.min(a, b); w <= Math.max(a, b); w++) {
        if (oddOnly && w % 2 === 0) continue;
        if (evenOnly && w % 2 === 1) continue;
        out.add(w);
      }
    } else {
      const n = Number(seg.match(/\d+/));
      if (n) out.add(n);
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}
function parseSessions(jc) {
  const out = [];
  const raw = String(jc || '').replace(/节|第/g, '');
  for (const seg of raw.split(/[,，、]/)) {
    const m = seg.match(/(\d+)\s*[-~至]\s*(\d+)/);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]);
      for (let s = Math.min(a, b); s <= Math.max(a, b); s++) out.push(s);
    } else {
      const n = Number(seg.match(/\d+/));
      if (n) out.push(n);
    }
  }
  return out;
}
function weekdayNumber(xqj) {
  const s = String(xqj || '').trim();
  if (/^[1-7]$/.test(s)) return Number(s);
  const map = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
  for (const k in map) if (s.includes(k)) return map[k];
  return 0;
}

function currentTerm() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth() + 1;
  if (m >= 9) return { xnm: String(y), xqm: '3' };
  if (m <= 1) return { xnm: String(y - 1), xqm: '3' };
  return { xnm: String(y - 1), xqm: '12' };
}

function convertKbList(list) {
  const cn = ['', '一', '二', '三', '四', '五', '六', '日'];
  return (list || []).map(k => {
    const weekday = weekdayNumber(k.xqj);
    const sessions = parseSessions(k.jc);
    return {
      title: k.kcmc || k.kc_name || '未知课程',
      place: k.cdmc || k.jxcdmc || '未知教室',
      teacher: k.xm || k.jsxm || '未知教师',
      credit: String(k.xf != null ? k.xf : (k.credit || '')),
      sessions: k.jc || '',
      time: '周' + (cn[weekday] || '?') + ' ' + (k.jc || ''),
      weekday,
      list_weeks: parseWeeks(k.zcd),
      list_sessions: sessions
    };
  }).filter(c => c.weekday > 0 && c.list_sessions.length > 0);
}

async function fetchSchedule(username, password, reqXnm, reqXqm) {
  const cookie = await login(username, password);
  // 5. 打开课表查询页确认登录态并获取学期等上下文
  const ri = await fetch(KB_INDEX, { headers: headers(cookie, { 'Referer': LOGIN_PAGE }), redirect: 'manual' });
  const idxHtml = await ri.text();
  if (isLoginHtml(idxHtml) || /login_slogin/.test(ri.url || '')) {
    sessions.delete(username);
    throw new Error('教务会话失效，请重新登录');
  }
  // 6. 学期：显式传入优先（自定义切换），否则从课表页 selected 选项 / 隐藏域 / 日期推算
  const term = currentTerm();
  const xnm = (reqXnm !== undefined && reqXnm !== null && String(reqXnm) !== '')
    ? String(reqXnm) : (parseSelectedOption(idxHtml, 'xnm') || parseHidden(idxHtml, 'xnm') || term.xnm);
  const xqm = (reqXqm !== undefined && reqXqm !== null && String(reqXqm) !== '')
    ? String(reqXqm) : (parseSelectedOption(idxHtml, 'xqm') || parseHidden(idxHtml, 'xqm') || term.xqm);
  const form = new URLSearchParams({
    xnm, xqm, kzlx: 'ck', xsdm: '', kclbdm: '', kclxdm: ''
  });
  const rq = await fetch(KB_QUERY, {
    method: 'POST',
    headers: headers(cookie, {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': KB_INDEX
    }),
    body: form.toString()
  });
  const raw = await rq.text();
  let data;
  try { data = JSON.parse(raw); } catch (_) { data = null; }
  if (!data || typeof data !== 'object') throw new Error('教务课表接口返回格式异常');
  if (isLoginHtml(raw)) {
    sessions.delete(username);
    throw new Error('教务会话失效，请重新登录');
  }
  if (data.xnxqsfkz === 'true') return { code: 1005, msg: '当前学期课表尚未开放查询' };
  const courses = convertKbList(data.kbList || (data.data && data.data.kbList));
  if (!courses.length) return { code: 1005, msg: '当前学期课表为空或格式未识别' };
  return {
    code: 1000,
    data: { courses },
    meta: {
      xnm: (data.xsxx && data.xsxx.XNM) || xnm,
      xqm: (data.xsxx && data.xsxx.XQM) || xqm,
      count: courses.length,
      source: 'jwxt.nfu.edu.cn'
    }
  };
}

function convertScoreItems(items) {
  return (items || []).map(r => ({
    title: r.kcmc || r.kc_name || '',
    grade: r.cj != null && r.cj !== '' ? r.cj : (r.bfzcj1 != null ? r.bfzcj1 : (r.bfzcj || '')),
    grade_point: r.jd != null ? r.jd : (r.xfjd || ''),
    teacher: r.jsxm || '',
    nature: r.kcxzmc || r.kclbmc || '',
    credit: r.xf != null ? r.xf : '',
    jxb_id: r.jxb_id || '',
    year: r.xnm || '',
    term: r.xqm || '',
    exam_nature: r.ksxz || ''
  })).filter(c => c.title);
}

async function fetchScores(username, password, xnm, xqm) {
  const cookie = await login(username, password);
  const ri = await fetch(SCORE_INDEX, { headers: headers(cookie, { 'Referer': LOGIN_PAGE }), redirect: 'manual' });
  const idxHtml = await ri.text();
  if (isLoginHtml(idxHtml) || /login_slogin/.test(ri.url || '')) {
    sessions.delete(username);
    throw new Error('教务会话失效，请重新登录');
  }
  const sel = name => parseSelectedOption(idxHtml, name);
  const qXnm = (xnm !== undefined && xnm !== null && xnm !== '') ? String(xnm) : sel('xnm');
  const qXqm = (xqm !== undefined && xqm !== null && xqm !== '') ? String(xqm) : sel('xqm');
  const form = new URLSearchParams({
    xnm: qXnm, xqm: qXqm, sfzgcj: '', cxbkjgcj: '', kcbj: '', pkey: '',
    '_search': 'false', nd: String(Date.now()),
    'queryModel.showCount': '500', 'queryModel.currentPage': '1',
    'queryModel.sortName': ' ', 'queryModel.sortOrder': 'asc', time: '0'
  });
  const rq = await fetch(SCORE_QUERY, {
    method: 'POST',
    headers: headers(cookie, {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': SCORE_INDEX
    }),
    body: form.toString()
  });
  const raw = await rq.text();
  if (isLoginHtml(raw)) {
    sessions.delete(username);
    throw new Error('教务会话失效，请重新登录');
  }
  let data;
  try { data = JSON.parse(raw); } catch (_) { throw new Error('教务成绩接口返回格式异常'); }
  const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.rows) ? data.rows : []);
  return {
    code: 1000,
    data: { courses: convertScoreItems(items) },
    meta: { xnm: qXnm, xqm: qXqm, count: items.length, total: data.totalResult || 0, source: 'jwxt.nfu.edu.cn' }
  };
}

module.exports = { login, fetchSchedule, fetchScores, encryptPassword, convertKbList, convertScoreItems, parseWeeks, parseSessions, parseSelectedOption };
