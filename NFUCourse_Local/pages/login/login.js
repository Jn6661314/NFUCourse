var e = require("../../@babel/runtime/helpers/objectSpread2"),
  t = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  n = require("../../@babel/runtime/helpers/asyncToGenerator"),
  a = require("../../@babel/runtime/helpers/defineProperty");
Page({
  data: {
    gradientStyle: "",
    username: "",
    password: "",
    loading: !1,
    showLoadingDialog: !1,
    scoreList: [],
    showInfoDialog: !1,
    infoDialogContent: "",
    infoDialogTitle: "",
    weChatId: "Zero__Night",
    showWeChatCopy: !1
  },
  onLoad: function() {
    this.loadCredentials(), this.setRandomGradient()
  },
  loadCredentials: function() {
    var e = wx.getStorageSync("username") || "",
      t = wx.getStorageSync("password") || "";
    this.setData({
      username: e,
      password: t
    })
  },
  onShow: function() {
    console.log("📌 login 页面 onShow 被触发"), this.updateTabBar()
  },
  updateTabBar: function() {
    this.getTabBar && this.getTabBar() && (this.getTabBar().setData({
      selected: 0
    }), this.getTabBar().updateSelected())
  },
  setRandomGradient: function() {
    var e = ["linear-gradient(to right, rgb(254, 202, 202), rgb(254, 240, 138))", "linear-gradient(to right, rgb(186, 230, 253), rgb(221, 214, 254))", "linear-gradient(to right, rgb(255, 175, 189), rgb(255, 195, 160))", "linear-gradient(to right, rgb(252, 202, 252), rgb(181, 194, 254))", "linear-gradient(to right, rgb(250, 214, 255), rgb(198, 222, 255))", "linear-gradient(to right, rgb(255, 228, 235), rgb(244, 244, 255))", "linear-gradient(to right, rgb(240, 216, 252), rgb(200, 240, 255))", "linear-gradient(to right, rgb(255, 210, 220), rgb(255, 240, 200))"],
      t = e[Math.floor(Math.random() * e.length)];
    this.setData({
      gradientStyle: "background: ".concat(t, ";")
    })
  },
  onInput: function(e) {
    var t = e.currentTarget.dataset.field;
    this.setData(a({}, t, e.detail.value))
  },
  onLogin: function() {
    var e = this;
    return n(t().mark((function n() {
      var a, r, s, o, i;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            if (a = e.data, r = a.username, s = a.password, r && s) {
              t.next = 3;
              break
            }
            return t.abrupt("return", e.showInfoDialog("提示", "请输入学号和密码"));
          case 3:
            return console.log("🔍 发送请求到 API", r, s), e.setData({
              showLoadingDialog: !0
            }), t.prev = 5, t.next = 8, e.makeRequest("http://127.0.0.1:8787/get_schedule/", {
              username: r,
              password: s
            });
          case 8:
            return o = t.sent, t.next = 11, e.handleLoginResponse(o, r, s);
          case 11:
            t.next = 20;
            break;
          case 13:
            t.prev = 13, t.t0 = t.catch(5), console.error("❌ 请求失败:", t.t0), e.setData({
              showLoadingDialog: !1
            }), e.clearInvalidCredentials(), i = '❌ 学号或密码错误哦！\n\n😘 新生宝子一定要去南院Course公众号获取教务系统网站 在网站用初始密码登录成功并且修改了初始密码以后才能使用小程序哦\n\n💬 忘记密码了可以去南院Course公众号\n    回复"密码"找到解决方法或教务系统网站试密码哦\n⚠️ 如果能成功登录教务系统网站\n   但登录不上小程序\n   一般是因为设置的符号是英文符号\n   但输入了中文的符号哦 要英文符号!\n   初始身份证密码也要改了才能进入小程序哦!\n\n🆘 还是解决不了可以加我V哦\n   Zero__Night\n\n🔧 错误代码: ' + (t.t0.errMsg || "未知错误"), e.showInfoDialog("登录失败", i);
          case 20:
          case "end":
            return t.stop()
        }
      }), n, null, [
        [5, 13]
      ])
    })))()
  },
  saveCredentials: function(e, t) {
    wx.setStorageSync("username", e), wx.setStorageSync("password", t), console.log("✅ 凭据已保存:", e)
  },
  clearInvalidCredentials: function() {
    wx.removeStorageSync("username"), wx.removeStorageSync("password"), wx.removeStorageSync("schedule"), console.log("🗑️ 已清除无效凭据")
  },
  makeRequest: function(e, a) {
    return n(t().mark((function n() {
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            return t.abrupt("return", new Promise((function(t, n) {
              wx.request({
                url: e,
                method: "POST",
                header: {
                  "Content-Type": "application/x-www-form-urlencoded"
                },
                data: a,
                success: t,
                fail: n
              })
            })));
          case 1:
          case "end":
            return t.stop()
        }
      }), n)
    })))()
  },
  handleLoginResponse: function(e, a, r) {
    var s = this;
    return n(t().mark((function n() {
      var o, i, c, u, g, l;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            if (console.log("📊 服务器返回数据:", JSON.stringify(e.data, null, 2)), 200 !== e.statusCode) {
              t.next = 21;
              break
            }
            if (o = e.data, !(i = o && o.schedule) || 1e3 !== i.code && 1005 !== i.code) {
              t.next = 15;
              break
            }
            return s.saveCredentials(a, r), wx.setStorageSync("schedule", JSON.stringify(i)), t.next = 9, s.getScoreData();
          case 9:
            1005 === i.code && wx.showToast({
              title: "课表为空",
              icon: "none"
            }), console.log("🔄 正在跳转到课表页面..."), s.setData({
              showLoadingDialog: !0
            }), wx.reLaunch({
              url: "/pages/schedule/schedule"
            }), t.next = 19;
            break;
          case 15:
            s.clearInvalidCredentials(), u = (null == o || null === (c = o.schedule) || void 0 === c ? void 0 : c.msg) || "登录失败，账号或密码错误哦", s.setData({
              showLoadingDialog: !1
            }), s.showInfoDialog("登录失败", u);
          case 19:
            t.next = 26;
            break;
          case 21:
            s.clearInvalidCredentials(), s.setData({
              showLoadingDialog: !1
            }), g = e && e.data && (e.data.detail || e.data.message) || "", l = '❌ 学号或密码错误哦！\n\n😘 新生宝子一定要去南院Course公众号获取教务系统网站 在网站用初始密码登录成功并且修改了初始密码以后才能使用小程序哦\n\n💬 忘记密码了可以去南院Course公众号\n    回复"密码"找到解决方法或教务系统网站试密码哦\n\n⚠️ 如果能成功登录教务系统网站\n   但登录不上小程序\n   一般是因为设置的符号是英文符号\n   但输入了中文的符号哦 要英文符号!\n   初始身份证密码也要改了才能进入小程序哦!\n\n🆘 还是解决不了可以加我V哦\n   Zero__Night\n\n' + (g ? "📣 服务器提示: " + g + "\n\n" : "") + "🔧 错误代码: " + (e.errMsg || String(e.statusCode) || "未知错误"), s.showInfoDialog("登录失败", l);
          case 26:
          case "end":
            return t.stop()
        }
      }), n)
    })))()
  },
  showInfoDialog: function(e, t) {
    this.setData({
      showInfoDialog: !0,
      infoDialogTitle: e || "提示",
      infoDialogContent: t,
      showWeChatCopy: "string" == typeof t && -1 !== t.indexOf(this.data.weChatId)
    })
  },
  hideInfoDialog: function() {
    this.setData({
      showInfoDialog: !1
    })
  },
  copyWeChatId: function() {
    var e = this.data.weChatId;
    wx.setClipboardData({
      data: e,
      success: function() {
        wx.showToast({
          title: "已复制",
          icon: "success"
        })
      },
      fail: function() {
        wx.showToast({
          title: "复制失败",
          icon: "none"
        })
      }
    })
  },
  getScoreData: function() {
    var a = this;
    return n(t().mark((function n() {
      var r, s, o, i, c, u, g, l, d, h, f, p;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            if (a.setData({
                loading: !0
              }), t.prev = 1, r = wx.getStorageSync("username"), s = wx.getStorageSync("password"), r && s) {
              t.next = 8;
              break
            }
            return a.showInfoDialog("提示", "请先登录"), a.hideLoading(), t.abrupt("return");
          case 8:
            if ((o = a.getStartYear(r)) && !(o > (new Date).getFullYear())) {
              t.next = 13;
              break
            }
            return a.showInfoDialog("提示", "账号格式错误"), a.hideLoading(), t.abrupt("return");
          case 13:
            if (i = a.getCurrentYearAndSemester(), c = i.currentYear, u = i.currentSemester, console.log("📌 当前学年: ".concat(c, ", 当前学期: ").concat(u)), g = wx.getStorageSync("scoreList") || [], !(g.length >= 2 * (c - o + 1))) {
              t.next = 26;
              break
            }
            return console.log("📌 缓存中存在所有学期数据"), a.setData({
              scoreList: g.map((function(t) {
                return e(e({}, t), {}, {
                  isOpen: !1
                })
              }))
            }), t.next = 22, a.fetchSemesterData(c, u, r, s);
          case 22:
            (l = t.sent) && l.success && a.updateCacheAndScoreList(g, l, c, u), t.next = 43;
            break;
          case 26:
            console.log("📌 缓存不完整，开始逐学期拉取"), d = [], h = o;
          case 29:
            if (!(h <= c)) {
              t.next = 42;
              break
            }
            f = 1;
          case 31:
            if (!(f <= 2)) {
              t.next = 39;
              break
            }
            return t.next = 34, a.fetchSemesterData(h, f, r, s);
          case 34:
            (p = t.sent) && p.success && d.push(p);
          case 36:
            f++, t.next = 31;
            break;
          case 39:
            h++, t.next = 29;
            break;
          case 42:
            a.mergeAndSaveResults(d);
          case 43:
            a.hideLoading(), t.next = 51;
            break;
          case 46:
            t.prev = 46, t.t0 = t.catch(1), console.error("获取成绩失败:", t.t0), a.hideLoading(), a.showInfoDialog("错误", "获取成绩失败，请稍后重试");
          case 51:
          case "end":
            return t.stop()
        }
      }), n, null, [
        [1, 46]
      ])
    })))()
  },
  hideLoading: function() {
    this.setData({
      loading: !1
    })
  },
  getStartYear: function(e) {
    if (e && e.length >= 4) {
      var t = parseInt(e.substring(0, 4));
      if (!isNaN(t)) return t
    }
    return null
  },
  getCurrentYearAndSemester: function() {
    var e, t, n = new Date,
      a = n.getFullYear(),
      r = n.getMonth() + 1;
    return r >= 9 ? (e = a, t = "1") : 1 === r ? (e = a - 1, t = "1") : (e = a - 1, t = "2"), {
      currentYear: e,
      currentSemester: t
    }
  },
  fetchSemesterData: function(e, a, r, s) {
    var o = this;
    return n(t().mark((function n() {
      var i;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            return t.prev = 0, t.next = 3, o.makeRequest("http://127.0.0.1:8787/score/", {
              username: r,
              password: s,
              year: e,
              semester: a
            });
          case 3:
            if (i = t.sent, console.log("📊 ".concat(e, " 学年 第 ").concat(a, " 学期 成绩接口返回:"), JSON.stringify(i.data)), !i || 200 !== i.statusCode || !i.data || 200 !== i.data.code) {
              t.next = 9;
              break
            }
            return t.abrupt("return", {
              success: !0,
              year: e,
              semester: a,
              score: i.data.score || []
            });
          case 9:
            return console.warn("⚠️ ".concat(e, " 第 ").concat(a, " 学期数据获取失败:"), i), t.abrupt("return", {
              success: !1,
              year: e,
              semester: a
            });
          case 11:
            t.next = 17;
            break;
          case 13:
            return t.prev = 13, t.t0 = t.catch(0), console.error("❌ ".concat(e, " 第 ").concat(a, " 学期数据请求出错:"), t.t0), t.abrupt("return", {
              success: !1,
              year: e,
              semester: a
            });
          case 17:
          case "end":
            return t.stop()
        }
      }), n, null, [
        [0, 13]
      ])
    })))()
  },
  mergeAndSaveResults: function(e) {
    var t = {};
    e.forEach((function(e) {
      var n = "".concat(e.year, "-").concat(e.semester);
      t[n] = e.score
    }));
    var n = Object.keys(t).sort().map((function(e) {
      return {
        time: e,
        score: t[e],
        isOpen: !1
      }
    }));
    wx.setStorageSync("scoreList", n), this.setData({
      scoreList: n
    })
  },
  updateCacheAndScoreList: function(t, n, a, r) {
    var s = "".concat(a, "-").concat(r),
      o = t.findIndex((function(e) {
        return e.time === s
      })); - 1 !== o ? t[o].score = n.score : t.push({
      time: s,
      score: n.score,
      isOpen: !1
    }), wx.setStorageSync("scoreList", t), this.setData({
      scoreList: t.map((function(t) {
        return e(e({}, t), {}, {
          isOpen: !1
        })
      }))
    })
  }
});