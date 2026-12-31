var e = require("../@babel/runtime/helpers/regeneratorRuntime"),
  r = require("../@babel/runtime/helpers/objectSpread2"),
  n = require("../@babel/runtime/helpers/asyncToGenerator"),
  t = require("../@babel/runtime/helpers/typeof"),
  o = {
    ANNOUNCEMENT_VERSION: 3,
    SCHEDULE_CACHE_VERSION: 2,
    GRADE_CACHE_VERSION: 1,
    GRADE_DETAIL_CACHE_VERSION: 2,
    EMPTY_ROOM_CACHE_VERSION: 1,
    SEMESTER_START_DATE: "2026-03-02"
  },
  a = null;

function u() {
  try {
    var e = wx.getStorageSync("remoteConfig");
    if (e && "object" === t(e)) return e
  } catch (e) {
    console.error("读取本地配置缓存失败:", e)
  }
  return null
}

function c() {
  try {
    var e = wx.getStorageSync("remoteConfigTimestamp");
    return !e || Date.now() - e > 1728e5
  } catch (e) {
    return !0
  }
}

function i() {
  return new Promise((function(e, r) {
    wx.request({
      url: "http://127.0.0.1:8787/get_config",
      method: "GET",
      success: function(r) {
        r.data && 1e3 === r.data.code && r.data.config ? (console.log("从后端获取配置成功:", r.data.config), function(e) {
          try {
            wx.setStorageSync("remoteConfig", e), wx.setStorageSync("remoteConfigTimestamp", Date.now())
          } catch (e) {
            console.error("保存本地配置缓存失败:", e)
          }
        }(r.data.config), a = r.data.config, e(r.data.config)) : (console.warn("后端配置响应格式异常:", r.data), e(null))
      },
      fail: function(r) {
        console.error("获取远程配置失败:", r), e(null)
      }
    })
  }))
}

function s() {
  return (s = n(e().mark((function r() {
    var n, t;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          if (!(n = u()) || c()) {
            e.next = 6;
            break
          }
          return console.log("使用本地缓存的配置（后台静默刷新）"), a = n, i().catch((function(e) {
            console.warn("后台静默刷新配置失败:", e)
          })), e.abrupt("return", n);
        case 6:
          return console.log("从后端获取最新配置..."), e.next = 9, i();
        case 9:
          if (!(t = e.sent)) {
            e.next = 12;
            break
          }
          return e.abrupt("return", t);
        case 12:
          if (!n) {
            e.next = 16;
            break
          }
          return console.log("远程获取失败，使用本地缓存"), a = n, e.abrupt("return", n);
        case 16:
          return console.log("使用默认配置"), e.abrupt("return", o);
        case 18:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function f() {
  return (f = n(e().mark((function r() {
    var n;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return console.log("强制刷新配置..."), e.next = 3, i();
        case 3:
          return n = e.sent, e.abrupt("return", n || a || u() || o);
        case 5:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function l() {
  if (a) return r(r({}, o), a);
  var e = u();
  return e ? r(r({}, o), e) : o
}
module.exports = r(r({}, o), {}, {
  DEFAULT_CONFIG: o,
  initRemoteConfig: function() {
    return s.apply(this, arguments)
  },
  refreshConfig: function() {
    return f.apply(this, arguments)
  },
  getConfig: l,
  getVersion: function(e) {
    var r = l();
    return void 0 !== r[e] ? r[e] : o[e]
  }
});