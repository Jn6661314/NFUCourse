var e = require("./@babel/runtime/helpers/regeneratorRuntime"),
  o = require("./@babel/runtime/helpers/typeof"),
  r = require("./@babel/runtime/helpers/asyncToGenerator"),
  n = require("./utils/config");
App({
  onLaunch: function() {
    this.initApp()
  },
  initApp: function() {
    var t = this;
    return r(e().mark((function r() {
      var c, a, s, l, i;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            return console.log("开始初始化应用..."), e.prev = 1, e.next = 4, n.initRemoteConfig();
          case 4:
            console.log("远程配置初始化完成"), e.next = 10;
            break;
          case 7:
            e.prev = 7, e.t0 = e.catch(1), console.error("远程配置初始化失败，使用默认配置:", e.t0);
          case 10:
            c = wx.getStorageSync("username"), a = wx.getStorageSync("password"), s = wx.getStorageSync("schedule"), l = null, i = !1;
            try {
              s && "string" == typeof s && "" !== s.trim() ? (l = JSON.parse(s), i = !0) : s && "object" === o(s) ? (l = s, i = !0) : console.warn("schedule 数据为空或无效")
            } catch (e) {
              console.error("解析 schedule 失败:", e), t.clearInvalidCache()
            }
            console.log("启动时检测缓存:", {
              username: c,
              password: a,
              schedule: l,
              parseSuccess: i
            }), c && a && i && l && (1e3 === l.code || 1005 === l.code) ? (console.log("用户已登录，直接进入课程表"), wx.reLaunch({
              url: "/pages/schedule/schedule"
            })) : (console.log("用户未登录或数据无效，跳转到登录页面"), i || t.clearInvalidCache(), wx.reLaunch({
              url: "/pages/login/login"
            }));
          case 18:
          case "end":
            return e.stop()
        }
      }), r, null, [
        [1, 7]
      ])
    })))()
  },
  clearInvalidCache: function() {
    console.log("清除无效的缓存数据");
    try {
      wx.removeStorageSync("schedule"), wx.removeStorageSync("username"), wx.removeStorageSync("password")
    } catch (e) {
      console.error("清除缓存失败:", e)
    }
  },
  setUserInfo: function(e) {
    wx.setStorageSync("userInfo", e), console.log("用户信息已存储:", e)
  },
  handleStartTimeSelect: function(e) {
    var o = e.detail,
      r = o.date,
      n = o.time;
    console.log("用户选择的日期和时间:", r, n), wx.showToast({
      title: "选择了日期: ".concat(r, ", 时间: ").concat(n),
      icon: "none",
      duration: 2e3
    }), this.closeStartTimePopup()
  },
  closeStartTimePopup: function() {
    console.log("弹窗关闭"), this.setData({
      showStartTimePopup: !1
    })
  }
});