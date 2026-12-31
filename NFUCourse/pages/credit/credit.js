require("../../@babel/runtime/helpers/Objectvalues");
var e = require("../../@babel/runtime/helpers/objectSpread2"),
  t = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  r = require("../../@babel/runtime/helpers/asyncToGenerator");
Page({
  data: {
    scoreList: [],
    courseSummary: [],
    totalCredits: 0,
    totalAllCredits: 0,
    totalCurrentCredits: 0,
    showBackButton: !0,
    isCourseListVisible: !1,
    currentCourses: [],
    expandedNatures: {},
    loading: !1
  },
  goBack: function() {
    wx.navigateBack()
  },
  onShow: function() {
    this.ensureAndLoadData()
  },
  ensureAndLoadData: function() {
    var e = this;
    return r(t().mark((function r() {
      var s, a, n, c, o, i, u, l, d, h, p, f, g;
      return t().wrap((function(r) {
        for (;;) switch (r.prev = r.next) {
          case 0:
            if (r.prev = 0, e.setData({
                loading: !0
              }), s = require("../../utils/pograde.js"), a = wx.getStorageSync("username"), n = wx.getStorageSync("password"), a && n) {
              r.next = 12;
              break
            }
            return c = wx.getStorageSync("scoreList") || [], e.setData({
              scoreList: c
            }), e.parseCourses(c), e.calculateTotalCredits(c), e.calculateCurrentCredits(), r.abrupt("return");
          case 12:
            if (o = s.getStartYear(a), i = s.getCurrentYearAndSemester(), u = i.currentYear, l = i.currentSemester, d = wx.getStorageSync("scoreList") || [], d = e.cleanFutureSemesters(d, u, l), h = 2 * (u - o + 1), !(Array.isArray(d) && d.length >= h)) {
              r.next = 23;
              break
            }
            return r.next = 21, e.refetchHistoricalEmptyData(d, s, a, n, u, l);
          case 21:
            r.next = 30;
            break;
          case 23:
            p = t().mark((function e(r) {
              var c, o, i;
              return t().wrap((function(e) {
                for (;;) switch (e.prev = e.next) {
                  case 0:
                    c = t().mark((function e() {
                      var c, h, p, f;
                      return t().wrap((function(e) {
                        for (;;) switch (e.prev = e.next) {
                          case 0:
                            if (c = i[o], !(r === u && parseInt(c) > parseInt(l))) {
                              e.next = 3;
                              break
                            }
                            return e.abrupt("return", "continue");
                          case 3:
                            if (r !== u || String(c) !== String(l)) {
                              e.next = 5;
                              break
                            }
                            return e.abrupt("return", "continue");
                          case 5:
                            if (!((h = d.find((function(e) {
                                return parseInt(e.year) === parseInt(r) && String(e.semester) === String(c)
                              }))) && h.success && (h.courses || []).length > 0)) {
                              e.next = 8;
                              break
                            }
                            return e.abrupt("return", "continue");
                          case 8:
                            return e.prev = 8, e.next = 11, s.fetchSemesterData(r, c, a, n);
                          case 11:
                            return (p = e.sent) && p.success ? (-1 !== (f = d.findIndex((function(e) {
                              return e.year === p.year && e.semester === p.semester
                            }))) ? d[f] = p : d.push(p), wx.setStorageSync("scoreList", d)) : (d.push({
                              year: r,
                              semester: c,
                              courses: [],
                              success: !1
                            }), wx.setStorageSync("scoreList", d)), e.next = 15, new Promise((function(e) {
                              return setTimeout(e, 1e3)
                            }));
                          case 15:
                            e.next = 21;
                            break;
                          case 17:
                            e.prev = 17, e.t0 = e.catch(8), d.push({
                              year: r,
                              semester: c,
                              courses: [],
                              success: !1
                            }), wx.setStorageSync("scoreList", d);
                          case 21:
                          case "end":
                            return e.stop()
                        }
                      }), e, null, [
                        [8, 17]
                      ])
                    })), o = 0, i = ["2", "1"];
                  case 2:
                    if (!(o < i.length)) {
                      e.next = 10;
                      break
                    }
                    return e.delegateYield(c(), "t0", 4);
                  case 4:
                    if ("continue" !== e.t0) {
                      e.next = 7;
                      break
                    }
                    return e.abrupt("continue", 7);
                  case 7:
                    o++, e.next = 2;
                    break;
                  case 10:
                  case "end":
                    return e.stop()
                }
              }), e)
            })), f = u;
          case 25:
            if (!(f >= o)) {
              r.next = 30;
              break
            }
            return r.delegateYield(p(f), "t0", 27);
          case 27:
            f--, r.next = 25;
            break;
          case 30:
            d.sort((function(e, t) {
              return e.year !== t.year ? t.year - e.year : "2" === e.semester ? -1 : 1
            })), e.setData({
              scoreList: d
            }), e.parseCourses(d), e.calculateTotalCredits(d), e.calculateCurrentCredits(), r.next = 46;
            break;
          case 37:
            r.prev = 37, r.t1 = r.catch(0), console.error("确保并加载数据失败:", r.t1), e.showErrorToast("获取成绩数据失败"), g = wx.getStorageSync("scoreList") || [], e.setData({
              scoreList: g
            }), e.parseCourses(g), e.calculateTotalCredits(g), e.calculateCurrentCredits();
          case 46:
            return r.prev = 46, e.setData({
              loading: !1
            }), r.finish(46);
          case 49:
          case "end":
            return r.stop()
        }
      }), r, null, [
        [0, 37, 46, 49]
      ])
    })))()
  },
  refetchHistoricalEmptyData: function(e, s, a, n, c, o) {
    return r(t().mark((function r() {
      var i, u, l, d, h;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            i = 0;
          case 1:
            if (!(i < e.length)) {
              t.next = 20;
              break
            }
            if (u = e[i], l = parseInt(u.year) < parseInt(c) || parseInt(u.year) === parseInt(c) && parseInt(u.semester) < parseInt(o), d = !u || !u.success || !(u.courses || []).length, !l || !d) {
              t.next = 17;
              break
            }
            return t.prev = 6, t.next = 9, s.fetchSemesterData(u.year, u.semester, a, n);
          case 9:
            return (h = t.sent) && h.success && (e[i] = h, wx.setStorageSync("scoreList", e)), t.next = 13, new Promise((function(e) {
              return setTimeout(e, 1e3)
            }));
          case 13:
            t.next = 17;
            break;
          case 15:
            t.prev = 15, t.t0 = t.catch(6);
          case 17:
            i++, t.next = 1;
            break;
          case 20:
          case "end":
            return t.stop()
        }
      }), r, null, [
        [6, 15]
      ])
    })))()
  },
  cleanFutureSemesters: function(e, t, r) {
    if (!e || 0 === e.length) return [];
    var s = e.filter((function(e) {
      return parseInt(e.year) < parseInt(t) || parseInt(e.year) === parseInt(t) && parseInt(e.semester) <= parseInt(r)
    }));
    return s.length < e.length && wx.setStorageSync("scoreList", s), s
  },
  loadCacheData: function() {
    try {
      var e = wx.getStorageSync("scoreList");
      if (!Array.isArray(e)) throw new Error("数据格式错误");
      this.setData({
        scoreList: e
      }), this.parseCourses(e), this.calculateTotalCredits(e), this.calculateCurrentCredits()
    } catch (e) {
      console.error("数据加载失败:", e), this.showErrorToast("数据加载失败")
    }
  },
  parseCourses: function(t) {
    var r = {},
      s = 0,
      a = new Set;
    (t || []).forEach((function(t) {
      (t.courses || []).forEach((function(t) {
        var n = t.name,
          c = void 0 === n ? "未命名课程" : n,
          o = t.nature,
          i = void 0 === o ? "未分类" : o,
          u = t.credit,
          l = void 0 === u ? "0" : u,
          d = i || "未分类",
          h = d.trim().toLowerCase().replace(/\s+/g, "_"),
          p = Math.max(0, parseFloat(l) || 0),
          f = "大学体育课" === d;
        !f && a.has(c) || (f || a.add(c), r[h] || (r[h] = {
          nature: h,
          totalCredits: 0,
          courses: []
        }), r[h].totalCredits += p, s += p, r[h].courses.push(e(e({}, t), {}, {
          credit: p.toFixed(1)
        })))
      }))
    }));
    var n = Object.values(r).sort((function(e, t) {
      return t.totalCredits - e.totalCredits
    }));
    this.setData({
      courseSummary: n,
      totalCredits: s
    }), 0 === n.length && this.showErrorToast("暂无课程数据")
  },
  calculateTotalCredits: function(e) {
    var t = 0,
      r = new Set;
    (e || []).forEach((function(e) {
      (e.courses || []).forEach((function(e) {
        var s = e.name,
          a = void 0 === s ? "未命名课程" : s,
          n = e.nature,
          c = void 0 === n ? "" : n,
          o = e.credit,
          i = void 0 === o ? "0" : o,
          u = Math.max(0, parseFloat(i) || 0),
          l = "大学体育课" === c;
        !l && r.has(a) || (l || r.add(a), t += u)
      }))
    })), this.setData({
      totalAllCredits: t
    })
  },
  calculateCurrentCredits: function() {
    try {
      var e, t, r = wx.getStorageSync("schedule");
      "string" == typeof r && (r = JSON.parse(r)), console.log("解析后的课表缓存数据:", r);
      var s = 0,
        a = new Set,
        n = [];
      null !== (e = r) && void 0 !== e && null !== (t = e.data) && void 0 !== t && t.courses && Array.isArray(r.data.courses) && r.data.courses.forEach((function(e) {
        var t = e.title || "未命名课程",
          r = parseFloat(e.credit) || 0;
        a.has(t) || (a.add(t), s += r, n.push({
          title: t,
          credit: r.toFixed(1)
        }))
      })), console.log("去重后的在修课程数:", a.size, "总学分:", s), this.setData({
        totalCurrentCredits: s,
        currentCourses: n
      })
    } catch (e) {
      console.error("计算在修学分失败:", e), this.showErrorToast("计算在修学分失败")
    }
  },
  toggleCourseList: function() {
    this.setData({
      isCourseListVisible: !this.data.isCourseListVisible
    })
  },
  toggleNature: function(t) {
    var r = t.currentTarget.dataset.nature,
      s = e({}, this.data.expandedNatures);
    s[r] = !s[r], this.setData({
      expandedNatures: s
    })
  },
  showErrorToast: function(e) {
    wx.showToast({
      title: e,
      icon: "error",
      duration: 2e3
    })
  }
});