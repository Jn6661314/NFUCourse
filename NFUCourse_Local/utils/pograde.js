var e = require("../@babel/runtime/helpers/regeneratorRuntime"),
  r = require("../@babel/runtime/helpers/objectSpread2"),
  t = require("../@babel/runtime/helpers/slicedToArray");
require("../@babel/runtime/helpers/Objectentries");
var n = require("../@babel/runtime/helpers/asyncToGenerator");

function a(e, r) {
  return c.apply(this, arguments)
}

function c() {
  return (c = n(e().mark((function r(t, n) {
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.abrupt("return", new Promise((function(e, r) {
            wx.request({
              url: t,
              method: "POST",
              header: {
                "Content-Type": "application/x-www-form-urlencoded"
              },
              data: n,
              success: e,
              fail: r
            })
          })));
        case 1:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function s(e, r, t, n) {
  return t.length > 0 ? (console.log("学年 ".concat(e, " 学期 ").concat(r, " 课程数据:"), t), {
    year: e,
    semester: r,
    courses: t.map((function(t) {
      return {
        year: e,
        semester: r,
        name: t.title,
        score: t.grade,
        grade_point: t.grade_point,
        teacher: t.teacher,
        nature: t.nature,
        credit: t.credit,
        jxb_id: t.jxb_id
      }
    })),
    success: !0
  }) : (console.warn("学年 ".concat(e, " 学期 ").concat(r, " 没有课程数据")), {
    year: e,
    semester: r,
    courses: [],
    success: !0
  })
}

function o(e, r, t, n) {
  return u.apply(this, arguments)
}

function u() {
  return (u = n(e().mark((function r(t, c, o, u) {
    return e().wrap((function(r) {
      for (;;) switch (r.prev = r.next) {
        case 0:
          return r.abrupt("return", new Promise(function() {
            var r = n(e().mark((function r(n) {
              var i, p, l, f, m;
              return e().wrap((function(e) {
                for (;;) switch (e.prev = e.next) {
                  case 0:
                    return e.prev = 0, e.next = 3, a("http://127.0.0.1:8787/get_grade/", {
                      username: o,
                      password: u,
                      year: t,
                      term: c
                    });
                  case 3:
                    if (p = e.sent, console.log("学年 ".concat(t, " 学期 ").concat(c, " 返回数据:"), p.data), !(l = null === (i = p.data) || void 0 === i ? void 0 : i.grades)) {
                      e.next = 27;
                      break
                    }
                    if (1e3 !== l.code) {
                      e.next = 14;
                      break
                    }
                    return m = (null === (f = l.data) || void 0 === f ? void 0 : f.courses) || [], e.next = 11, d();
                  case 11:
                    n(s(t, c, m)), e.next = 25;
                    break;
                  case 14:
                    if (1005 !== l.code) {
                      e.next = 21;
                      break
                    }
                    return console.warn("学年 ".concat(t, " 学期 ").concat(c, " 获取内容为空")), e.next = 18, d();
                  case 18:
                    n(s(t, c, [])), e.next = 25;
                    break;
                  case 21:
                    return console.warn("学年 ".concat(t, " 学期 ").concat(c, " 错误: ").concat(l.msg)), e.next = 24, d();
                  case 24:
                    n({
                      year: t,
                      semester: c,
                      courses: [],
                      success: !1
                    });
                  case 25:
                    e.next = 31;
                    break;
                  case 27:
                    return console.error("学年 ".concat(t, " 学期 ").concat(c, " 请求失败"), p), e.next = 30, d();
                  case 30:
                    n({
                      year: t,
                      semester: c,
                      courses: [],
                      success: !1
                    });
                  case 31:
                    e.next = 39;
                    break;
                  case 33:
                    return e.prev = 33, e.t0 = e.catch(0), console.error("学年 ".concat(t, " 学期 ").concat(c, " 请求失败"), e.t0), e.next = 38, d();
                  case 38:
                    n({
                      year: t,
                      semester: c,
                      courses: [],
                      success: !1
                    });
                  case 39:
                  case "end":
                    return e.stop()
                }
              }), r, null, [
                [0, 33]
              ])
            })));
            return function(e) {
              return r.apply(this, arguments)
            }
          }()));
        case 1:
        case "end":
          return r.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function i() {
  return (i = n(e().mark((function r(t, n) {
    var a, c, s, o;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          if (t && n) {
            e.next = 2;
            break
          }
          throw new Error("请先登录");
        case 2:
          if ((a = f(t)) && !(a > (new Date).getFullYear())) {
            e.next = 5;
            break
          }
          throw new Error("账号格式错误");
        case 5:
          if (c = m(), s = c.currentYear, console.log("📌 当前学年: ".concat(s)), o = wx.getStorageSync("scoreList") || [], !(o.length >= 2 * (s - a + 1))) {
            e.next = 14;
            break
          }
          return console.log("📌 缓存中存在所有学期数据"), e.abrupt("return", {
            cachedData: o,
            currentYear: s
          });
        case 14:
          return console.log("📌 缓存中不存在所有学期数据，准备请求所有学期的数据"), e.next = 17, p(o, a, s, t, n);
        case 17:
          return e.abrupt("return", {
            cachedData: o,
            currentYear: s
          });
        case 18:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function p(e, r, t, n, a) {
  return l.apply(this, arguments)
}

function l() {
  return (l = n(e().mark((function r(t, n, a, c, s) {
    var u, i, p, l, f, m, d, h;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          u = new Map, t.forEach((function(e) {
            var r = "".concat(e.year, "-").concat(e.semester);
            u.set(r, e)
          })), i = a;
        case 3:
          if (!(i >= n)) {
            e.next = 20;
            break
          }
          p = 0, l = ["2", "1"];
        case 5:
          if (!(p < l.length)) {
            e.next = 17;
            break
          }
          if (f = l[p], !(i === a && f > ((new Date).getMonth() >= 7 ? "1" : "2"))) {
            e.next = 9;
            break
          }
          return e.abrupt("continue", 14);
        case 9:
          return console.log("📌 请求学年 ".concat(i, " 学期 ").concat(f)), e.next = 12, o(i, f, c, s);
        case 12:
          (m = e.sent) && m.success ? (d = "".concat(m.year, "-").concat(m.semester), u.set(d, m)) : (console.warn("学年 ".concat(i, " 学期 ").concat(f, " 获取内容为空")), u.set("".concat(i, "-").concat(f), {
            year: i,
            semester: f,
            courses: [],
            success: !0
          }));
        case 14:
          p++, e.next = 5;
          break;
        case 17:
          i--, e.next = 3;
          break;
        case 20:
          return h = Array.from(u.values()), wx.setStorageSync("scoreList", h), e.abrupt("return", h);
        case 23:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function f(e) {
  var r = e.slice(0, 2);
  return 2e3 + parseInt(r, 10)
}

function m() {
  var e = new Date,
    r = e.getFullYear(),
    t = e.getMonth() + 1;
  return {
    currentYear: t >= 9 ? r : r - 1,
    currentSemester: t >= 3 && t <= 8 ? "2" : "1"
  }
}

function d() {
  return h.apply(this, arguments)
}

function h() {
  return (h = n(e().mark((function r() {
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.abrupt("return", new Promise((function(e) {
            var r = Math.floor(2e3 * Math.random()) + 1e3;
            setTimeout(e, r)
          })));
        case 1:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function w() {
  return (w = n(e().mark((function r(t, n) {
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.abrupt("return", new Promise((function(e, r) {
            wx.request({
              url: "http://127.0.0.1:8787/get_avg_gpa/",
              method: "POST",
              header: {
                "Content-Type": "application/x-www-form-urlencoded"
              },
              data: {
                username: t,
                password: n
              },
              success: function(r) {
                var t;
                r.data && 1e3 === r.data.code ? e({
                  success: !0,
                  data: r.data.data
                }) : e({
                  success: !1,
                  msg: (null === (t = r.data) || void 0 === t ? void 0 : t.msg) || "获取绩点失败"
                })
              },
              fail: function(r) {
                console.error("获取绩点失败:", r), e({
                  success: !1,
                  msg: "网络请求失败"
                })
              }
            })
          })));
        case 1:
        case "end":
          return e.stop()
      }
    }), r)
  })))).apply(this, arguments)
}

function b(e, r) {
  var t = parseInt(e);
  return {
    year: r + Math.floor((t - 1) / 2),
    semester: t % 2 == 0 ? "2" : "1"
  }
}
module.exports = {
  fetchSemesterData: o,
  getScoreData: function(e, r) {
    return i.apply(this, arguments)
  },
  requestAllSemestersData: p,
  getStartYear: f,
  getCurrentYearAndSemester: m,
  fetchGPAData: function(e, r) {
    return w.apply(this, arguments)
  },
  convertSemesterNumber: b,
  mergeGPAData: function(e, n, a) {
    if (!n || !n.semesters) return e;
    var c = {};
    return Object.entries(n.semesters).forEach((function(e) {
      var r = t(e, 2),
        n = r[0],
        s = r[1];
      if (null != s) {
        var o = b(n, a),
          u = o.year,
          i = o.semester,
          p = "".concat(u, "-").concat(i);
        c[p] = s
      }
    })), e.map((function(e) {
      var t = "".concat(e.year, "-").concat(e.semester);
      return r(r({}, e), {}, {
        averageGradePoint: c[t] || "0.00"
      })
    }))
  }
};