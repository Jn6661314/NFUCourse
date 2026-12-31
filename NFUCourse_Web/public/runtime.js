/* 微信小程序页面 / 组件 / 路由浏览器运行时 */
(function () {
  const M = window.__MP_MANIFEST__;
  const APP = M.app || {};
  const PageDefs = {};
  const CompDefs = {};
  let appDef = null;
  let appInstance = null;
  let tabbarInst = null;

  window.App = def => { appDef = def; };
  window.Page = def => {
    const key = String(window.__MP_FILE__ || '').replace(/\.js$/, '');
    PageDefs[key] = def;
  };
  window.Component = def => {
    const key = String(window.__MP_FILE__ || '').replace(/\.js$/, '');
    CompDefs[key] = def;
  };
  window.getApp = () => appInstance;
  window.getCurrentPages = () => nav.stack.map(x => x.instance);

  // ---------- 工具 ----------
  function deepClone(v) {
    if (v === null || typeof v !== 'object') return v;
    return JSON.parse(JSON.stringify(v));
  }
  function deepSet(obj, patch) {
    for (const k in patch) {
      const val = patch[k];
      const parts = k.split('.');
      let cur = obj;
      for (let i = 0; i < parts.length - 1; i++) {
        const pk = parts[i];
        const m = pk.match(/^([^\[]+)\[(\d+)\]$/);
        if (m) {
          if (!Array.isArray(cur[m[1]])) cur[m[1]] = [];
          if (!cur[m[1]][m[2]]) cur[m[1]][m[2]] = {};
          cur = cur[m[1]][m[2]];
        } else {
          if (!cur[pk] || typeof cur[pk] !== 'object') cur[pk] = {};
          cur = cur[pk];
        }
      }
      const last = parts[parts.length - 1];
      const lm = last.match(/^([^\[]+)\[(\d+)\]$/);
      if (lm) {
        if (!Array.isArray(cur[lm[1]])) cur[lm[1]] = [];
        cur[lm[1]][lm[2]] = val;
      } else {
        cur[last] = val;
      }
    }
  }
  function resolveRel(fromDir, rel) {
    const out = [];
    for (const p of (fromDir + '/' + rel).split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') out.pop(); else out.push(p);
    }
    return out.join('/');
  }
  function assetUrl(u, baseKey) {
    const s = String(u == null ? '' : u);
    if (!s) return '';
    if (/^https?:\/\/(c-ssl\.duitang\.com|s3\.bmp\.ovh)\//i.test(s)) {
      return '/api/remote/' + btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    if (/^(https?:|data:|blob:)/.test(s)) return s;
    if (s.startsWith('/assets/') || s.startsWith('/api/')) return s;
    if (s.startsWith('./') || s.startsWith('../')) {
      const dir = String(baseKey || '').split('/').slice(0, -1).join('/');
      return '/assets/' + resolveRel(dir, s);
    }
    if (s.startsWith('/')) return '/assets' + s;
    return s;
  }
  function camel(s) { return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); }

  // ---------- 表达式 ----------
  const exprCache = new Map();
  function compileExpr(src) {
    let fn = exprCache.get(src);
    if (!fn) {
      try { fn = new Function('$d', 'with($d){return (' + src + ')}'); }
      catch (e) { fn = () => undefined; }
      exprCache.set(src, fn);
    }
    return fn;
  }
  function evalExpr(src, scope) {
    const s = String(src == null ? '' : src).trim();
    const m = s.match(/^\{\{([\s\S]*)\}\}$/);
    if (!m) return evalStr(s, scope);
    try { return compileExpr(m[1].trim())(scope); } catch (e) { return undefined; }
  }
  function evalStr(str, scope) {
    if (typeof str !== 'string' || str.indexOf('{{') < 0) return str;
    return str.replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => {
      let v;
      try { v = compileExpr(e.trim())(scope); } catch (err) { v = undefined; }
      if (v === undefined || v === null) return '';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
  }
  function evalAttr(raw, scope) {
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw !== 'string') return raw;
    const s = raw.trim();
    if (/^\{\{[\s\S]*\}\}$/.test(s)) return evalExpr(s, scope);
    return evalStr(raw, scope);
  }

  // ---------- 实例 ----------
  function fireObservers(inst, changed, isInit) {
    const obs = inst.def && inst.def.observers;
    if (!obs) return;
    for (const k in obs) {
      if (typeof obs[k] !== 'function') continue;
      const keys = k.split(',').map(s => s.trim()).filter(Boolean);
      if (!isInit && !keys.some(key => changed && Object.prototype.hasOwnProperty.call(changed, key))) continue;
      try { obs[k].apply(inst, keys.map(key => inst.data[key])); }
      catch (e) { console.error('[MP] observer error:', k, e); }
    }
  }
  function makeInstance(def, isComponent, props, pageKey) {
    const data = deepClone(def.data || {});
    if (isComponent) {
      const pd = def.properties || {};
      for (const k in pd) {
        const d = pd[k];
        data[k] = (d && typeof d === 'object' && 'value' in d) ? d.value : (d === Boolean ? false : d === Number ? 0 : d === String ? '' : '');
      }
      if (props) deepSet(data, props);
    }
    const inst = {
      data, isComponent, def, route: pageKey,
      __dom: null, __renderScheduled: false, __eventHandlers: {}, __mounted: false,
      setData(patch, cb) {
        if (patch && typeof patch === 'object') {
          deepSet(data, patch);
          fireObservers(inst, patch, false);
        }
        if (!isComponent) scheduleStyle();
        scheduleRender.call(inst, () => { if (typeof cb === 'function') cb(); });
      },
      triggerEvent(name, detail) {
        const fnName = inst.__eventHandlers[name];
        if (fnName) {
          const ctx = inst.__parent || inst;
          invoke(ctx, fnName, { type: name, detail: detail || {}, currentTarget: { dataset: {} }, target: { dataset: {} } });
        }
      },
      getTabBar() {
        if (!tabbarInst || typeof tabbarInst.updateSelected !== 'function') {
          return { setData() {}, updateSelected() {} };
        }
        return tabbarInst;
      },
      selectComponent() { return null; },
      createSelectorQuery() {
        const q = {
          select() { return q; }, selectAll() { return q; }, in() { return q; },
          boundingClientRect(cb) { cb && cb({ width: 0, height: 0, top: 0, left: 0 }); return q; },
          scrollOffset(cb) { cb && cb({ scrollTop: 0, scrollLeft: 0 }); return q; },
          exec(cb) { cb && cb([]); }
        };
        return q;
      }
    };
    // 微信小程序组件实例提供 this.properties；将其与 data 共享同一对象，
    // 兼容直接读取 this.properties.xxx 的组件（如 starttime 的 attached）
    if (isComponent) inst.properties = data;
    if (isComponent && def.methods) Object.assign(inst, def.methods);
    for (const k in def) {
      if (typeof def[k] === 'function' && inst[k] === undefined) inst[k] = def[k];
    }
    if (isComponent) fireObservers(inst, props, true);
    return inst;
  }

  // 在整棵视图重建前后保留输入框焦点与光标，避免输入一个字就失焦
  function captureFocus(root) {
    const active = document.activeElement;
    if (!active || !root.contains(active) || !/^(INPUT|TEXTAREA)$/.test(active.tagName)) return null;
    const path = [];
    let el = active;
    while (el && el !== root) {
      const parent = el.parentNode;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.children, el));
      el = parent;
    }
    let start = null, end = null;
    try { start = active.selectionStart; end = active.selectionEnd; } catch (_) {}
    return { path, value: active.value, start, end };
  }
  function restoreFocus(root, info) {
    if (!info) return;
    let el = root;
    for (const i of info.path) {
      el = el.children[i];
      if (!el) return;
    }
    if (!/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
    if (el.value !== info.value) el.value = info.value;
    el.focus({ preventScroll: true });
    if (info.start !== null && info.end !== null) {
      try { el.setSelectionRange(info.start, info.end); } catch (_) {}
    }
  }

  function invoke(inst, fnName, ev) {
    if (typeof inst[fnName] === 'function') {
      try { inst[fnName].call(inst, ev); }
      catch (e) { console.error('[MP] handler error:', fnName, e); }
    }
  }

  // ---------- 渲染 ----------
  const TAG_MAP = {
    view: 'div', text: 'span', block: 'fragment', 'scroll-view': 'div',
    swiper: 'div', 'swiper-item': 'div', image: 'img', button: 'button',
    input: 'input', textarea: 'textarea', switch: 'input', 'rich-text': 'div',
    label: 'label', 'cover-view': 'div', 'cover-image': 'img', canvas: 'canvas',
    'movable-area': 'div', 'movable-view': 'div', icon: 'span', progress: 'div'
  };
  const EVENT_MAP = {
    tap: 'click', longtap: 'contextmenu', longpress: 'contextmenu',
    touchstart: 'touchstart', touchmove: 'touchmove', touchend: 'touchend', touchcancel: 'touchcancel',
    input: 'input', change: 'change', confirm: 'keydown', blur: 'blur', focus: 'focus',
    submit: 'submit', reset: 'reset', scroll: 'scroll'
  };

  function buildEvent(ev, el) {
    const dataset = Object.assign({}, el.__mpDataset || {});
    for (const a of el.attributes) {
      if (a.name.startsWith('data-')) {
        const dk = camel(a.name.slice(5));
        if (dk in dataset) continue;
        let v = a.value;
        if (v && (v[0] === '{' || v[0] === '[')) { try { v = JSON.parse(v); } catch (_) {} }
        dataset[dk] = v;
      }
    }
    const val = ev.target && (ev.target.value !== undefined ? ev.target.value : (ev.target.checked !== undefined ? ev.target.checked : undefined));
    return {
      type: ev.type,
      timeStamp: Date.now(),
      target: { dataset, id: ev.target && ev.target.id || '' },
      currentTarget: { dataset, id: el.id || '' },
      detail: { value: val, x: ev.clientX || 0, y: ev.clientY || 0, checked: ev.target && ev.target.checked },
      touches: ev.touches, changedTouches: ev.changedTouches,
      stopPropagation: () => ev.stopPropagation(),
      preventDefault: () => ev.preventDefault()
    };
  }

  function bindDomEvents(dom, node, inst, usingComponents) {
    const a = node.a || {};
    for (const attr in a) {
      const m = attr.match(/^(bind|catch):?([a-zA-Z-]+)$/);
      if (!m) continue;
      const kind = m[1], evName = m[2];
      const fnName = a[attr];
      if (!fnName) continue;
      if (EVENT_MAP[evName]) {
        const domEv = EVENT_MAP[evName];
        dom.addEventListener(domEv, ev => {
          if (evName === 'confirm' && ev.key !== 'Enter') return;
          if (kind === 'catch') ev.stopPropagation();
          const mpEv = buildEvent(ev, dom);
          invoke(inst, fnName, mpEv);
          if (evName === 'input') {
            const vm = (a.value || '').match(/^\{\{\s*([A-Za-z0-9_.$]+)\s*\}\}$/);
            if (vm) { const patch = {}; patch[vm[1]] = ev.target.value; deepSet(inst.data, patch); }
          }
        });
      } else {
        inst.__eventHandlers[evName] = fnName;
      }
    }
  }

  function renderNode(node, scope, inst, ctx, usingComponents) {
    if (!node) return document.createTextNode('');
    if (node.t === 'txt') return document.createTextNode(evalStr(node.v || '', scope));
    const a = node.a || {};
    const tag = node.tag;

    // 自定义组件
    const compRel = usingComponents && usingComponents[tag];
    if (compRel) {
      const compKey = resolveRel(ctx.dir, compRel);
      const def = CompDefs[compKey];
      if (def) {
        const props = {};
        for (const k in a) {
          if (!/^(bind|catch):?/.test(k) && !k.startsWith('wx:')) props[camel(k)] = evalAttr(a[k], scope);
        }
        const cInst = makeInstance(def, true, props, compKey);
        cInst.__parent = inst;
        const cUsing = Object.assign({}, usingComponents, def.usingComponents || {});
        const cCtx = { dir: compKey.split('/').slice(0, -1).join('/'), key: compKey, isComponent: true };
        const host = document.createElement('div');
        host.className = 'mp-comp mp-comp-' + compKey.replace(/[^a-z0-9]/gi, '-');
        host.setAttribute('data-mp-comp', compKey);
        host.setAttribute('data-mp-owner', ctx.key);
        cInst.__dom = host;
        cInst.__ctx = cCtx;
        cInst.__using = cUsing;
        cInst.__rerender = () => {
          const focus = captureFocus(host);
          host.innerHTML = '';
          const s = Object.assign({}, cInst.data);
          renderChildren(def.__wxml || (M.components[compKey] && M.components[compKey].wxml) || [], s, cInst, cCtx, cUsing, host);
          restoreFocus(host, focus);
        };
        // 父传事件
        for (const k in a) {
          const m = k.match(/^(bind|catch):?([a-zA-Z-]+)$/);
          if (m) cInst.__eventHandlers[m[2]] = a[k];
        }
        bindDomEvents(host, node, inst, usingComponents);
        cInst.__rerender();
        if (def.lifetimes && typeof def.lifetimes.attached === 'function') def.lifetimes.attached.call(cInst);
        if (typeof def.attached === 'function') def.attached.call(cInst);
        if (def.pageLifetimes && typeof def.pageLifetimes.show === 'function') def.pageLifetimes.show.call(cInst);
        ctx.components = ctx.components || [];
        ctx.components.push(cInst);
        return host;
      }
    }

    const domTag = TAG_MAP[tag] || tag;
    // <block> 在小程序中不产生真实节点，直接把子节点铺到父容器，避免 wx:if 假值时留下空壳节点
    if (domTag === 'fragment') {
      const frag = document.createDocumentFragment();
      if (node.c && node.c.length) renderChildren(node.c, scope, inst, ctx, usingComponents, frag);
      return frag;
    }
    const dom = document.createElement(domTag);
    dom.setAttribute('data-mp-owner', ctx.key);
    if (tag === 'scroll-view') {
      const sy = a['scroll-y'] !== undefined ? a['scroll-y'] : a.scrollY;
      if (sy !== undefined && !!evalAttr(sy, scope)) {
        dom.style.touchAction = 'pan-y';
        dom.style.overscrollBehaviorY = 'auto';
      }
    } else if (tag === 'image') {
      const src = evalAttr(a.src, scope);
      dom.setAttribute('src', assetUrl(src, ctx.key));
      const mode = a.mode || '';
      dom.style.objectFit = mode === 'aspectFit' ? 'contain' : mode === 'widthFix' ? 'contain' : 'cover';
      if (mode === 'widthFix') dom.style.height = 'auto';
      dom.setAttribute('loading', 'lazy');
    } else if (tag === 'switch') {
      dom.type = 'checkbox';
      if (evalAttr(a.checked, scope)) dom.checked = true;
    } else if (tag === 'input' || tag === 'textarea') {
      const v = evalAttr(a.value, scope);
      if (v !== undefined && v !== null && dom.value !== String(v)) dom.value = String(v);
      if (a.placeholder) dom.setAttribute('placeholder', String(evalAttr(a.placeholder, scope) || ''));
      if (a.type && tag === 'input') dom.type = a.type === 'number' ? 'number' : a.type === 'password' ? 'password' : 'text';
      if (a.disabled) dom.disabled = !!evalAttr(a.disabled, scope);
      if (a.maxlength) dom.maxLength = Number(a.maxlength) || 140;
    } else if (tag === 'rich-text') {
      const nodes = evalAttr(a.nodes, scope);
      if (typeof nodes === 'string') dom.innerHTML = nodes;
      else if (Array.isArray(nodes)) dom.innerHTML = nodes.map(n => n && (n.text || '')).join('');
    } else if (tag === 'button') {
      dom.type = 'button';
      if (a.openType) dom.setAttribute('data-open-type', a.openType);
    }

    for (const k in a) {
      if (/^(bind|catch):?/.test(k) || k.startsWith('wx:') || k === 'src' || k === 'mode' ||
          k === 'value' || k === 'placeholder' || k === 'checked' || k === 'nodes' || k === 'type' ||
          k === 'disabled' || k === 'maxlength' || k === 'open-type' || k === 'openType') continue;
      if (k === 'class' || k === 'style') {
        const v = evalAttr(a[k], scope);
        if (v !== undefined && v !== null) {
          dom.setAttribute(k === 'class' ? 'class' : 'style',
            k === 'style' ? normalizeValues(String(v)) : String(v));
        }
      } else if (k.startsWith('data-')) {
        const dv = evalAttr(a[k], scope);
        dom.setAttribute(k, String(dv == null ? '' : (typeof dv === 'object' ? JSON.stringify(dv) : dv)));
        dom.__mpDataset = dom.__mpDataset || {};
        dom.__mpDataset[camel(k.slice(5))] = dv;
      } else if (k === 'hover-class') {
        // ignore
      } else {
        const v = evalAttr(a[k], scope);
        if (v !== undefined && v !== null && typeof v !== 'object') dom.setAttribute(k.replace(/([A-Z])/g, '-$1').toLowerCase(), String(v));
      }
    }
    bindDomEvents(dom, node, inst, usingComponents);
    if (node.c && node.c.length) {
      renderChildren(node.c, scope, inst, ctx, usingComponents, dom);
    }
    return dom;
  }

  function renderChildren(nodes, scope, inst, ctx, usingComponents, parentDom) {
    let condMatched = false;
    for (const node of nodes || []) {
      if (node.t !== 'el' || !node.a) {
        parentDom.appendChild(renderNode(node, scope, inst, ctx, usingComponents));
        continue;
      }
      const a = node.a;
      if ('wx:for' in a) {
        // 微信规范：wx:for 优先于同节点的 wx:if，条件在每项的 item/index 作用域内求值
        let allow = true;
        if ('wx:if' in a) {
          condMatched = !!evalExpr(a['wx:if'], scope);
        } else if ('wx:elif' in a) {
          allow = !condMatched;
          condMatched = condMatched || !!evalExpr(a['wx:elif'], scope);
        } else if ('wx:else' in a) {
          allow = !condMatched;
          condMatched = true;
        } else {
          condMatched = false;
        }
        if (!allow) continue;
        let list = evalExpr(a['wx:for'], scope);
        if (typeof list === 'number') list = Array.from({ length: list }, (_, i) => i);
        if (!Array.isArray(list) && list && typeof list === 'object') list = Object.keys(list).map(k => list[k]);
        if (!Array.isArray(list)) continue;
        const itemName = a['wx:for-item'] || 'item';
        const idxName = a['wx:for-index'] || 'index';
        for (let i = 0; i < list.length; i++) {
          const subScope = Object.assign({}, scope, { [itemName]: list[i], [idxName]: i });
          if ('wx:if' in a && !evalExpr(a['wx:if'], subScope)) continue;
          parentDom.appendChild(renderNode(node, subScope, inst, ctx, usingComponents));
        }
        continue;
      }
      if ('wx:if' in a) {
        condMatched = !!evalExpr(a['wx:if'], scope);
        if (!condMatched) continue;
      } else if ('wx:elif' in a) {
        if (condMatched) continue;
        condMatched = !!evalExpr(a['wx:elif'], scope);
        if (!condMatched) continue;
      } else if ('wx:else' in a) {
        if (condMatched) continue;
        condMatched = true;
      } else {
        condMatched = false;
      }
      parentDom.appendChild(renderNode(node, scope, inst, ctx, usingComponents));
    }
  }

  function scheduleRender(cb) {
    const inst = this;
    inst.__renderCallbacks = inst.__renderCallbacks || [];
    if (cb) inst.__renderCallbacks.push(cb);
    if (inst.__renderScheduled) return;
    inst.__renderScheduled = true;
    Promise.resolve().then(() => {
      inst.__renderScheduled = false;
      if (inst.__active === false) { inst.__renderCallbacks = []; return; }
      if (inst.__rerender) inst.__rerender();
      const cbs = inst.__renderCallbacks || [];
      inst.__renderCallbacks = [];
      cbs.forEach(f => f());
    });
  }

  // ---------- 样式（按页面 / 组件作用域隔离，避免同名类互相覆盖） ----------
  const TAG_SELECTORS = {
    view: 'div', text: 'span', image: 'img', 'scroll-view': 'div',
    swiper: 'div', 'swiper-item': 'div', 'cover-view': 'div', 'cover-image': 'img',
    'movable-area': 'div', 'movable-view': 'div', 'rich-text': 'div',
    'wx-input': 'input', 'wx-textarea': 'textarea', 'wx-button': 'button', 'wx-image': 'img',
    icon: 'span', progress: 'div'
  };
  function normalizeValues(css) {
    return String(css || '')
      .replace(/(\-?\d+(?:\.\d+)?)rpx/g, 'calc($1 * var(--rpx))')
      .replace(/url\(\s*(['"]?)\/((?!assets\/|api\/)[^'")]+)\1\s*\)/g, "url($1/assets/$2$1)")
      .replace(/(font-size\s*:\s*)([^;}]+)/gi, (m, head, val) => {
        const v = val.trim();
        if (/^(0|inherit|initial|unset|var\()/i.test(v) || /var\(--jn-font-scale/i.test(v)) return m;
        return head + 'calc(' + v + ' * var(--jn-font-scale, 1))';
      });
  }
  function rewriteSelectors(selectorText, ownerAttr, pageToken) {
    return selectorText.split(',').map(part => {
      let s = part.trim();
      if (!s) return '';
      s = s.replace(/(^|[\s>+~])page(?=[\s>+~.:#\[]|$)/g, '$1' + pageToken);
      if (s === pageToken) return s;
      s = s.replace(/(^|[\s>+~])([a-z][a-z0-9-]*)(?=[\s>+~.:#\[]|$)/g,
        (_, pre, tag) => pre + (TAG_SELECTORS[tag] || tag));
      const segs = s.split(/([\s>+~]+)/);
      let first = true;
      return segs.map(t => {
        if (!t || /^[\s>+~]+$/.test(t)) return t;
        if (first && t === pageToken && pageToken !== '#mp-view') { first = false; return '#mp-view'; }
        first = false;
        return ownerAttr + t;
      }).join('');
    }).filter(Boolean).join(', ');
  }
  function findBlockEnd(css, start) {
    let depth = 1, quote = '', i = start;
    while (i < css.length) {
      const ch = css[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) return i; }
      i++;
    }
    return css.length;
  }
  function scopeCss(css, prefix, pageToken) {
    css = String(css || '').replace(/@import\s+[^;]+;/g, '');
    let out = '', i = 0;
    while (i < css.length) {
      let j = i;
      while (j < css.length && css[j] !== '{' && css[j] !== ';') j++;
      if (j >= css.length) { out += css.slice(i); break; }
      if (css[j] === ';') { out += css.slice(i, j + 1); i = j + 1; continue; }
      const head = css.slice(i, j);
      const end = findBlockEnd(css, j + 1);
      const body = css.slice(j + 1, end);
      const h = head.trim();
      if (/^@(-webkit-)?keyframes\b/i.test(h)) {
        out += head + '{' + normalizeValues(body) + '}';
      } else if (/^@(media|supports|container|layer)\b/i.test(h)) {
        out += head + '{' + scopeCss(body, prefix, pageToken) + '}';
      } else if (h.startsWith('@')) {
        out += head + '{' + normalizeValues(body) + '}';
      } else {
        out += rewriteSelectors(head, prefix, pageToken) + '{' + normalizeValues(body) + '}';
      }
      i = end + 1;
    }
    return out;
  }
  let styleEl = null;
  function ensureStyle() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'mp-style';
      document.head.appendChild(styleEl);
    }
    return styleEl;
  }
  function normalizeCss(css) { return normalizeValues(css); }
  function scheduleStyle() {
    Promise.resolve().then(applyStyle);
  }
  function applyStyle() {
    const cur = nav.stack[nav.stack.length - 1];
    const key = cur ? cur.key : '';
    const parts = [scopeCss(M.appWxss || '', '', '#mp-view')];
    const pageCfg = M.pages[key];
    if (pageCfg) {
      parts.push(scopeCss(pageCfg.wxss || '', '[data-mp-owner="' + key + '"]', '#mp-view'));
      const seen = new Set();
      const collect = (uc, dir) => {
        for (const k in uc || {}) {
          const ck = resolveRel(dir, uc[k]);
          if (seen.has(ck) || !M.components[ck]) continue;
          seen.add(ck);
          parts.push(scopeCss(M.components[ck].wxss || '',
            '[data-mp-owner="' + ck + '"]', '[data-mp-comp="' + ck + '"]'));
          collect(M.components[ck].json && M.components[ck].json.usingComponents,
            ck.split('/').slice(0, -1).join('/'));
        }
      };
      collect(pageCfg.json && pageCfg.json.usingComponents, key.split('/').slice(0, -1).join('/'));
    }
    if (M.tabbar) parts.push(scopeCss(M.tabbar.wxss || '',
      '[data-mp-owner="custom-tab-bar/index"]', '#mp-tabbar'));
    ensureStyle().textContent = parts.join('\n');
    setTimeout(ensureFontRow, 80);
    setTimeout(ensureFontRow, 320);
  }

  // 设置页「字体大小」行：极小 / 小 / 标准 / 大 / 特大，双端共用并即时生效
  function ensureFontRow() {
    const list = document.querySelector('.settings-list');
    if (!list || list.querySelector('#jn_font_row')) return;
    const row = document.createElement('div');
    row.id = 'jn_font_row';
    row.setAttribute('data-mp-owner', 'pages/setting/setting');
    row.className = 'setting-item clickable';
    row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #f5edf2;cursor:pointer';
    row.innerHTML = '<span style="font-size:calc(18px * var(--jn-font-scale, 1))">🔤</span>'
      + '<span class="text" style="flex:1;font-size:calc(15px * var(--jn-font-scale, 1))">字体大小</span>';
    const badge = document.createElement('span');
    badge.style.cssText = 'font-size:calc(11px * var(--jn-font-scale, 1));color:#b99aab';
    row.appendChild(badge);
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '›';
    row.appendChild(arrow);
    const sync = () => {
      const s = wx.getFontScale ? wx.getFontScale() : 1;
      const levels = wx.FONT_LEVELS || [0.75, 0.9, 1, 1.15, 1.3];
      const labels = wx.FONT_LABELS || ['极小', '小', '标准', '大', '特大'];
      const i = Math.max(0, levels.indexOf(s));
      badge.textContent = labels[i] + ' ' + Math.round(s * 100) + '%';
    };
    row.addEventListener('click', () => {
      if (wx.cycleFontScale) wx.cycleFontScale();
      sync();
    });
    list.appendChild(row);
    sync();
  }

  // ---------- 路由 ----------
  const nav = {
    stack: [],
    tabs: (APP.tabBar && APP.tabBar.list || []).map(x => x.pagePath),
    async renderTabbar() {
      const host = document.getElementById('mp-tabbar');
      if (!host) return;
      if (!M.tabbar || !CompDefs['custom-tab-bar/index'] || !nav.tabs.length) { host.style.display = 'none'; return; }
      const cur = nav.stack[nav.stack.length - 1];
      const curKey = '/' + String(cur ? cur.key : '').replace(/^\//, '');
      const idx = nav.tabs.findIndex(t => '/' + String(t).replace(/^\//, '') === curKey);
      if (idx < 0) { host.style.display = 'none'; return; }
      host.style.display = 'block';
      if (!tabbarInst) {
        const def = CompDefs['custom-tab-bar/index'];
        tabbarInst = makeInstance(def, true, {}, 'custom-tab-bar/index');
        tabbarInst.__dom = host;
        tabbarInst.__ctx = { dir: 'custom-tab-bar', key: 'custom-tab-bar/index', isComponent: true };
        tabbarInst.__using = {};
        tabbarInst.__rerender = () => {
          const focus = captureFocus(host);
          host.innerHTML = '';
          renderChildren(M.tabbar.wxml, Object.assign({}, tabbarInst.data), tabbarInst, tabbarInst.__ctx, {}, host);
          restoreFocus(host, focus);
        };
        if (def.lifetimes && def.lifetimes.attached) def.lifetimes.attached.call(tabbarInst);
      }
      tabbarInst.setData({ selected: idx });
    },
    open(routeKey, query, action) {
      const key = String(routeKey || '').replace(/^\//, '').replace(/\.html$/, '');
      if (!PageDefs[key]) { console.error('[MP] 页面不存在:', key); return; }
      // 切页后禁用旧页面实例的异步重渲染，避免其微任务覆盖新页面 DOM
      for (const item of nav.stack) {
        if (item.inst) { item.inst.__active = false; item.inst.__renderCallbacks = []; }
      }
      const def = PageDefs[key];
      const cfg = M.pages[key] || {};
      const inst = makeInstance(def, false, null, key);
      const ctx = { dir: key.split('/').slice(0, -1).join('/'), key, isComponent: false, components: [] };
      const host = document.getElementById('mp-view');
      host.setAttribute('data-mp-page', key);
      inst.__ctx = ctx;
      inst.__active = true;
      inst.__using = Object.assign({}, cfg.json && cfg.json.usingComponents || {});
      inst.__dom = host;
      inst.__rerender = () => {
        if (inst.__active === false) return;
        const focus = captureFocus(host);
        host.innerHTML = '';
        renderChildren(cfg.wxml || [], Object.assign({}, inst.data), inst, ctx, inst.__using, host);
        restoreFocus(host, focus);
      };
      inst.__renderScheduled = false;
      if (action === 'navigateTo') nav.stack.push({ key, inst });
      else if (action === 'redirectTo') { nav.stack.pop(); nav.stack.push({ key, inst }); }
      else if (action === 'switchTab') { nav.stack = [{ key, inst }]; }
      else if (action === 'reLaunch') { nav.stack = [{ key, inst }]; }
      else if (action === 'navigateBack') return;
      else nav.stack = [{ key, inst }];

      inst.__rerender();
      applyStyle();
      nav.renderTabbar();
      location.hash = '/' + key;
      if (typeof def.onLoad === 'function') def.onLoad.call(inst, query || {});
      if (typeof def.onShow === 'function') def.onShow.call(inst);
      if (typeof def.onReady === 'function') def.onReady.call(inst);
      injectLoginExtras(key);
      window.scrollTo(0, 0);
    },
    nav(action, opt) {
      opt = opt || {};
      if (action === 'navigateBack') {
        const delta = opt.delta || 1;
        if (nav.stack.length > delta) {
          const gone = nav.stack.pop();
          if (gone.inst && gone.inst.def.onUnload) gone.inst.def.onUnload.call(gone.inst);
          const cur = nav.stack[nav.stack.length - 1];
          nav.open(cur.key, {}, 'back');
          opt.success && opt.success();
        } else { opt.fail && opt.fail({ errMsg: 'navigateBack:fail' }); }
        return;
      }
      const url = String(opt.url || '');
      const [pathPart, qs] = url.split('?');
      const query = {};
      if (qs) new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
      nav.open(pathPart.replace(/^\//, ''), query, action);
      opt.success && opt.success();
      opt.complete && opt.complete();
    }
  };
  window.__mpRuntime = nav;

  function injectLoginExtras(key) {
    const appEl = document.getElementById('app');
    if (!appEl) return;
    const old = appEl.querySelector('.mp-demo-entry');
    if (old) old.remove();
    if (key !== 'pages/login/login') return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mp-demo-entry';
    btn.textContent = '先体验演示课表';
    btn.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:2000;' +
      'background:rgba(255,255,255,.92);color:#555;border:1px solid rgba(0,0,0,.12);' +
      'border-radius:999px;padding:9px 22px;font-size:13px;box-shadow:0 4px 16px rgba(0,0,0,.15);cursor:pointer';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = '正在加载演示数据…';
      try {
        if (typeof window.__MP_SEED_DEMO__ === 'function') await window.__MP_SEED_DEMO__();
        nav.open('pages/schedule/schedule', {}, 'launch');
      } catch (e) {
        console.error('[MP] demo seed failed', e);
        btn.disabled = false;
        btn.textContent = '先体验演示课表';
        showToast('演示数据加载失败');
      }
    });
    appEl.appendChild(btn);
  }

  function showToast(title) {
    const el = document.getElementById('mp-toast');
    if (!el) return;
    el.textContent = title;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------- 启动 ----------
  window.__MP_DEBUG__ = { PageDefs, CompDefs, nav, getAppDef: () => appDef };

  window.__MP_BOOT__ = function (forcedStart) {
    ensureStyle();
    appInstance = appDef ? Object.assign({}, appDef, { globalData: appDef.globalData || {} }) : {};
    if (appDef && typeof appDef.onLaunch === 'function') appDef.onLaunch.call(appInstance, {});
    if (appDef && typeof appDef.onShow === 'function') appDef.onShow.call(appInstance, {});
    const hash = location.hash.replace(/^#\/?/, '');
    const start = forcedStart || (hash && PageDefs[hash] ? hash : (APP.entryPagePath || (APP.pages && APP.pages[0]) || 'pages/schedule/schedule'));
    nav.open(start, {}, 'launch');
  };
})();
