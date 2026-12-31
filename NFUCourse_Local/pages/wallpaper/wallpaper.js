var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../../@babel/runtime/helpers/asyncToGenerator"),
  n = require("../../@babel/runtime/helpers/objectSpread2"),
  a = require("../../@babel/runtime/helpers/toConsumableArray"),
  r = require("../../utils/utils"),
  i = r.getCurrWeekList,
  o = r.getCurrentWeek,
  s = r.formateDate,
  c = r.scheduleHtmlParser,
  m = require("../../utils/config");
Page({
  data: {
    showWeekSelector: !1,
    current: {},
    currentWeek: 10,
    emojis: ["❤️", "💖", "🌟", "🌸", "🦄", "🥰", "🎄", "🌈", "🎀"],
    randomEmoji: "",
    semesterStartDate: m.getConfig().SEMESTER_START_DATE,
    show67Section: !0,
    show11Section: !0,
    show15Section: !0,
    time: {
      morning: [{
        index: 1,
        timeStart: "08:00",
        timeEnd: "08:40"
      }, {
        index: 2,
        timeStart: "08:50",
        timeEnd: "09:30"
      }, {
        index: 3,
        timeStart: "09:45",
        timeEnd: "10:25"
      }, {
        index: 4,
        timeStart: "10:35",
        timeEnd: "11:15"
      }, {
        index: 5,
        timeStart: "11:20",
        timeEnd: "12:00"
      }],
      afternoon: [{
        index: 6,
        timeStart: "12:50",
        timeEnd: "13:30"
      }, {
        index: 7,
        timeStart: "13:40",
        timeEnd: "14:20"
      }, {
        index: 8,
        timeStart: "14:30",
        timeEnd: "15:10"
      }, {
        index: 9,
        timeStart: "15:15",
        timeEnd: "15:55"
      }, {
        index: 10,
        timeStart: "16:10",
        timeEnd: "16:50"
      }, {
        index: 11,
        timeStart: "16:55",
        timeEnd: "17:35"
      }],
      evening: [{
        index: 12,
        timeStart: "18:45",
        timeEnd: "19:25"
      }, {
        index: 13,
        timeStart: "19:30",
        timeEnd: "20:10"
      }, {
        index: 14,
        timeStart: "20:15",
        timeEnd: "20:55"
      }, {
        index: 15,
        timeStart: "21:05",
        timeEnd: "21:45"
      }]
    },
    schedule: {
      morning: [],
      afternoon: [],
      evening: []
    },
    weekList: []
  },
  goBack: function() {
    wx.navigateBack()
  },
  setRandomEmoji: function() {
    var e = Math.floor(Math.random() * this.data.emojis.length);
    this.setData({
      randomEmoji: this.data.emojis[e]
    })
  },
  getDetail: function(e) {
    var t = e.currentTarget.dataset.item,
      r = t.sessions.match(/(\d+)-?(\d+)?/),
      i = "",
      o = "";
    if (r) {
      var s = parseInt(r[1]),
        c = parseInt(r[2] || r[1]),
        m = [].concat(a(this.data.time.morning), a(this.data.time.afternoon), a(this.data.time.evening)),
        u = m.find((function(e) {
          return e.index === s
        })),
        S = m.find((function(e) {
          return e.index === c
        }));
      u && S && (i = u.timeStart, o = S.timeEnd)
    }
    this.setData({
      current: n(n({}, t), {}, {
        timeRange: i && o ? "".concat(i, " - ").concat(o) : ""
      }),
      isShow: !0,
      isShowHide: !1
    })
  },
  close: function() {
    var e = this;
    this.setData({
      isShowHide: !0
    }), setTimeout((function() {
      e.setData({
        isShow: !1,
        isShowHide: !1
      })
    }), 400)
  },
  openWeekSelector: function() {
    this.setData({
      showWeekSelector: !0
    })
  },
  closeWeekSelector: function() {
    this.setData({
      showWeekSelector: !1
    })
  },
  onWeekConfirm: function(e) {
    var t = e.detail.week;
    console.log("选中的周数:", t);
    var n = this.data.semesterStartDate,
      a = new Date,
      r = t === o(n, a),
      c = new Date(new Date(n).getTime() + 7 * (t - 1) * 24 * 60 * 60 * 1e3),
      m = i(c).map((function(e) {
        var t = e.split("-"),
          n = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(e).getDay()];
        return {
          day: "".concat(t[1], "-").concat(t[2]),
          week: n,
          isCurr: r && s(a) === e
        }
      }));
    this.setData({
      currentWeek: t,
      weekList: m,
      showWeekSelector: !1
    }), this.loadCourses(t)
  },
  loadCourses: function(e) {
    console.log("加载周数课程:", e);
    var t = wx.getStorageSync("schedule");
    if (t) {
      var n = "string" == typeof t ? JSON.parse(t) : t,
        a = c(n.data.courses, e);
      console.log("解析后的课程安排:", a), this.checkSection67(a.afternoon), this.checkSection11(a.afternoon), this.checkSection15(a.evening), this.setData({
        schedule: a
      })
    }
  },
  checkSection67: function(e) {
    var t = !0;
    e && e.length > 0 && (t = e.some((function(e) {
      var t = e.start + e.step - 1;
      return e.start <= 7 && t >= 6
    })));
    this.setData({
      show67Section: t
    })
  },
  checkSection11: function(e) {
    var t = !0;
    e && e.length > 0 && (t = e.some((function(e) {
      var t = e.start + e.step - 1;
      return e.start <= 11 && t >= 11
    })));
    this.setData({
      show11Section: t
    })
  },
  checkSection15: function(e) {
    var t = !0;
    e && e.length > 0 && (t = e.some((function(e) {
      var t = e.start + e.step - 1;
      return e.start <= 15 && t >= 15
    })));
    this.setData({
      show15Section: t
    })
  },
  refreshSemesterStartDate: function() {
    var e, t = wx.getStorageSync("semesterStartDate"),
      n = wx.getStorageSync("semesterStartDateBaseline"),
      a = m.getConfig().SEMESTER_START_DATE;
    return t && n && n === a ? e = t : (e = a, t && (console.log("检测到 remoteConfig 已更新，清除过期的手动开学日期设置:", t, "->", a), wx.removeStorageSync("semesterStartDate"), wx.removeStorageSync("semesterStartDateBaseline"))), !(!e || e === this.data.semesterStartDate) && (console.log("检测到开学日期变更:", this.data.semesterStartDate, "->", e), this.setData({
      semesterStartDate: e
    }), !0)
  },
  onLoad: function(n) {
    var a = this;
    return t(e().mark((function t() {
      var r, s, m, u, S, h, d;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            try {
              a.refreshSemesterStartDate(), r = a.data.semesterStartDate, (s = wx.getStorageSync("schedule")) ? (console.log("📌 读取到的原始 JSON:", s), m = "string" == typeof s ? JSON.parse(s) : s, i(new Date), u = new Date, S = o(r, u), n.week && (h = parseInt(n.week)) >= 1 && h <= 20 && (S = h, console.log("从schedule页面接收到的周数:", S)), d = c(m.data.courses, S), console.log("解析后的课程安排:", d), a.checkSection67(d.afternoon), a.checkSection11(d.afternoon), a.checkSection15(d.evening), a.setData({
                schedule: d,
                currentWeek: S,
                semesterStartDate: r
              }), a.setRandomEmoji()) : (wx.showToast({
                title: "未找到课程数据 要先登录哦",
                icon: "none"
              }), wx.redirectTo({
                url: "/pages/login/login"
              }))
            } catch (e) {
              console.error("❌ 解析课表失败:", e), wx.showToast({
                title: "课表解析失败",
                icon: "none"
              })
            }
          case 1:
          case "end":
            return e.stop()
        }
      }), t)
    })))()
  },
  onShow: function() {
    var e = this.refreshSemesterStartDate(),
      t = this.data.semesterStartDate,
      n = this.data.currentWeek;
    e && (n = o(t, new Date), this.setData({
      currentWeek: n
    }));
    var a = new Date,
      r = n === o(t, a),
      c = new Date(new Date(t).getTime() + 7 * (n - 1) * 24 * 60 * 60 * 1e3),
      m = i(c).map((function(e) {
        var t = e.split("-"),
          n = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(e).getDay()];
        return {
          day: "".concat(t[1], "-").concat(t[2]),
          week: n,
          isCurr: r && s(a) === e
        }
      }));
    console.log("📅 当前周列表:", m, "周数:", n), this.setData({
      weekList: m
    })
  },
  onShareAppMessage: function() {
    return {
      title: "分享给你 我的课表💌",
      path: "/pages/schedule/schedule",
      imageUrl: "https://c-ssl.duitang.com/uploads/blog/202405/11/wgS1PJGbS9AJBYV.jpeg"
    }
  },
  onShareTimeline: function() {
    return {
      title: "我的课表💌",
      imageUrl: "https://c-ssl.duitang.com/uploads/blog/202405/11/GgSOqY87IdX2e6X.jpeg"
    }
  }
});