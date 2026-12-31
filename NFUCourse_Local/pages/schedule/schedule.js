var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../../@babel/runtime/helpers/asyncToGenerator"),
  o = require("../../@babel/runtime/helpers/objectSpread2"),
  n = require("../../@babel/runtime/helpers/toConsumableArray"),
  a = require("../../utils/utils"),
  r = a.getCurrWeekList,
  s = a.getCurrentWeek,
  i = a.formateDate,
  c = a.scheduleHtmlParser,
  u = require("../../utils/uploadSchedule"),
  l = require("../../utils/config");
Page({
  data: {
    showWeekSelector: !1,
    current: {},
    currentWeek: 10,
    actualCurrentWeek: 1,
    showBackToCurrentWeek: !1,
    emojis: ["❤️", "💖", "🌟", "🌸", "🦄", "🥰", "🎄", "🌈", "🎀"],
    randomEmoji: "",
    semesterStartDate: l.getConfig().SEMESTER_START_DATE,
    host: u.HOST,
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
    weekList: [],
    touchStartX: 0,
    touchEndX: 0,
    minSwipeDistance: 100,
    maxWeek: 20,
    minWeek: 1,
    isAnimating: !1,
    swipeDirection: "",
    showWeekToast: !1,
    showUpdateTipModal: !1,
    jnSelectedTerm: null,
    jnTermCustom: !1,
    jnTermLabel: ""
  },
  jnTermFromDate: function(e) {
    var t = e.getFullYear(), n = e.getMonth() + 1;
    return n >= 9 ? { xnm: String(t), xqm: "3" } : n <= 1 ? { xnm: String(t - 1), xqm: "3" } : { xnm: String(t - 1), xqm: "12" };
  },
  jnTermIndex: function(e) {
    return (Number(e.xnm) - 2e3) * 2 + ("12" === e.xqm ? 1 : 0);
  },
  jnTermShift: function(e, t) {
    var n = this.jnTermIndex(e) + t;
    return { xnm: String(2e3 + Math.floor(n / 2)), xqm: n % 2 === 0 ? "3" : "12" };
  },
  jnTermLabel: function(e) {
    var t = Number(e.xnm);
    return t + "-" + (t + 1) + " 第" + ("12" === e.xqm ? "2" : "1") + "学期";
  },
  jnTermStartDate: function(e) {
    var t = "12" === e.xqm ? new Date(Number(e.xnm) + 1, 1, 20) : new Date(Number(e.xnm), 8, 1);
    var n = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - n);
    return t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);
  },
  jnCurrentWeek: function(e) {
    // 切换到尚未开学的学期时 getCurrentWeek 会返回负数，钳制到 1，
    // 避免「-6 周」以及 loadCourses(-6) 把所有课程过滤掉
    var t = Number(s(e, new Date));
    if (!isFinite(t) || t < 1) return 1;
    return Math.min(t, this.data.maxWeek || 20);
  },
  jnInitTerm: function() {
    var e = wx.getStorageSync("jnScheduleTerm") || null,
      t = this.jnTermFromDate(new Date),
      patch = {
        jnSelectedTerm: e,
        jnTermCustom: !!e,
        jnTermLabel: this.jnTermLabel(e || t)
      };
    // 重启后恢复自定义学期时同步对应的开学日期，否则周数与课表会错位
    if (e) patch.semesterStartDate = this.jnTermStartDate(e);
    this.setData(patch);
  },
  // 自动学期自检：教务提前开放下学期时，缓存可能残留下学期课表，按日期纠偏
  jnCheckAutoTerm: function() {
    if (wx.getStorageSync("jnScheduleTerm")) return !1;
    var n = wx.getStorageSync("username"),
      a = wx.getStorageSync("password");
    if (!n || !a || "demo" === n || "demo" === a) return !1;
    var i = wx.getStorageSync("schedule");
    if (!i) return !1;
    var u;
    try { u = "string" == typeof i ? JSON.parse(i) : i; } catch (e) { return !1; }
    var l = u && u.meta;
    if (!l || !l.xnm || !l.xqm) return !1;
    var h = String(l.xqm);
    if ("1" === h || "3" === h) h = "3";
    else if ("2" === h || "12" === h) h = "12";
    var d = this.jnTermFromDate(new Date);
    if (String(l.xnm) === d.xnm && h === d.xqm) return !1;
    var today = new Date().toISOString().slice(0, 10);
    if (wx.getStorageSync("jnAutoTermChecked") === today) return !1;
    wx.setStorageSync("jnAutoTermChecked", today);
    console.log("自动学期纠偏:", l.xnm, l.xqm, "->", d.xnm, d.xqm);
    this.jnFetchTerm(d, !0);
    return !0
  },
  jnSwitchTerm: function(e) {
    var t = Number(e.currentTarget.dataset.delta || 0),
      n = this.data.jnSelectedTerm || this.jnTermFromDate(new Date),
      a = this.jnTermShift(n, t),
      i = this.jnTermFromDate(new Date);
    if (Math.abs(this.jnTermIndex(a) - this.jnTermIndex(i)) > 6) return void wx.showToast({
      title: "仅支持前后 3 年",
      icon: "none"
    });
    this.jnFetchTerm(a, !1);
  },
  jnResetTerm: function() {
    var e = wx.getStorageSync("jnDefaultSchedule"),
      t = this.jnTermFromDate(new Date);
    if (e) {
      wx.setStorageSync("schedule", e), wx.removeStorageSync("jnScheduleTerm"), this.setData({
        jnSelectedTerm: null,
        jnTermCustom: !1,
        jnTermLabel: this.jnTermLabel(t),
        semesterStartDate: l.getConfig().SEMESTER_START_DATE
      }), this.refreshSchedule(), wx.showToast({
        title: "已回到当前学期",
        icon: "success"
      })
    } else this.jnFetchTerm(t, !0);
  },
  jnFetchTerm: function(e, t) {
    var n = wx.getStorageSync("username"),
      a = wx.getStorageSync("password");
    if (!n || !a || "demo" === n || "demo" === a) return void wx.showToast({
      title: "演示模式暂不支持切换学期",
      icon: "none"
    });
    wx.showLoading({ title: "切换学期中..." });
    var i = this;
    wx.request({
      url: "/get_schedule/",
      method: "POST",
      header: { "Content-Type": "application/x-www-form-urlencoded" },
      data: { username: n, password: a, xnm: e.xnm, xqm: e.xqm },
      success: function(o) {
        wx.hideLoading();
        var r = o.data && o.data.schedule;
        if (!r || 1e3 !== r.code && 1005 !== r.code) return void wx.showToast({
          title: r && r.msg || "切换失败",
          icon: "none"
        });
        if (!t) {
          var s = wx.getStorageSync("schedule");
          s && !wx.getStorageSync("jnDefaultSchedule") && wx.setStorageSync("jnDefaultSchedule", s)
        }
        wx.setStorageSync("schedule", JSON.stringify(r)), t ? wx.removeStorageSync("jnScheduleTerm") : wx.setStorageSync("jnScheduleTerm", e);
        var c = t ? l.getConfig().SEMESTER_START_DATE : i.jnTermStartDate(e);
        i.setData({
          jnSelectedTerm: t ? null : e,
          jnTermCustom: !t,
          jnTermLabel: i.jnTermLabel(e),
          semesterStartDate: c
        }), i.refreshSchedule(), 1005 === r.code ? wx.showToast({
          title: "该学期暂无课表",
          icon: "none"
        }) : wx.showToast({
          title: "已切换：" + i.jnTermLabel(e),
          icon: "success"
        })
      },
      fail: function() {
        wx.hideLoading(), wx.showToast({ title: "网络错误，请重试", icon: "none" })
      }
    });
  },
  navigateToWallpaper: function() {
    console.log("点击了卡片，准备跳转");
    var e = this.data.currentWeek;
    wx.navigateTo({
      url: "/pages/wallpaper/wallpaper?week=".concat(e)
    })
  },
  touchMove: function(e) {
    if (!this.data.isAnimating) {
      var t = e.touches[0],
        o = this.data.touchStartX,
        n = Math.abs(t.clientX - o);
      n > Math.abs(t.clientY - (this.data.touchStartY || t.clientY)) && n > 10 && e.preventDefault && e.preventDefault()
    }
  },
  touchStart: function(e) {
    if (this.data.isAnimating) return;
    // 直接写入 data 而不 setData，避免触摸时全量重渲染导致课程卡片入场动画重播、左右抖动
    this.data.touchStartX = e.touches[0].clientX;
    this.data.touchStartY = e.touches[0].clientY;
  },
  touchEnd: function(e) {
    var t = this,
      o = e.changedTouches[0].clientX,
      n = this.data,
      a = n.touchStartX,
      r = n.currentWeek,
      s = n.minSwipeDistance,
      i = n.maxWeek,
      c = n.minWeek;
    if (!n.isAnimating) {
      var u = o - a;
      if (Math.abs(u) >= s) {
        var l = r,
          h = "";
        if (u > 0 && r > c) l = r - 1, h = "right";
        else {
          if (!(u < 0 && r < i)) return;
          l = r + 1, h = "left"
        }
        this.setData({
          isAnimating: !0,
          swipeDirection: h
        }), setTimeout((function() {
          t.switchToWeek(l), setTimeout((function() {
            t.setData({
              isAnimating: !1,
              swipeDirection: ""
            })
          }), 350)
        }), 150)
      }
      this.data.touchEndX = o
    }
  },
  onSemesterStartDateConfirm: function(e) {
    var t = e.detail.value;
    console.log("学期开始日期已更新:", t), this.setData({
      semesterStartDate: t
    }), this.refreshSchedule(), wx.showToast({
      title: "开学日期已设置",
      icon: "success"
    })
  },
  refreshSchedule: function() {
    var e = this.data.semesterStartDate,
      raw = Number(s(e, new Date));
    var o = this.jnCurrentWeek(e);
    console.log("刷新课表，基于开学日期:", e, "当前周:", o, "原始周:", raw);
    this.setData({ jnTermNotStarted: raw < 1 });
    this.switchToWeek(o)
  },
  switchToWeek: function(e) {
    console.log("切换到周数:", e);
    var t = this.data.semesterStartDate,
      o = new Date,
      n = this.jnCurrentWeek(t),
      a = e === n,
      c = new Date(new Date(t).getTime() + 7 * (e - 1) * 24 * 60 * 60 * 1e3),
      u = r(c).map((function(e) {
        var t = e.split("-"),
          n = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(e).getDay()];
        return {
          day: "".concat(t[1], "-").concat(t[2]),
          week: n,
          isCurr: a && i(o) === e
        }
      }));
    this.setData({
      currentWeek: e,
      weekList: u,
      actualCurrentWeek: n,
      showBackToCurrentWeek: e !== n
    }), this.loadCourses(e), this.showCustomToast()
  },
  showCustomToast: function() {
    var e = this;
    this.setData({
      showWeekToast: !0
    }), setTimeout((function() {
      e.setData({
        showWeekToast: !1
      })
    }), 1500)
  },
  goToCurrentWeek: function() {
    var e = this,
      t = this.data.actualCurrentWeek;
    this.setData({
      isAnimating: !0,
      swipeDirection: "left"
    }), setTimeout((function() {
      e.switchToWeek(t), setTimeout((function() {
        e.setData({
          isAnimating: !1,
          swipeDirection: ""
        })
      }), 350)
    }), 150)
  },
  setRandomEmoji: function() {
    var e = Math.floor(Math.random() * this.data.emojis.length);
    this.setData({
      randomEmoji: this.data.emojis[e]
    })
  },
  getDetail: function(e) {
    var t = e.currentTarget.dataset.item,
      a = t.sessions.match(/(\d+)-?(\d+)?/),
      r = "",
      s = "";
    if (a) {
      var i = parseInt(a[1]),
        c = parseInt(a[2] || a[1]),
        u = [].concat(n(this.data.time.morning), n(this.data.time.afternoon), n(this.data.time.evening)),
        l = u.find((function(e) {
          return e.index === i
        })),
        h = u.find((function(e) {
          return e.index === c
        }));
      l && h && (r = l.timeStart, s = h.timeEnd)
    }
    var d = this.generateCourseId(t),
      g = this.checkCourseHasNote(d);
    this.setData({
      current: o(o({}, t), {}, {
        timeRange: r && s ? "".concat(r, " - ").concat(s) : "",
        courseId: d,
        hasNote: g
      }),
      isShow: !0
    })
  },
  generateCourseId: function(e) {
    return "".concat(e.sub, "_").concat(e.tec, "_").concat(e.add).replace(/\s+/g, "_")
  },
  checkCourseHasNote: function(e) {
    try {
      var t = wx.getStorageSync("courseNotes") || {};
      if (t[e]) {
        var o = (t[e].text || "").trim().length > 0,
          n = (t[e].images || []).length > 0;
        return o || n
      }
      return !1
    } catch (e) {
      return console.error("检查笔记状态失败:", e), !1
    }
  },
  toggleCourseNote: function() {
    var e = this.data.current;
    if (!e || !e.courseId) return console.error("课程信息不完整:", e), void wx.showToast({
      title: "课程信息不完整",
      icon: "none"
    });
    var t = "".concat(e.weekday, " · ").concat(e.sessions, " · ").concat(e.add);
    console.log("正在跳转到笔记页面，参数:", {
      courseId: e.courseId,
      courseName: e.sub,
      courseDetail: t,
      courseColor: e.color
    });
    var o = "/pages/note/note?" + "courseId=".concat(encodeURIComponent(e.courseId)) + "&courseName=".concat(encodeURIComponent(e.sub)) + "&courseDetail=".concat(encodeURIComponent(t)) + "&courseColor=".concat(encodeURIComponent(e.color));
    console.log("跳转URL:", o), wx.navigateTo({
      url: o,
      fail: function(e) {
        console.error("跳转到笔记页面失败:", e), wx.showToast({
          title: "无法打开笔记页面",
          icon: "none"
        })
      }
    })
  },
  close: function() {
    this.setData({
      isShow: !1
    })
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
    var t = this,
      o = e.detail.week;
    console.log("选中的周数:", o);
    var n = this.data.currentWeek,
      a = o > n ? "left" : "right";
    this.setData({
      isAnimating: !0,
      swipeDirection: a
    }), setTimeout((function() {
      t.switchToWeek(o), setTimeout((function() {
        t.setData({
          isAnimating: !1,
          swipeDirection: ""
        })
      }), 350)
    }), 150)
  },
  loadCourses: function(e) {
    console.log("加载周数课程:", e);
    var t = wx.getStorageSync("schedule");
    if (t) {
      var o = "string" == typeof t ? JSON.parse(t) : t,
        n = o && o.data && Array.isArray(o.data.courses) ? o.data.courses : [],
        a = c(n, e);
      console.log("解析后的课程安排:", a), this.setData({
        schedule: a
      })
    }
  },
  onLoad: function() {
    var o = this;
    return t(e().mark((function t() {
      var n, a, i, u, l, h, d, g;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            if (e.prev = 0, o.jnInitTerm(), o.refreshSemesterStartDate(), o.checkAndClearCache(), o.checkScheduleUpload(), o.jnCheckAutoTerm()) {
              e.abrupt("return")
            }
            if (n = wx.getStorageSync("schedule")) {
              e.next = 9;
              break
            }
            return console.error("❌ 未找到课程数据"), o.handleMissingSchedule(), e.abrupt("return");
          case 9:
            if (e.prev = 9, console.log("📌 读取到的原始 JSON:", n), a = "string" == typeof n ? JSON.parse(n) : n) {
              e.next = 16;
              break
            }
            return console.error("❌ 课表数据为空对象"), o.handleMissingSchedule(), e.abrupt("return");
          case 16:
            if (i = a.code, u = a.data && Array.isArray(a.data.courses) ? a.data.courses : [], 1e3 === i || 1005 === i || 0 !== u.length) {
              e.next = 22;
              break
            }
            return console.error("❌ 课表数据格式无效"), o.handleMissingSchedule(), e.abrupt("return");
          case 22:
            r(new Date), l = o.data.semesterStartDate, d = o.jnCurrentWeek(l), g = c(u, d), console.log("解析后的课程安排:", g), o.setData({
              schedule: g,
              currentWeek: d
            }), 1005 !== i && 0 !== u.length || wx.showToast({
              title: "课表为空",
              icon: "none"
            }), o.setRandomEmoji(), e.next = 37;
            break;
          case 33:
            e.prev = 33, e.t0 = e.catch(9), console.error("❌ JSON 解析失败:", e.t0), o.handleMissingSchedule();
          case 37:
            e.next = 44;
            break;
          case 39:
            e.prev = 39, e.t1 = e.catch(0), console.error("❌ 课表加载失败:", e.t1), wx.showToast({
              title: "课表加载失败",
              icon: "none"
            }), setTimeout((function() {
              o.handleMissingSchedule()
            }), 1500);
          case 44:
          case "end":
            return e.stop()
        }
      }), t, null, [
        [0, 39],
        [9, 33]
      ])
    })))()
  },
  handleMissingSchedule: function() {
    try {
      wx.removeStorageSync("schedule"), console.log("已清除无效的课表数据")
    } catch (e) {
      console.error("清除缓存失败:", e)
    }
    wx.showToast({
      title: "请先登录获取课表",
      icon: "none",
      duration: 500
    }), setTimeout((function() {
      console.log("尝试跳转到登录页面..."), wx.redirectTo({
        url: "/pages/login/login",
        success: function() {
          console.log("成功跳转到登录页面")
        },
        fail: function(e) {
          console.error("redirectTo失败，尝试reLaunch:", e), wx.reLaunch({
            url: "/pages/login/login",
            success: function() {
              console.log("成功使用reLaunch跳转到登录页面")
            },
            fail: function(e) {
              console.error("所有跳转方式都失败:", e), wx.showModal({
                title: "跳转失败",
                content: "无法自动跳转到登录页面，请手动返回登录",
                showCancel: !1
              })
            }
          })
        }
      })
    }), 300)
  },
  refreshSemesterStartDate: function() {
    if (this.data.jnSelectedTerm) {
      var j = this.jnTermStartDate(this.data.jnSelectedTerm);
      return j !== this.data.semesterStartDate && (this.setData({
        semesterStartDate: j
      }), this.refreshSchedule()), !1
    }
    var e, t = wx.getStorageSync("semesterStartDate"),
      o = wx.getStorageSync("semesterStartDateBaseline"),
      n = l.getConfig().SEMESTER_START_DATE;
    return t && o && o === n ? e = t : (e = n, t && (console.log("检测到 remoteConfig 已更新，清除过期的手动开学日期设置:", t, "->", n), wx.removeStorageSync("semesterStartDate"), wx.removeStorageSync("semesterStartDateBaseline"))), !(!e || e === this.data.semesterStartDate) && (console.log("检测到开学日期变更:", this.data.semesterStartDate, "->", e), this.setData({
      semesterStartDate: e
    }), this.refreshSchedule(), !0)
  },
  onShow: function() {
    this.refreshSemesterStartDate();
    try {
      var e = Number(l.getVersion("ANNOUNCEMENT_VERSION")),
        t = wx.getStorageSync("announcement"),
        seen = Number("string" == typeof t ? Number(t) : t);
      e > 0 && !(seen >= e) && this.setData({
        showUpdateTipModal: !0
      })
    } catch (e) {
      console.error("更新提示弹窗检查失败:", e)
    }
    var o = new Date,
      n = r(o).map((function(e) {
        var t = e.split("-"),
          n = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(e).getDay()];
        return {
          day: "".concat(t[1], "-").concat(t[2]),
          week: n,
          isCurr: i(o) === e
        }
      }));
    console.log("📅 当前周列表:", n), this.setData({
      weekList: n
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
  },
  navigateToClassmates: function() {
    var e = this.data.current;
    if (!e) return console.error("课程信息不完整:", e), void wx.showToast({
      title: "课程信息不完整",
      icon: "none"
    });
    var t = {
      course_id: e.courseId || this.generateCourseId(e),
      title: e.sub,
      teacher: e.tec,
      classroom: e.add,
      course_time: e.timeRange || "",
      weekday: e.weekday,
      sessions: e.sessions
    };
    console.log("正在跳转到同班同学页面，参数:", {
      courseInfo: t,
      courseColor: e.color
    });
    var o = JSON.stringify(t),
      n = "/pages/classmates/classmates?" + "courseInfo=".concat(encodeURIComponent(o)) + "&color=".concat(encodeURIComponent(e.color));
    console.log("跳转URL:", n), wx.navigateTo({
      url: n,
      fail: function(e) {
        console.error("跳转到同班同学页面失败:", e), wx.showToast({
          title: "无法打开同班同学页面",
          icon: "none"
        })
      }
    })
  },
  checkScheduleUpload: function() {
    u.checkAndUploadSchedule({
      host: this.data.host,
      onSuccess: function(e) {
        console.log("课表数据上传成功，可以用于同班同学查询")
      },
      onFail: function(e) {
        console.error("课表数据上传失败:", e)
      }
    })
  },
  checkAndClearCache: function() {
    try {
      var e = wx.getStorageSync("scheduleCacheVersion"),
        t = l.getVersion("SCHEDULE_CACHE_VERSION");
      console.log("缓存中的scheduleCacheVersion: ".concat(e, ", 目标值: ").concat(t)), e !== t ? (console.log("检测到缓存版本更新，开始静默更新课表..."), this.silentUpdateSchedule(t)) : console.log("scheduleCacheVersion已为目标值，跳过更新")
    } catch (e) {
      console.error("缓存检查失败:", e)
    }
  },
  silentUpdateSchedule: function(o) {
    var n = this;
    return t(e().mark((function t() {
      var a, r, s, i, c;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            if (a = wx.getStorageSync("username"), r = wx.getStorageSync("password"), a && r) {
              e.next = 5;
              break
            }
            return console.log("未找到登录凭据，无法静默更新"), e.abrupt("return");
          case 5:
            return e.prev = 5, console.log("开始静默获取新课表..."), e.next = 9, new Promise((function(e, t) {
              wx.request({
                url: "http://127.0.0.1:8787/get_schedule/",
                method: "POST",
                header: {
                  "Content-Type": "application/x-www-form-urlencoded"
                },
                data: Object.assign({
                  username: a,
                  password: r
                }, n.data.jnSelectedTerm || {}),
                success: e,
                fail: t
              })
            }));
          case 9:
            200 === (s = e.sent).statusCode ? (i = s.data, !(c = i && i.schedule) || 1e3 !== c.code && 1005 !== c.code ? console.log("静默更新失败：返回数据无效") : (wx.setStorageSync("schedule", JSON.stringify(c)), wx.setStorageSync("scheduleCacheVersion", o), wx.removeStorageSync("scheduleUploaded"), console.log("课表静默更新成功，正在刷新页面..."), wx.showToast({
              title: "课表已更新",
              icon: "success",
              duration: 1500
            }), n.refreshScheduleAfterUpdate())) : console.log("静默更新失败：请求状态码异常", s.statusCode), e.next = 16;
            break;
          case 13:
            e.prev = 13, e.t0 = e.catch(5), console.error("静默更新课表失败:", e.t0);
          case 16:
          case "end":
            return e.stop()
        }
      }), t, null, [
        [5, 13]
      ])
    })))()
  },
  refreshScheduleAfterUpdate: function() {
    try {
      var e = wx.getStorageSync("schedule");
      if (!e) return;
      var t = "string" == typeof e ? JSON.parse(e) : e,
        o = t && t.data && Array.isArray(t.data.courses) ? t.data.courses : [],
        n = this.data,
        a = (n.semesterStartDate, n.currentWeek),
        r = c(o, a);
      this.setData({
        schedule: r
      }), console.log("页面课表已刷新")
    } catch (e) {
      console.error("刷新课表显示失败:", e)
    }
  },
  true: function() {
    return !0
  },
  closeUpdateTipModal: function() {
    try {
      var e = Number(l.getVersion("ANNOUNCEMENT_VERSION")) || 5,
        t = wx.getStorageSync("announcement"),
        seen = Number("string" == typeof t ? Number(t) : t) || 0;
      wx.setStorageSync("announcement", Math.max(seen, e))
    } catch (e) {
      console.error("更新提示标记写入失败:", e)
    }
    this.setData({
      showUpdateTipModal: !1
    })
  },
  confirmUpdateTipModal: function() {
    try {
      var e = Number(l.getVersion("ANNOUNCEMENT_VERSION")) || 5,
        t = wx.getStorageSync("announcement"),
        seen = Number("string" == typeof t ? Number(t) : t) || 0;
      wx.setStorageSync("announcement", Math.max(seen, e))
    } catch (e) {
      console.error("更新提示标记写入失败:", e)
    }
    this.setData({
      showUpdateTipModal: !1
    })
  }
});