/* 微信小程序 wx.* API 浏览器兼容层 */
(function () {
  const R = () => window.__mpRuntime || {};
  const MEM = new Map();
  const FONT_KEY = 'jnFontScale';
  const FONT_LEVELS = [0.75, 0.9, 1, 1.15, 1.3];
  const FONT_LABELS = ['极小', '小', '标准', '大', '特大'];
  function applyFontScale() {
    let v = 1;
    try { v = Number(decode(readRaw(FONT_KEY))); } catch (_) {}
    if (!FONT_LEVELS.includes(v)) v = 1;
    document.documentElement.style.setProperty('--jn-font-scale', String(v));
    return v;
  }

  function storeKey(k) { return 'mp_' + String(k); }
  function readRaw(k) {
    try { return localStorage.getItem(storeKey(k)); } catch (_) { return MEM.get(storeKey(k)) || null; }
  }
  function writeRaw(k, v) {
    try { localStorage.setItem(storeKey(k), v); }
    catch (_) { MEM.set(storeKey(k), v); }
  }
  function decode(v) {
    if (v === null || v === undefined) return '';
    try { return JSON.parse(v); } catch (_) { return v; }
  }
  function encode(v) { return JSON.stringify(v === undefined ? '' : v); }

  let toastTimer = null;
  function showToast(opt) {
    opt = typeof opt === 'string' ? { title: opt } : (opt || {});
    const el = document.getElementById('mp-toast');
    if (!el) return;
    el.textContent = opt.title || '';
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), opt.duration || 1800);
    opt.success && opt.success();
    opt.complete && opt.complete();
  }

  function normalizeUrl(url) {
    let u = String(url || '');
    if (u.startsWith('http://127.0.0.1:8787')) u = u.slice('http://127.0.0.1:8787'.length);
    if (u.startsWith('/api/')) return u;
    if (u.startsWith('/')) return '/api' + u;
    return '/api/' + u.replace(/^\.?\//, '');
  }

  function request(opt) {
    opt = opt || {};
    const method = (opt.method || 'GET').toUpperCase();
    let url = normalizeUrl(opt.url);
    const headers = Object.assign({}, opt.header || {});
    let body;
    if (opt.data && Object.keys(opt.data).length) {
      const isForm = /x-www-form-urlencoded/i.test(headers['Content-Type'] || headers['content-type'] || '');
      if (method === 'GET' || method === 'HEAD') {
        const qs = new URLSearchParams();
        for (const k in opt.data) if (opt.data[k] !== undefined && opt.data[k] !== null) qs.append(k, String(opt.data[k]));
        url += (url.includes('?') ? '&' : '?') + qs.toString();
      } else if (isForm) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded';
        const qs = new URLSearchParams();
        for (const k in opt.data) if (opt.data[k] !== undefined && opt.data[k] !== null) qs.append(k, String(opt.data[k]));
        body = qs.toString();
      } else {
        if (!headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/json';
        body = JSON.stringify(opt.data);
      }
    }
    fetch(url, { method, headers, body })
      .then(async res => {
        let data;
        const text = await res.text();
        try { data = JSON.parse(text); } catch (_) { data = text; }
        const out = { statusCode: res.status, data, header: {} };
        opt.success && opt.success(out);
        opt.complete && opt.complete(out);
      })
      .catch(err => {
        const out = { errMsg: 'request:fail ' + (err && err.message ? err.message : err) };
        opt.fail && opt.fail(out);
        opt.complete && opt.complete(out);
      });
  }

  const wx = {
    // 数据缓存
    getStorageSync(k) { return decode(readRaw(k)); },
    setStorageSync(k, v) { writeRaw(k, encode(v)); if (k === FONT_KEY) applyFontScale(); },
    removeStorageSync(k) { try { localStorage.removeItem(storeKey(k)); } catch (_) { MEM.delete(storeKey(k)); } },
    getStorageInfoSync() {
      const keys = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('mp_')) keys.push(k.slice(3)); } }
      catch (_) { for (const k of MEM.keys()) keys.push(k.replace(/^mp_/, '')); }
      return { keys, currentSize: keys.length * 100, limitSize: 10240 };
    },
    clearStorageSync() { try { localStorage.clear(); } catch (_) { MEM.clear(); } },

    // 网络
    request,

    // 交互反馈
    showToast,
    hideToast() { const el = document.getElementById('mp-toast'); el && el.classList.remove('show'); },
    showLoading(o) { showToast(Object.assign({ duration: 60000, icon: 'loading' }, typeof o === 'string' ? { title: o } : o)); },
    hideLoading() { wx.hideToast(); },
    showModal(o) {
      o = o || {};
      const ok = window.confirm(o.content || o.title || '');
      o.success && o.success({ confirm: ok, cancel: !ok });
      o.complete && o.complete({ confirm: ok, cancel: !ok });
    },
    showActionSheet(o) { o && o.fail && o.fail({ errMsg: 'showActionSheet:fail unsupported' }); },
    vibrateShort() {},
    setClipboardData(o) {
      o = o || {};
      if (navigator.clipboard && o.data) navigator.clipboard.writeText(String(o.data)).catch(() => {});
      o.success && o.success();
      o.complete && o.complete();
    },
    previewImage(o) {
      o = o || {};
      if (o.urls && o.urls[0]) window.open(o.urls[0], '_blank');
      o.success && o.success();
    },
    setNavigationBarTitle(o) { if (o && o.title) document.title = o.title; },
    showNavigationBarLoading() {},
    hideNavigationBarLoading() {},
    pageScrollTo(o) { window.scrollTo({ top: (o && o.scrollTop) || 0, behavior: 'smooth' }); },
    startPullDownRefresh() {},
    stopPullDownRefresh() {},
    setBackgroundColor() {},

    // 路由
    navigateTo(o) { R().nav('navigateTo', o); },
    redirectTo(o) { R().nav('redirectTo', o); },
    reLaunch(o) { R().nav('reLaunch', o); },
    switchTab(o) { R().nav('switchTab', o); },
    navigateBack(o) { R().nav('navigateBack', o); },

    // 系统
    getSystemInfoSync() {
      return {
        windowWidth: window.innerWidth, windowHeight: window.innerHeight,
        screenWidth: window.screen.width, screenHeight: window.screen.height,
        pixelRatio: window.devicePixelRatio || 1, statusBarHeight: 20,
        platform: 'devtools', system: navigator.userAgent, brand: 'web', model: 'web'
      };
    },
    getWindowInfo() {
      return {
        windowWidth: window.innerWidth, windowHeight: window.innerHeight,
        statusBarHeight: 20, screenHeight: window.screen.height,
        pixelRatio: window.devicePixelRatio || 1
      };
    },
    getMenuButtonBoundingClientRect() {
      return { width: 87, height: 32, top: 24, left: window.innerWidth - 100, bottom: 56, right: window.innerWidth - 13 };
    },
    getAccountInfoSync() { return { miniProgram: { appId: window.__JN_APP_ID__ || 'local_web_app', envVersion: 'release' } }; },
    env: { SDKVersion: '3.13.2' },

    // 登录 / 订阅 / 跳转（降级）
    login(o) {
      o = o || {};
      o.success && o.success({ code: 'local_web_code' });
      o.complete && o.complete();
    },
    requestSubscribeMessage(o) {
      o = o || {};
      const res = {}; (o.tmplIds || []).forEach(id => { res[id] = 'accept'; });
      o.success && o.success(res);
      o.complete && o.complete(res);
    },
    navigateToMiniProgram(o) {
      showToast({ title: '网页版不支持跳转其他小程序' });
      o && o.fail && o.fail({ errMsg: 'navigateToMiniProgram:fail unsupported' });
    },
    chooseImage(o) { wx.chooseMedia(o); },
    chooseMedia(o) {
      o = o || {};
      showToast({ title: '本地演示模式：使用示例图片' });
      const url = 'https://nfu2006.asia/uploads/nest/avatars/sandwich.png';
      o.success && o.success({ tempFiles: [{ tempFilePath: url, size: 0 }], tempFilePaths: [url] });
      o.complete && o.complete();
    },
    getFileSystemManager() {
      return {
        readFile(o) { o && o.success && o.success({ data: '' }); },
        writeFile(o) { o && o.success && o.success(); },
        access(o) { o && o.success && o.success(); },
        saveFile(o) { o && o.success && o.success({ savedFilePath: o.tempFilePath }); },
        unlink(o) { o && o.success && o.success(); }
      };
    },
    createAnimation() {
      const api = {};
      ['opacity', 'scale', 'scaleX', 'scaleY', 'rotate', 'translateX', 'translateY', 'backgroundColor', 'width', 'height']
        .forEach(k => { api[k] = () => api; });
      api.step = () => api;
      api.export = () => '';
      return api;
    },
    createSelectorQuery() {
      const q = {
        select() { return q; }, selectAll() { return q; }, in() { return q; },
        boundingClientRect(cb) { cb && cb({ width: 0, height: 0, top: 0, left: 0 }); return q; },
        scrollOffset(cb) { cb && cb({ scrollTop: 0, scrollLeft: 0 }); return q; },
        exec(cb) { cb && cb([]); }
      };
      return q;
    },
    createIntersectionObserver() { return { relativeTo: function(){return this;}, observe() {}, disconnect() {} }; },
    requirePrivacyAuthorize(o) { o && o.success && o.success(); },
    getPrivacySetting(o) { o && o.success && o.success({ needAuthorization: false }); }
  };

  wx.FONT_LEVELS = FONT_LEVELS;
  wx.FONT_LABELS = FONT_LABELS;
  wx.getFontScale = applyFontScale;
  wx.setFontScale = function (v) {
    if (!FONT_LEVELS.includes(Number(v))) return applyFontScale();
    wx.setStorageSync(FONT_KEY, Number(v));
    return applyFontScale();
  };
  wx.cycleFontScale = function () {
    const cur = applyFontScale();
    const idx = FONT_LEVELS.indexOf(cur);
    return wx.setFontScale(FONT_LEVELS[(idx + 1) % FONT_LEVELS.length]);
  };
  applyFontScale();
  window.wx = wx;
})();
