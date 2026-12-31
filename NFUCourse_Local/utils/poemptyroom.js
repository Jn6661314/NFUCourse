var e = require("../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../@babel/runtime/helpers/asyncToGenerator"),
  r = require("./config"),
  n = "http://127.0.0.1:8787";

function a() {
  return o.apply(this, arguments)
}

function o() {
  return (o = t(e().mark((function t() {
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.abrupt("return", new Promise((function(e, t) {
            wx.request({
              url: "".concat(n, "/get_empty_room/"),
              method: "GET",
              success: function(r) {
                var n;
                r.data && 1e3 === r.data.code ? e(r.data.data) : t(new Error((null === (n = r.data) || void 0 === n ? void 0 : n.msg) || "获取空教室数据失败"))
              },
              fail: function(e) {
                t(e)
              }
            })
          })));
        case 1:
        case "end":
          return e.stop()
      }
    }), t)
  })))).apply(this, arguments)
}

function u() {
  return c.apply(this, arguments)
}

function c() {
  return (c = t(e().mark((function t() {
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.abrupt("return", new Promise((function(e, t) {
            wx.request({
              url: "".concat(n, "/get_empty_room_version/"),
              method: "GET",
              success: function(t) {
                t.data && 1e3 === t.data.code ? e(t.data.data.version) : e(1)
              },
              fail: function() {
                e(1)
              }
            })
          })));
        case 1:
        case "end":
          return e.stop()
      }
    }), t)
  })))).apply(this, arguments)
}

function s() {
  var e = wx.getStorageSync("emptyRoomCacheVersion"),
    t = r.getVersion("EMPTY_ROOM_CACHE_VERSION");
  return e !== t ? (wx.removeStorageSync("emptyRoomAllData"), wx.setStorageSync("emptyRoomCacheVersion", t), null) : wx.getStorageSync("emptyRoomAllData") || null
}

function i(e) {
  wx.setStorageSync("emptyRoomAllData", e)
}

function p() {
  return (p = t(e().mark((function t() {
    var r, n, o, c, p;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.prev = 0, r = s(), e.next = 4, u();
        case 4:
          if (n = e.sent, o = wx.getStorageSync("emptyRoomDataVersion") || 0, !r || r.version !== n || n !== o) {
            e.next = 9;
            break
          }
          return console.log("使用缓存的空教室数据"), e.abrupt("return", r);
        case 9:
          return console.log("从服务器获取空教室数据"), e.next = 12, a();
        case 12:
          return i(c = e.sent), wx.setStorageSync("emptyRoomDataVersion", c.version), e.abrupt("return", c);
        case 18:
          if (e.prev = 18, e.t0 = e.catch(0), console.error("获取空教室数据失败:", e.t0), !(p = s())) {
            e.next = 25;
            break
          }
          return console.log("使用过期缓存作为备用"), e.abrupt("return", p);
        case 25:
          return e.abrupt("return", {
            version: 1,
            campusData: {}
          });
        case 26:
        case "end":
          return e.stop()
      }
    }), t, null, [
      [0, 18]
    ])
  })))).apply(this, arguments)
}
module.exports = {
  fetchEmptyRoomData: a,
  fetchEmptyRoomVersion: u,
  getEmptyRoomData: function() {
    return p.apply(this, arguments)
  },
  getCachedEmptyRoomData: s,
  setCachedEmptyRoomData: i,
  getWeekDataByCampus: function(e, t) {
    if (!e || !e.campusData) return [];
    var r = {
      "神岗": "神岗基地",
      "本部": "温泉校区"
    } [t] || t;
    return e.campusData[r] || []
  }
};