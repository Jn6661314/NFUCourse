/* 网页端前端直连教务：登录 / RSA / 课表与成绩解析全部在浏览器完成，云端仅做极简同源转发 */
(function () {
  const BASE = 'https://jwxt.nfu.edu.cn';
  const LOGIN_PAGE = BASE + '/jwglxt/xtgl/login_slogin.html';
  const PUBLIC_KEY = BASE + '/jwglxt/xtgl/login_getPublicKey.html';
  const CHECK_LOGIN = BASE + '/jwglxt/xtgl/login_cxDlxgxx.html';
  const KB_INDEX = BASE + '/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151&layout=default';
  const KB_QUERY = BASE + '/jwglxt/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151&layout=default';
  const SCORE_INDEX = BASE + '/jwglxt/cjcx/cjcx_cxDgXscj.html?gnmkdm=N305005&layout=default';
  const SCORE_QUERY = BASE + '/jwglxt/cjcx/cjcx_cxXsgrcj.html?doType=query&gnmkdm=N305005';
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const CACHE_TTL = 5 * 60 * 1000;

  const sessions = new Map();
  const scoreCache = new Map();

  function b64urlToBytes(s) {
    const b64 = String(s).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }
  function bytesToBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function bytesToHex(bytes) {
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function modPow(base, exp, mod) {
    let result = 1n, b = BigInt('0x' + base), e = BigInt('0x' + exp), m = BigInt('0x' + mod);
    b %= m;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return result;
  }
  /** RSAES-PKCS1-v1_5 加密，与 Node crypto.publicEncrypt(RSA_PKCS1_PADDING) 等价 */
  function encryptPassword(password, modulus, exponent) {
    const nBytes = b64urlToBytes(modulus);
    const eBytes = b64urlToBytes(exponent);
    const nHex = bytesToHex(nBytes), eHex = bytesToHex(eBytes);
    // 教务公钥模数可能带前导 0x00 字节，RSA 块长度应按键位长计算而非原始字节数
    const k = Math.ceil(BigInt('0x' + nHex).toString(2).length / 8);
    const pwd = new TextEncoder().encode(String(password)); // ASCII 学号密码与 latin1 一致
    if (pwd.length + 11 > k) throw new Error('密码过长，无法 RSA 加密');
    const padLen = k - pwd.length - 3;
    const rand = new Uint8Array(padLen);
    let off = 0;
    while (off < padLen) {
      const chunk = new Uint8Array(Math.min(65536, padLen - off));
      crypto.getRandomValues(chunk);
      for (let i = 0; i < chunk.length; i++) if (chunk[i] !== 0) rand[off++] = chunk[i];
    }
    const em = new Uint8Array(k);
    em[0] = 0x00; em[1] = 0x02;
    em.set(rand, 2);
    em[2 + padLen] = 0x00;
    em.set(pwd, 3 + padLen);
    const c = modPow(bytesToHex(em), eHex, nHex);
    let cHex = c.toString(16);
    if (cHex.length % 2) cHex = '0' + cHex;
    if (cHex.length / 2 < k) cHex = '0'.repeat(k * 2 - cHex.length) + cHex;
    return bytesToBase64(hexToBytes(cHex));
  }

  function headers(cookie, extra) {
    return Object.assign({
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Referer': LOGIN_PAGE,
      'Cookie': cookie || ''
    }, extra || {});
  }
  function mergeCookie(oldC, list) {
    const map = new Map();
    for (const part of (oldC || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) map.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
    }
    for (const raw of (list || [])) {
      const pair = String(raw).split(';')[0].trim();
      const i = pair.indexOf('=');
      if (i > 0) map.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    return Array.from(map, ([k, v]) => k + '=' + v).join('; ');
  }
  /** 唯一云端调用：透明转发到教务，业务逻辑全在前端 */
  async function relay(url, method, hdrs, body) {
    const res = await fetch('/api/relay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, method, headers: hdrs, body: body || '' })
    });
    if (!res.ok) throw new Error('转发通道异常 HTTP ' + res.status);
    return res.json();
  }
  async function request(url, method, cookie, extra, body) {
    return relay(url, method, headers(cookie, extra), body);
  }
  function form(params) {
    return new URLSearchParams(params).toString();
  }
  function parseHidden(html, name) {
    const tag = html.match(new RegExp('<input[^>]*name=["\']' + name + '["\'][^>]*>', 'i'));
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
  function parseOptions(html, name) {
    const sel = html.match(new RegExp('<select[^>]*name=["\']' + name + '["\'][\\s\\S]*?</select>', 'i'));
    if (!sel) return [];
    const re = /<option[^>]*value=["\']([^"\']+)["\']/gi;
    const out = [];
    let m;
    while ((m = re.exec(sel[0]))) out.push(m[1]);
    return out;
  }
  // 教务提前开放下学期后默认选中会跳到下学期，需按日期锁定当前学期
  function resolveTermOption(html, name, expected) {
    const opts = parseOptions(html, name);
    if (opts.includes(expected)) return expected;
    if (expected === '3' && opts.includes('1')) return '1';
    if (expected === '12' && opts.includes('2')) return '2';
    return parseSelectedOption(html, name) || parseHidden(html, name) || expected;
  }
  function currentTerm() {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
    if (m >= 9) return { xnm: String(y), xqm: '3' };
    if (m <= 1) return { xnm: String(y - 1), xqm: '3' };
    return { xnm: String(y - 1), xqm: '12' };
  }

  async function login(username, password) {
    if (!username || !password) throw new Error('缺少学号或密码');
    const cached = sessions.get(username);
    if (cached && cached.expire > Date.now()) return cached.cookie;

    const r1 = await request(LOGIN_PAGE + '?time=' + Date.now(), 'GET', '', null, '');
    let cookie = mergeCookie('', r1.headers && r1.headers['set-cookie']);
    const html = r1.body || '';
    const csrftoken = parseHidden(html, 'csrftoken');
    const mmsfjm = parseHidden(html, 'mmsfjm');
    const dlsfbxyzm = parseHidden(html, 'dlsfbxyzm');
    const mmsrddcshkzfs = parseHidden(html, 'mmsrddcshkzfs');
    if (!csrftoken) throw new Error('未能从教务登录页获取 csrftoken');
    if (dlsfbxyzm === '1') throw new Error('教务系统当前要求图形验证码，暂无法免验证码登录');

    let mm = String(password);
    if (mmsfjm === '1') {
      const r2 = await request(PUBLIC_KEY + '?time=' + Date.now(), 'GET', cookie, null, '');
      cookie = mergeCookie(cookie, r2.headers && r2.headers['set-cookie']);
      const pub = JSON.parse(r2.body || '{}');
      if (!pub.modulus || !pub.exponent) throw new Error('获取教务 RSA 公钥失败');
      mm = encryptPassword(mm, pub.modulus, pub.exponent);
    }
    if (mmsrddcshkzfs === '1') {
      const rc = await request(CHECK_LOGIN, 'POST', cookie,
        { 'Content-Type': 'application/x-www-form-urlencoded' }, form({ yhm: username }));
      const status = String(rc.body || '').trim().replace(/^"|"$/g, '');
      if (status === '0') throw new Error('教务系统用户不存在');
      const parts = status.split('_');
      const fails = Number(parts[0] || 0), last = Number(parts[1] || 0);
      const lock = Number(parseHidden(html, 'dlsbsdsj')) * 60000;
      const yzcskz = Number(parseHidden(html, 'yzcskz'));
      if (yzcskz > 0 && fails >= yzcskz && last + lock > Date.now()) throw new Error('登录失败次数过多，请稍后再试');
    }

    const r3 = await request(LOGIN_PAGE, 'POST', cookie,
      { 'Content-Type': 'application/x-www-form-urlencoded', 'Origin': BASE },
      form({ csrftoken, language: 'zh_CN', yhm: username, mm, hidMm: mm, ydType: '' }));
    cookie = mergeCookie(cookie, r3.headers && r3.headers['set-cookie']);
    const body = r3.body || '', loc = r3.location || '';
    const failed = (r3.status !== 302 && (isLoginHtml(body) || /用户名|密码错误|验证码/.test(body.slice(0, 4000)))) ||
      /error|tips|msg=/i.test(loc);
    if (failed) {
      const tip = (body.match(/id=["']tips["'][^>]*>([\s\S]*?)</i) || [])[1];
      throw new Error('教务登录失败：' + (tip ? tip.replace(/<[^>]+>/g, '').trim() : '学号或密码错误'));
    }
    sessions.set(username, { cookie, expire: Date.now() + 25 * 60 * 1000 });
    return cookie;
  }

  function parseWeeks(zcd) {
    const out = new Set();
    const raw = String(zcd || '').replace(/周|第|小节/g, '');
    const odd = /单/.test(zcd), even = /双/.test(zcd);
    for (const seg of raw.split(/[,，、]/)) {
      const m = seg.match(/(\d+)\s*[-~至]\s*(\d+)/);
      if (m) {
        const a = Number(m[1]), b = Number(m[2]);
        for (let w = Math.min(a, b); w <= Math.max(a, b); w++) {
          if (odd && w % 2 === 0) continue;
          if (even && w % 2 === 1) continue;
          out.add(w);
        }
      } else {
        const n = Number((seg.match(/\d+/) || [])[0]);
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
        const n = Number((seg.match(/\d+/) || [])[0]);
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
  function termToXqm(term) {
    const s = String(term || '');
    if (s === '1' || s === '3') return '3';
    if (s === '2' || s === '12') return '12';
    return '';
  }
  function computeGpa(courses, startYear) {
    const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const groups = new Map();
    let wJd = 0, wScore = 0, wAll = 0, credits = 0;
    for (const c of courses) {
      const xf = num(c.credit), jd = num(c.grade_point), cj = num(c.grade);
      if (xf > 0) credits += xf;
      if (xf > 0 && jd > 0) wJd += jd * xf;
      if (xf > 0 && cj > 0) wScore += cj * xf;
      if (xf > 0 && jd > 0) wAll += xf;
      const xnm = Number(c.year);
      if (xnm && startYear && c.term) {
        const seq = (xnm - startYear) * 2 + (String(c.term) === '12' ? 2 : 1);
        if (seq >= 1) {
          const g = groups.get(seq) || { w: 0, s: 0 };
          if (xf > 0 && jd > 0) { g.w += jd * xf; g.s += xf; }
          groups.set(seq, g);
        }
      }
    }
    const semesters = {};
    for (const [seq, g] of groups) if (g.s > 0) semesters[String(seq)] = (g.w / g.s).toFixed(2);
    return {
      avg_gpa: wAll > 0 ? (wJd / wAll).toFixed(2) : '0.00',
      total_credits: credits,
      total_avg_score: credits > 0 ? (wScore / credits).toFixed(2) : '0.00',
      semesters
    };
  }

  async function fetchSchedule(username, password, reqXnm, reqXqm) {
    const cookie = await login(username, password);
    const ri = await request(KB_INDEX, 'GET', cookie, { 'Referer': LOGIN_PAGE }, '');
    const idxHtml = ri.body || '';
    if (isLoginHtml(idxHtml) || /login_slogin/.test(ri.location || '')) {
      sessions.delete(username);
      throw new Error('教务会话失效，请重新登录');
    }
    const term = currentTerm();
    const xnm = (reqXnm !== undefined && reqXnm !== null && String(reqXnm) !== '')
      ? String(reqXnm) : resolveTermOption(idxHtml, 'xnm', term.xnm);
    const xqm = (reqXqm !== undefined && reqXqm !== null && String(reqXqm) !== '')
      ? String(reqXqm) : resolveTermOption(idxHtml, 'xqm', term.xqm);
    const rq = await request(KB_QUERY, 'POST', cookie, {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': KB_INDEX
    }, form({ xnm, xqm, kzlx: 'ck', xsdm: '', kclbdm: '', kclxdm: '' }));
    const raw = rq.body || '';
    let data;
    try { data = JSON.parse(raw); } catch (_) { data = null; }
    if (!data || typeof data !== 'object') {
      if (isLoginHtml(raw)) { sessions.delete(username); throw new Error('教务会话失效，请重新登录'); }
      throw new Error('教务课表接口返回格式异常');
    }
    if (data.xnxqsfkz === 'true') return { code: 1005, msg: '当前学期课表尚未开放查询' };
    const courses = convertKbList(data.kbList || (data.data && data.data.kbList));
    if (!courses.length) return { code: 1005, msg: '当前学期课表为空或格式未识别' };
    const stuName = (data.xsxx && (data.xsxx.XM || data.xsxx.xm)) || '';
    const stuId = (data.xsxx && (data.xsxx.XH || data.xsxx.xh)) || username;
    return {
      code: 1000,
      data: { courses, name: stuName, sid: stuId },
      meta: {
        xnm: (data.xsxx && data.xsxx.XNM) || xnm,
        xqm: (data.xsxx && data.xsxx.XQM) || xqm,
        name: stuName,
        sid: stuId,
        count: courses.length,
        source: 'jwxt.nfu.edu.cn'
      }
    };
  }

  async function fetchScores(username, password, xnm, xqm) {
    const cookie = await login(username, password);
    const ri = await request(SCORE_INDEX, 'GET', cookie, { 'Referer': LOGIN_PAGE }, '');
    const idxHtml = ri.body || '';
    if (isLoginHtml(idxHtml) || /login_slogin/.test(ri.location || '')) {
      sessions.delete(username);
      throw new Error('教务会话失效，请重新登录');
    }
    const qXnm = (xnm !== undefined && xnm !== null && xnm !== '') ? String(xnm) : parseSelectedOption(idxHtml, 'xnm');
    const qXqm = (xqm !== undefined && xqm !== null && xqm !== '') ? String(xqm) : parseSelectedOption(idxHtml, 'xqm');
    const rq = await request(SCORE_QUERY, 'POST', cookie, {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': SCORE_INDEX
    }, form({
      xnm: qXnm, xqm: qXqm, sfzgcj: '', cxbkjgcj: '', kcbj: '', pkey: '',
      '_search': 'false', nd: String(Date.now()),
      'queryModel.showCount': '500', 'queryModel.currentPage': '1',
      'queryModel.sortName': ' ', 'queryModel.sortOrder': 'asc', time: '0'
    }));
    const raw = rq.body || '';
    if (isLoginHtml(raw)) { sessions.delete(username); throw new Error('教务会话失效，请重新登录'); }
    let data;
    try { data = JSON.parse(raw); } catch (_) { throw new Error('教务成绩接口返回格式异常'); }
    const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.rows) ? data.rows : []);
    return {
      code: 1000,
      data: { courses: convertScoreItems(items) },
      meta: { xnm: qXnm, xqm: qXqm, count: items.length, total: data.totalResult || 0, source: 'jwxt.nfu.edu.cn' }
    };
  }

  async function getAllScores(username, password) {
    const hit = scoreCache.get(username);
    if (hit && hit.expire > Date.now()) return hit.courses;
    const r = await fetchScores(username, password, '', '');
    const courses = r.data.courses;
    scoreCache.set(username, { expire: Date.now() + CACHE_TTL, courses });
    return courses;
  }
  function filterTerm(courses, year, term) {
    const xqm = termToXqm(term);
    if (!year && !xqm) return courses;
    return courses.filter(c =>
      (!year || String(c.year) === String(year)) &&
      (!xqm || String(c.term) === xqm)
    );
  }
  function isDemo(body) {
    return !body.username || !body.password || body.username === 'demo' || body.password === 'demo';
  }

  function canHandle(path, body) {
    if (window.__JN_DISABLE_FRONTEND_API__) return false;
    if (path === '/get_schedule/') return !!(body.username && body.password && body.username !== 'demo');
    if (path === '/get_grade/' || path === '/get_avg_gpa/') return !isDemo(body);
    return false;
  }
  async function handle(path, body) {
    const wrap = data => ({ statusCode: 200, data, header: {} });
    try {
      if (path === '/get_schedule/') {
        return wrap({ schedule: await fetchSchedule(body.username, body.password, body.xnm, body.xqm) });
      }
      const all = await getAllScores(body.username, body.password);
      if (path === '/get_grade/') {
        const courses = filterTerm(all, body.year, body.term);
        if (!courses.length) return wrap({ grades: { code: 1005, msg: '无' } });
        return wrap({ grades: { code: 1000, data: { year: body.year, term: body.term, courses } } });
      }
      const startYear = 2000 + parseInt(String(body.username).slice(0, 2), 10);
      return wrap({ code: 1000, data: computeGpa(all, startYear) });
    } catch (err) {
      console.warn('[JnFrontendApi]', path, err.message);
      if (path === '/get_schedule/') return wrap({ schedule: { code: 1001, msg: err.message || '教务登录失败' } });
      if (path === '/get_grade/') return wrap({ grades: { code: 1005, msg: '无' } });
      return wrap({ code: 1000, data: { avg_gpa: '0.00', total_credits: 0, total_avg_score: '0.00', semesters: {} } });
    }
  }

  const origRequest = window.wx && window.wx.request;
  let installed = false;
  function install() {
    if (installed || !window.wx || !origRequest) return;
    installed = true;
    window.wx.request = function (opt) {
      opt = opt || {};
      const raw = String(opt.url || '');
      const p = raw.startsWith('/api/') ? raw.slice(4) : (raw.startsWith('/') ? raw : '/' + raw);
      const body = Object.assign({}, opt.data || {});
      if (canHandle(p, body)) {
        Promise.resolve(handle(p, body))
          .then(res => { opt.success && opt.success(res); opt.complete && opt.complete(res); })
          .catch(err => { opt.fail && opt.fail({ errMsg: 'request:fail ' + err.message }); opt.complete && opt.complete({}); });
        return;
      }
      return origRequest(opt);
    };
  }
  if (window.wx) install();
  else document.addEventListener('DOMContentLoaded', install);

  window.JnFrontendApi = { canHandle, handle, encryptPassword, fetchSchedule, fetchScores, install };
})();
