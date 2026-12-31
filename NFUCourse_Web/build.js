/* 把 NFUCourse_Local 小程序源码编译为浏览器可运行的静态资源 */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const SRC = path.resolve(__dirname, '..', 'NFUCourse_Local');
const PUB = path.join(__dirname, 'public');

// ---------- 简易 WXML -> 模板树 ----------
function parseWxml(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const e = src.indexOf('-->', i + 4);
      i = e < 0 ? src.length : e + 3;
      continue;
    }
    if (src[i] === '<') {
      if (src[i + 1] === '/') {
        const e = src.indexOf('>', i);
        const name = src.slice(i + 2, e).trim();
        tokens.push({ type: 'close', name });
        i = e + 1;
        continue;
      }
      // 开始标签：逐字符解析属性，支持引号内含 >
      let j = i + 1;
      let name = '';
      while (j < src.length && /[\w:-]/.test(src[j])) name += src[j++];
      const attrs = {};
      while (j < src.length) {
        while (j < src.length && /\s/.test(src[j])) j++;
        if (src[j] === '/' || src[j] === '>') break;
        let k = '';
        while (j < src.length && /[\w:.-]/.test(src[j])) k += src[j++];
        while (j < src.length && /\s/.test(src[j])) j++;
        let v = '';
        if (src[j] === '=') {
          j++;
          while (j < src.length && /\s/.test(src[j])) j++;
          const q = src[j];
          if (q === '"' || q === "'") {
            j++;
            const e = src.indexOf(q, j);
            v = src.slice(j, e < 0 ? src.length : e);
            j = e < 0 ? src.length : e + 1;
          } else {
            const st = j;
            while (j < src.length && !/[\s>]/.test(src[j])) j++;
            v = src.slice(st, j);
          }
        }
        if (k) attrs[k] = v;
      }
      const selfClose = src[j] === '/';
      tokens.push({ type: 'open', name, attrs, selfClose });
      i = j + (selfClose ? 2 : 1);
      continue;
    }
    const e = src.indexOf('<', i);
    const end = e < 0 ? src.length : e;
    tokens.push({ type: 'text', value: src.slice(i, end) });
    i = end;
  }
  const root = [];
  const stack = [{ c: root }];
  for (const tk of tokens) {
    if (tk.type === 'text') {
      stack[stack.length - 1].c.push({ t: 'txt', v: tk.value });
    } else if (tk.type === 'open') {
      const node = { t: 'el', tag: tk.name, a: tk.attrs, c: [] };
      stack[stack.length - 1].c.push(node);
      if (!tk.selfClose && !/^(image|input|textarea|switch|import|include|wxs)$/i.test(tk.name)) {
        stack.push(node);
      }
    } else if (tk.type === 'close') {
      for (let s = stack.length - 1; s > 0; s--) {
        if (stack[s].tag === tk.name) { stack.length = s; break; }
      }
    }
  }
  return root;
}

function readJSON(rel) {
  const p = path.join(SRC, rel);
  if (!fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return {}; }
}
// 网页版定制：改名 Jn Schedule、标注运营者 Jn，同时保留原作者署名与联系方式
function customizeText(rel, text) {
  let out = String(text || '').replace(/NFU Schedule/g, 'Jn Schedule');
  if (rel === 'pages/setting/setting.js') {
    out = out.replace(/南苑Course♡/g, 'Jn Schedule♡');
  } else if (rel === 'pages/about/about.wxml') {
    out = out.replace(
      '<text bindtap="copyText" class="contact-text" data-text="candy_night@163.com">Email: candy_night@163.com</text>',
      '<text bindtap="copyText" class="contact-text" data-text="candy_night@163.com">Email: candy_night@163.com</text>\n        <text class="contact-text">Operator: Jn</text>'
    );
  } else if (rel === 'pages/introduce/introduce.wxml') {
    out = out.replace(
      '<text class="contact-text">Email: candy_night@163.com</text>',
      '<text class="contact-text">Email: candy_night@163.com</text>\n            </view>\n            <view class="contact-item">\n                <text class="contact-text">Operator: Jn</text>'
    );
  } else if (rel === 'pages/grade/grade.js') {
    // onShow 已触发 getScoreData，去掉缓存清理后 1.5s 的重复触发，避免两份并发请求把 loading 反复置回 true
    out = out.replace(/,\s*setTimeout\(\(function\(\)\s*\{\s*e\.getScoreData\(\)\s*\}\),\s*1500\)/, '');
    // 网页版无需原小程序的每学期 1 秒串行节流，避免加载动画长时间遮挡已经取回的成绩数据
    out = out.replace(/setTimeout\(e,\s*1e3\)/g, 'setTimeout(e, 0)');
  } else if (rel === 'utils/pograde.js') {
    // 原版每次成绩请求后随机等待 1~3 秒（反爬节流），网页版同源后端无需此等待
    out = out.replace(/Math\.floor\(2e3 \* Math\.random\(\)\) \+ 1e3/g, '0');
  } else if (rel === 'utils/config.js') {
    // 与服务端 ANNOUNCEMENT_VERSION 保持一致，避免远程配置异步拉取前公告版本错配
    out = out.replace(/ANNOUNCEMENT_VERSION:\s*3\b/, 'ANNOUNCEMENT_VERSION: 5');
  }
  return out;
}

// 原始小程序包中 star2.svg / star3.svg 为占位字节，补全为与 star1.svg 配套的浅色星星装饰
const STAR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="200" height="200">' +
  '<path d="M512 64l130 278 306 36-226 212 58 304-268-151-268 151 58-304L76 378l306-36z" fill="#f1dbe5"/>' +
  '</svg>';
