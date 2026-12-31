var e = require("../@babel/runtime/helpers/regeneratorRuntime"),
  r = require("../@babel/runtime/helpers/asyncToGenerator");

function t(e, r) {
  return n.apply(this, arguments)
}

function n() {
  return (n = r(e().mark((function r(t, n) {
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

function a(e, r, t, n) {
  return t.length > 0 ? (console.log("学年 ".concat(e, " 学期 ").concat(r, " 课程数据:"), t), {
    year: n.data.year,
    semester: n.data.term,
    courses: t.map((function(e) {
      return {
        name: e.title,
        score: e.grade,
        grade_point: e.grade_point,
        teacher: e.teacher,
        nature: e.nature,
        credit: e.credit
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

function c() {
  return (c = r(e().mark((function r(n, c, s, o) {
    var u, i, p, l, d;
    return e().wrap((function(e) {
      for (;;) switch (e.prev = e.next) {
        case 0:
          return e.prev = 0, e.next = 3, t("http://127.0.0.1:8787/get_grade/", {
            username: n,
            password: c,
            year: s,
            term: o
          });
        case 3:
          if (i = e.sent, console.log("学年 ".concat(s, " 学期 ").concat(o, " 返回数据:"), i.data), !(p = null === (u = i.data) || void 0 === u ? void 0 : u.grades)) {
            e.next = 21;
            break
          }
          if (1e3 !== p.code) {
            e.next = 12;
            break
          }
          return d = (null === (l = p.data) || void 0 === l ? void 0 : l.courses) || [], e.abrupt("return", a(s, o, d, p));
        case 12:
          if (1005 !== p.code) {
            e.next = 17;
            break
          }
          return console.warn("学年 ".concat(s, " 学期 ").concat(o, " 获取内容为空")), e.abrupt("return", a(s, o, [], p));
        case 17:
          return console.warn("学年 ".concat(s, " 学期 ").concat(o, " 错误: ").concat(p.msg)), e.abrupt("return", {
            year: s,
            semester: o,
            courses: [],
            success: !1
          });
        case 19:
          e.next = 23;
          break;
        case 21:
          return console.error("学年 ".concat(s, " 学期 ").concat(o, " 请求失败"), i), e.abrupt("return", {
            year: s,
            semester: o,
            courses: [],
            success: !1
          });
        case 23:
          e.next = 29;
          break;
        case 25:
          return e.prev = 25, e.t0 = e.catch(0), console.error("学年 ".concat(s, " 学期 ").concat(o, " 请求失败"), e.t0), e.abrupt("return", {
            year: s,
            semester: o,
            courses: [],
            success: !1
          });
        case 29:
        case "end":
          return e.stop()
      }
    }), r, null, [
      [0, 25]
    ])
  })))).apply(this, arguments)
}
module.exports = {
  fetchCourses: function(e, r, t, n) {
    return c.apply(this, arguments)
  },
  getStartYear: function(e) {
    var r = e.slice(0, 2);
    return 2e3 + parseInt(r, 10)
  },
  getCurrentYearAndSemester: function() {
    var e, r, t = new Date,
      n = t.getFullYear(),
      a = t.getMonth() + 1;
    return a >= 9 ? (e = n, r = "1") : 1 === a ? (e = n - 1, r = "1") : (e = n - 1, r = "2"), {
      currentYear: e,
      currentSemester: r
    }
  }
};