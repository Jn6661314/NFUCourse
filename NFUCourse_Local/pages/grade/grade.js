var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../../@babel/runtime/helpers/asyncToGenerator"),
  r = require("../../@babel/runtime/helpers/objectSpread2"),
  a = require("../../@babel/runtime/helpers/createForOfIteratorHelper"),
  n = require("../../@babel/runtime/helpers/defineProperty"),
  s = require("../../utils/pograde.js"),
  c = require("../../utils/config");
Page({
  data: {
    loading: !1,
    updateTime: "",
    scoreList: [],
    showBackButton: !0,
    overallGPA: "0.00",
    totalCredits: 0,
    totalAvgScore: "0.00",
    showGradeDetail: !1,
    currentCourseInfo: null
  },
  goBack: function() {
    wx.navigateBack()
  },
  toggleSemester: function(e) {
    var t = e.currentTarget.dataset.index,
      r = "scoreList[".concat(t, "].isOpen");
    if (this.setData(n({}, r, !this.data.scoreList[t].isOpen)), wx.vibrateShort) try {
      wx.vibrateShort({
        type: "light"
      })
    } catch (e) {
      console.log("触觉反馈API不支持")
    }
  },
  showCourseDetail: function(e) {
    var t = e.currentTarget.dataset.course;
    console.log("显示课程详情:", t);
    var r, n = {
        year: "",
        semester: "",
        name: t.name || "",
        jxb_id: t.jxb_id || ""
      },
      s = a(this.data.scoreList);
    try {
      for (s.s(); !(r = s.n()).done;) {
        var c = r.value,
          o = c.courses.find((function(e) {
            return e.name === t.name && e.teacher === t.teacher
          }));
        if (o) {
          n.year = c.year, n.semester = c.semester, n.jxb_id = t.jxb_id || o.jxb_id || "";
          break
        }
      }
    } catch (e) {
      s.e(e)
    } finally {
      s.f()
    }!n.year && t.year && (n.year = t.year), !n.semester && t.semester && (n.semester = t.semester), n.jxb_id ? this.setData({
      currentCourseInfo: n,
      showGradeDetail: !0
    }) : wx.showToast({
      title: "暂无详细成绩信息",
      icon: "none"
    })
  },
  closeGradeDetail: function() {
    this.setData({
      showGradeDetail: !1
    })
  },
  onShow: function() {
    this.getScoreData(), this.setUpdateTime();
    var e = wx.getStorageSync("scoreList") || [];
    e.length > 0 && this.setData({
      scoreList: e.map((function(e) {
        return r(r({}, e), {}, {
          isOpen: e.isOpen || !1
        })
      }))
    })
  },
  onLoad: function() {
    this.checkAndClearCache()
  },
  setUpdateTime: function() {
    var e = new Date;
    this.setData({
      updateTime: e.toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        hour12: !0
      })
    })
  },
  getScoreData: function() {
    var a = this;
    return t(e().mark((function n() {
      var c, o, i, u, l, g, h, f, x, p, d, m, w, S, y;
      return e().wrap((function(n) {
        for (;;) switch (n.prev = n.next) {
          case 0:
            if (a.setData({
                loading: !0
              }), c = wx.getStorageSync("username"), o = wx.getStorageSync("password"), c && o) {
              n.next = 7;
              break
            }
            return wx.showToast({
              title: "请先登录",
              icon: "none"
            }), a.setData({
              loading: !1
            }), n.abrupt("return");
          case 7:
            if ((i = s.getStartYear(c)) && !(i > (new Date).getFullYear())) {
              n.next = 12;
              break
            }
            return wx.showToast({
              title: "账号格式错误",
              icon: "none"
            }), a.setData({
              loading: !1
            }), n.abrupt("return");
          case 12:
            if (u = s.getCurrentYearAndSemester(), l = u.currentYear, g = u.currentSemester, console.log("📌 当前学年: ".concat(l, ", 当前学期: ").concat(g)), h = wx.getStorageSync("scoreList") || [], h = a.cleanFutureSemesters(h, l, g), f = h.length >= 2 * (l - i + 1), x = function() {
                var r = t(e().mark((function t() {
                  var r, a, n, i, u;
                  return e().wrap((function(e) {
                    for (;;) switch (e.prev = e.next) {
                      case 0:
                        r = 0;
                      case 1:
                        if (!(r < h.length)) {
                          e.next = 22;
                          break
                        }
                        if (a = h[r], n = a.year < l || a.year === l && a.semester < g, i = 0 === a.courses.length || !a.success, !n || !i) {
                          e.next = 19;
                          break
                        }
                        return console.log("📌 发现历史空数据: ".concat(a.year, "年").concat(a.semester, "学期，准备重新请求")), e.prev = 7, e.next = 10, s.fetchSemesterData(a.year, a.semester, c, o);
                      case 10:
                        return (u = e.sent) && u.success && (h[r] = u, wx.setStorageSync("scoreList", h)), e.next = 14, new Promise((function(e) {
                          return setTimeout(e, 1e3)
                        }));
                      case 14:
                        e.next = 19;
                        break;
                      case 16:
                        e.prev = 16, e.t0 = e.catch(7), console.error("请求失败: ".concat(a.year, "年").concat(a.semester, "学期"), e.t0);
                      case 19:
                        r++, e.next = 1;
                        break;
                      case 22:
                      case "end":
                        return e.stop()
                    }
                  }), t, null, [
                    [7, 16]
                  ])
                })));
                return function() {
                  return r.apply(this, arguments)
                }
              }(), !f) {
              n.next = 52;
              break
            }
            return console.log("📌 缓存中存在所有学期数据"), n.next = 22, x();
          case 22:
            return n.prev = 22, wx.showNavigationBarLoading(), n.next = 26, s.fetchSemesterData(l, g, c, o);
          case 26:
            if (p = n.sent, wx.hideNavigationBarLoading(), !p || !p.success) {
              n.next = 42;
              break
            }
            return d = new Map, h.forEach((function(e) {
              var t = "".concat(e.year, "-").concat(e.semester);
              d.set(t, e)
            })), m = "".concat(p.year, "-").concat(p.semester), d.set(m, p), w = Array.from(d.values()), n.next = 36, a.fetchAndMergeGPA(w, c, i);
          case 36:
            (w = n.sent).sort((function(e, t) {
              return e.year !== t.year ? t.year - e.year : "2" === e.semester ? -1 : 1
            })), a.setData({
              scoreList: w.map((function(e) {
                return r(r({}, e), {}, {
                  isOpen: e.isOpen || !1
                })
              }))
            }), wx.setStorageSync("scoreList", w), n.next = 43;
            break;
          case 42:
            wx.showToast({
              title: "还没有更新哦",
              icon: "none"
            });
          case 43:
            n.next = 50;
            break;
          case 45:
            n.prev = 45, n.t0 = n.catch(22), wx.hideNavigationBarLoading(), console.error("请求当前学期数据失败:", n.t0), wx.showToast({
              title: "获取数据失败",
              icon: "none"
            });
          case 50:
            n.next = 65;
            break;
          case 52:
            console.log("📌 缓存中不存在所有学期数据，准备请求所有学期的数据"), S = e().mark((function t(r) {
              var a, n, i;
              return e().wrap((function(t) {
                for (;;) switch (t.prev = t.next) {
                  case 0:
                    a = e().mark((function t() {
                      var a, u, f, x, p, d;
                      return e().wrap((function(e) {
                        for (;;) switch (e.prev = e.next) {
                          case 0:
                            if (a = i[n], !(r === l && a > g)) {
                              e.next = 3;
                              break
                            }
                            return e.abrupt("return", "continue");
                          case 3:
                            if (u = h.find((function(e) {
                                return parseInt(e.year) === parseInt(r) && String(e.semester) === String(a)
                              })), f = r == l && a == g, !(u && u.success && u.courses.length > 0) || f) {
                              e.next = 8;
                              break
                            }
                            return console.log("跳过已存在的历史学期: ".concat(r, "-").concat(a)), e.abrupt("return", "continue");
                          case 8:
                            return e.prev = 8, (x = r == l && a == g) && wx.showNavigationBarLoading(), e.next = 13, s.fetchSemesterData(r, a, c, o);
                          case 13:
                            return p = e.sent, x && wx.hideNavigationBarLoading(), p && p.success ? (-1 !== (d = h.findIndex((function(e) {
                              return e.year === p.year && e.semester === p.semester
                            }))) ? h[d] = p : h.push(p), wx.setStorageSync("scoreList", h)) : (console.warn("学年 ".concat(r, " 学期 ").concat(a, " 获取失败，存储空值")), h.push({
                              year: r,
                              semester: a,
                              courses: [],
                              success: !1
                            }), wx.setStorageSync("scoreList", h)), e.next = 18, new Promise((function(e) {
                              return setTimeout(e, 1e3)
                            }));
                          case 18:
                            e.next = 25;
                            break;
                          case 20:
                            e.prev = 20, e.t0 = e.catch(8), console.error("请求失败: ".concat(r, "年").concat(a, "学期"), e.t0), h.push({
                              year: r,
                              semester: a,
                              courses: [],
                              success: !1
                            }), wx.setStorageSync("scoreList", h);
                          case 25:
                          case "end":
                            return e.stop()
                        }
                      }), t, null, [
                        [8, 20]
                      ])
                    })), n = 0, i = ["2", "1"];
                  case 2:
                    if (!(n < i.length)) {
                      t.next = 10;
                      break
                    }
                    return t.delegateYield(a(), "t0", 4);
                  case 4:
                    if ("continue" !== t.t0) {
                      t.next = 7;
                      break
                    }
                    return t.abrupt("continue", 7);
                  case 7:
                    n++, t.next = 2;
                    break;
                  case 10:
                  case "end":
                    return t.stop()
                }
              }), t)
            })), y = l;
          case 55:
            if (!(y >= i)) {
              n.next = 60;
              break
            }
            return n.delegateYield(S(y), "t1", 57);
          case 57:
            y--, n.next = 55;
            break;
          case 60:
            return h.sort((function(e, t) {
              return e.year !== t.year ? t.year - e.year : "2" === e.semester ? -1 : 1
            })), n.next = 63, a.fetchAndMergeGPA(h, c, i);
          case 63:
            h = n.sent, a.setData({
              scoreList: h.map((function(e) {
                return r(r({}, e), {}, {
                  isOpen: e.isOpen || !1
                })
              }))
            });
          case 65:
            a.setData({
              loading: !1
            });
          case 66:
          case "end":
            return n.stop()
        }
      }), n, null, [
        [22, 45]
      ])
    })))()
  },
  fetchAndMergeGPA: function(r, a, n) {
    var c = this;
    return t(e().mark((function t() {
      var o, i;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            return e.prev = 0, e.next = 3, s.fetchGPAData(a, wx.getStorageSync("password"));
          case 3:
            if (!(o = e.sent).success || !o.data) {
              e.next = 10;
              break
            }
            return i = o.data, c.setData({
              overallGPA: i.avg_gpa || "0.00",
              totalCredits: i.total_credits || 0,
              totalAvgScore: i.total_avg_score || "0.00"
            }), e.abrupt("return", s.mergeGPAData(r, i, n));
          case 10:
            return console.warn("获取绩点数据失败:", o.msg), e.abrupt("return", r);
          case 12:
            e.next = 18;
            break;
          case 14:
            return e.prev = 14, e.t0 = e.catch(0), console.error("获取绩点数据异常:", e.t0), e.abrupt("return", r);
          case 18:
          case "end":
            return e.stop()
        }
      }), t, null, [
        [0, 14]
      ])
    })))()
  },
  cleanFutureSemesters: function(e, t, r) {
    if (!e || 0 === e.length) return [];
    var a = e.filter((function(e) {
      return parseInt(e.year) < parseInt(t) || parseInt(e.year) === parseInt(t) && parseInt(e.semester) <= parseInt(r)
    }));
    return a.length < e.length && (console.log("📌 清理了 ".concat(e.length - a.length, " 条超过当前学期的缓存数据")), wx.setStorageSync("scoreList", a)), a
  },
  checkAndClearCache: function() {
    var e = this;
    try {
      var t = wx.getStorageSync("gradeCacheVersion"),
        r = c.getVersion("GRADE_CACHE_VERSION");
      if (console.log("成绩缓存版本: ".concat(t, ", 目标版本: ").concat(r)), t !== r) {
        console.log("开始清理成绩相关缓存...");
        var a = wx.getStorageSync("username"),
          n = wx.getStorageSync("password");
        wx.removeStorageSync("scoreList"), wx.removeStorageSync("gradeDetailCache"), a && wx.setStorageSync("username", a), n && wx.setStorageSync("password", n), wx.setStorageSync("gradeCacheVersion", r), console.log("成绩缓存清理完成，已设置为目标版本"), wx.showToast({
          title: "成绩缓存已更新",
          icon: "success",
          duration: 1500
        }), setTimeout((function() {
          e.getScoreData()
        }), 1500)
      } else console.log("成绩缓存版本已是最新，无需清理")
    } catch (e) {
      console.error("成绩缓存检查失败:", e)
    }
  }
});