function repairAssets(assetsDir) {
  for (const f of walk(assetsDir)) {
    if (!f.toLowerCase().endsWith('.svg')) continue;
    const abs = path.join(assetsDir, f);
    const text = fs.readFileSync(abs, 'utf8');
    if (!/<svg[\s>]/i.test(text)) fs.writeFileSync(abs, STAR_SVG, 'utf8');
  }
}
function readText(rel) {
  const p = path.join(SRC, rel);
  return fs.existsSync(p) ? customizeText(rel, fs.readFileSync(p, 'utf8')) : '';
}
function walk(dir, base = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + ent.name : ent.name;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(abs, rel));
    else out.push(rel);
  }
  return out;
}

function buildManifest() {
  const appJson = readJSON('app.json');
  const files = walk(SRC).filter(f => !f.endsWith('.html') && !f.endsWith('.map') && f !== 'package-lock.json');
  const manifest = {
    app: appJson,
    appWxss: readText('app.wxss'),
    pages: {},
    components: {},
    tabbar: null,
    files: []
  };

  // 复制静态资源到 public/assets
  const assetsDir = path.join(PUB, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  for (const f of files) {
    if (/\.(png|jpg|jpeg|gif|svg|webp|ico|ttf|woff|woff2|json|wxss|wxml)$/i.test(f)) {
      const dest = path.join(assetsDir, f);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(SRC, f), dest);
    }
  }
  repairAssets(assetsDir);

  for (const p of appJson.pages || []) {
    const cfg = readJSON(p + '.json');
    manifest.pages[p] = {
      wxml: parseWxml(readText(p + '.wxml')),
      wxss: readText(p + '.wxss'),
      json: cfg
    };
  }
  for (const f of files) {
    // 同时收集根目录组件与 pages/*/components/ 下的页面级组件，
    // 否则 privacy.json 等相对路径引用的页面级组件不会被注册，弹窗/子组件无法渲染
    if (f.endsWith('.json') && (f.startsWith('components/') || f.includes('/components/'))) {
      const key = f.replace(/\.json$/, '');
      const cfg = readJSON(f);
      // 反编译产物中部分组件的 json 缺少 "component": true，用同名 wxml 兜底识别
      if (cfg.component || fs.existsSync(path.join(SRC, key + '.wxml'))) {
        manifest.components[key] = {
          wxml: parseWxml(readText(key + '.wxml')),
          wxss: readText(key + '.wxss'),
          json: cfg
        };
      }
    }
  }
  const tb = path.join(SRC, 'custom-tab-bar', 'index.json');
  if (fs.existsSync(tb)) {
    manifest.tabbar = {
      wxml: parseWxml(readText('custom-tab-bar/index.wxml')),
      wxss: readText('custom-tab-bar/index.wxss'),
      json: readJSON('custom-tab-bar/index.json')
    };
  }
  manifest.files = files.filter(f => /\.(js|wxml|wxss|json)$/.test(f));
  return manifest;
}

async function buildBundle() {
  // 虚拟入口：按顺序 require 所有 JS 文件，触发 App/Page/Component 注册
  const entries = walk(SRC).filter(f => f.endsWith('.js') && !f.startsWith('miniprogram_npm/'));
  const entryCode = entries
    .map(f => 'require(' + JSON.stringify('./' + f) + ');')
    .join('\n');

  const plugin = {
    name: 'mp-file-marker',
    setup(build) {
      build.onLoad({ filter: /\.js$/ }, args => {
        const rel = path.relative(SRC, args.path).replace(/\\/g, '/');
        const code = customizeText(rel, fs.readFileSync(args.path, 'utf8'));
        const mark = 'window.__MP_FILE__=' + JSON.stringify(rel) + ';';
        // 在 App/Page/Component 调用点前注入当前文件标记，避免依赖模块的 require 覆盖全局标记
        const patched = code.replace(/(^|[^\w$.])(App|Page|Component)\s*\(/g,
          (_, pre, fn) => pre + mark + fn + '(');
        return {
          contents: 'window.__MP_FILE__=' + JSON.stringify(rel) + ';\n' + patched,
          loader: 'js'
        };
      });
    }
  };

  const result = await esbuild.build({
    stdin: { contents: entryCode, resolveDir: SRC, sourcefile: 'mp_entry.js' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    plugins: [plugin],
    nodePaths: [path.join(SRC, 'miniprogram_npm')],
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: false,
    logLevel: 'warning'
  });
  let bundle = result.outputFiles[0].text;
  // 本地后端与线上图片地址替换为同源 /api
  bundle = bundle.replace(/http:\/\/127\.0\.0\.1:8787/g, '/api')
                 .replace(/https?:\/\/nfu2006\.asia(?=\/uploads\/)/g, '/api');
  // 不将第三方小程序 AppID 硬编码进公开产物，改为运行时可选配置
  bundle = bundle.replace(/appId:\s*"wx[0-9a-f]{16}"/g, 'appId: ""');
  fs.writeFileSync(path.join(PUB, 'bundle.js'), bundle, 'utf8');
  return bundle.length;
}

async function main() {
  fs.mkdirSync(PUB, { recursive: true });
  const manifest = buildManifest();
  fs.writeFileSync(path.join(PUB, 'manifest.js'),
    'window.__MP_MANIFEST__=' + JSON.stringify(manifest)
      .replace(/http:\/\/127\.0\.0\.1:8787/g, '/api')
      .replace(/https?:\/\/nfu2006\.asia(?=\/uploads\/)/g, '/api') + ';\n', 'utf8');
  const size = await buildBundle();
  console.log('manifest pages:', Object.keys(manifest.pages).length,
    'components:', Object.keys(manifest.components).length,
    'bundle bytes:', size);
}

main().catch(e => { console.error(e); process.exit(1); });
