require("../@babel/runtime/helpers/Arrayincludes");
var e = require("../@babel/runtime/helpers/toConsumableArray"),
  t = require("../@babel/runtime/helpers/createForOfIteratorHelper"),
  n = require("../@babel/runtime/helpers/slicedToArray"),
  r = function(e) {
    var t = e.getFullYear(),
      n = (e.getMonth() + 1).toString().padStart(2, "0"),
      r = e.getDate().toString().padStart(2, "0");
    return "".concat(t, "-").concat(n, "-").concat(r)
  },
  i = {
    1: {
      time: "morning",
      index: 1,
      start: "08:00",
      end: "08:40"
    },
    2: {
      time: "morning",
      index: 2,
      start: "08:50",
      end: "09:30"
    },
    3: {
      time: "morning",
      index: 3,
      start: "09:45",
      end: "10:25"
    },
    4: {
      time: "morning",
      index: 4,
      start: "10:35",
      end: "11:15"
    },
    5: {
      time: "morning",
      index: 5,
      start: "11:20",
      end: "12:00"
    },
    6: {
      time: "afternoon",
      index: 6,
      start: "12:50",
      end: "13:30"
    },
    7: {
      time: "afternoon",
      index: 7,
      start: "13:40",
      end: "14:20"
    },
    8: {
      time: "afternoon",
      index: 8,
      start: "14:30",
      end: "15:10"
    },
    9: {
      time: "afternoon",
      index: 9,
      start: "15:15",
      end: "15:55"
    },
    10: {
      time: "afternoon",
      index: 10,
      start: "16:10",
      end: "16:50"
    },
    11: {
      time: "afternoon",
      index: 11,
      start: "16:55",
      end: "17:35"
    },
    12: {
      time: "evening",
      index: 12,
      start: "18:45",
      end: "19:25"
    },
    13: {
      time: "evening",
      index: 13,
      start: "19:30",
      end: "20:10"
    },
    14: {
      time: "evening",
      index: 14,
      start: "20:15",
      end: "20:55"
    },
    15: {
      time: "evening",
      index: 15,
      start: "21:05",
      end: "21:45"
    }
  };
module.exports = {
  getCurrWeekList: function(e) {
    var t = [],
      n = new Date(e),
      i = n.getDay(),
      a = 0 === i ? -6 : 1 - i;
    n.setDate(n.getDate() + a);
    for (var o = 0; o < 7; o++) {
      var s = new Date(n);
      s.setDate(n.getDate() + o), t.push(r(s))
    }
    return t
  },
  getCurrentWeek: function(e, t) {
    var r = e.split("-").map(Number),
      i = n(r, 3),
      a = i[0],
      o = i[1],
      s = i[2],
      l = new Date(a, o - 1, s),
      d = new Date(t);
    d.setHours(0, 0, 0, 0);
    var c = (d - l) / 864e5;
    return Math.floor(c / 7) + 1
  },
  formateDate: r,
  scheduleHtmlParser: function(n, r) {
    var a, o = {
        morning: [],
        afternoon: [],
        evening: []
      },
      s = ["#CDB4DB", "#FFC8DD", "#FFAFCC", "#BDE0FE", "#A2D2FF", "#91dbb0"],
      l = 0,
      d = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"],
      c = t(n);
    try {
      var f = function() {
        var n = a.value,
          c = n.title || "未知课程",
          f = n.place || "未知教室",
          m = n.teacher || "未知教师",
          u = n.credit || "未知学分",
          g = n.sessions || "未知节数",
          x = n.time || "未知时间",
          h = d[n.weekday % 7 == 0 ? 0 : n.weekday],
          v = n.weekday % 7 == 0 ? 7 : n.weekday % 7,
          y = n.list_sessions;
        if (!n.list_weeks.includes(r)) return "continue";
        var b, p = {},
          w = t(y);
        try {
          for (w.s(); !(b = w.n()).done;) {
            var k = b.value,
              D = i[k];
            if (D) {
              var L = D.time;
              p[L] || (p[L] = []), p[L].push(k)
            }
          }
        } catch (e) {
          w.e(e)
        } finally {
          w.f()
        }
        var F, C = Object.keys(p).length > 1,
          A = (F = s[l], l = (l + 1) % s.length, F),
          S = 0,
          E = 0,
          M = !1,
          N = !1;
        if (C) {
          S = y.length;
          var O = e(y).sort((function(e, t) {
            return e - t
          })).slice(1);
          E = O.length, M = !0;
          for (var q = 1; q < O.length; q++)
            if (O[q] !== O[q - 1] + 1) {
              M = !1;
              break
            } var B = !1,
            H = {};
          O.forEach((function(e) {
            var t = i[e];
            if (t) {
              var n = t.time;
              H[n] = (H[n] || 0) + 1, H[n] >= 2 && (B = !0)
            }
          })), N = E >= 2 && M && B
        }
        Object.keys(p).forEach((function(t) {
          var n = p[t];
          n.sort((function(e, t) {
            return e - t
          }));
          var r = n[0],
            a = i[r];
          if (a) {
            for (var s = 1, l = 1; l < n.length && n[l] === n[l - 1] + 1; l++) s++;
            var d = n[n.length - 1],
              y = i[d],
              b = !1;
            if (C) b = r === Object.keys(p).map((function(t) {
              return Math.min.apply(Math, e(p[t]))
            })).sort((function(e, t) {
              return e - t
            }))[0];
            var w = {
              color: A,
              index: a.index,
              timeStart: a.start,
              timeEnd: y.end,
              day: v,
              sub: c,
              tec: m,
              add: f,
              weekday: h,
              time: x,
              sessions: g,
              credit: u,
              start: r,
              step: s,
              isLast: [5, 11, 15].includes(r),
              height: [3, 9, 13].includes(r) && 3 === s ? 100 : 60,
              isCrossPeriod: C,
              isFirstPeriod: b,
              totalSessions: S,
              remainingSessions: E,
              isRemainingContinuous: M,
              shouldShowTeacher: N
            };
            o[t].push(w)
          }
        }))
      };
      for (c.s(); !(a = c.n()).done;) f()
    } catch (e) {
      c.e(e)
    } finally {
      c.f()
    }
    return o
  },
  generateDynamicPostmark: function() {
    var e = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : "NFU",
      t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : "ZERONIGHT",
      n = (new Date).getFullYear(),
      r = '\n    <?xml version="1.0" encoding="UTF-8"?>\n    <svg width="130" height="130" viewBox="0 0 130 130" xmlns="http://www.w3.org/2000/svg">\n      \x3c!-- 邮戳外圈 --\x3e\n      <circle cx="65" cy="65" r="60" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="2.5" stroke-dasharray="6 4" />\n      \n      \x3c!-- 内部圆形 --\x3e\n      <circle cx="65" cy="65" r="45" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.5" />\n      \n      \x3c!-- 星期文字 --\x3e\n      <text x="65" y="75" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="rgba(255,255,255,0.85)" text-anchor="middle" letter-spacing="1">'.concat(e, '</text>\n      \n      \x3c!-- 日期文字 --\x3e\n      <text x="65" y="97" font-family="Arial, sans-serif" font-size="12" fill="rgba(255,255,255,0.75)" text-anchor="middle">').concat(n, '</text>\n      \n      \x3c!-- 装饰线条 --\x3e\n      <line x1="30" y1="52" x2="100" y2="52" stroke="rgba(255,255,255,0.6)" stroke-width="1.5" />\n      <line x1="30" y1="83" x2="100" y2="83" stroke="rgba(255,255,255,0.6)" stroke-width="1.5" />\n      \n      \x3c!-- 邮戳上方文字 --\x3e\n      <text x="65" y="45" font-family="Arial, sans-serif" font-size="10" fill="rgba(255,255,255,0.7)" text-anchor="middle" letter-spacing="1">').concat(t, '</text>\n      \n      \x3c!-- 装饰星星 --\x3e\n      <path d="M20,40 L23,46 L30,47 L25,52 L26,59 L20,56 L14,59 L15,52 L10,47 L17,46 Z" fill="rgba(255,255,255,0.5)" transform="scale(0.7)" />\n      <path d="M100,25 L103,31 L110,32 L105,37 L106,44 L100,41 L94,44 L95,37 L90,32 L97,31 Z" fill="rgba(255,255,255,0.5)" transform="scale(0.6)" />\n    </svg>\n  '),
      i = encodeURIComponent(r.trim());
    return "data:image/svg+xml,".concat(i)
  },
  formatDecimal: function(e) {
    var t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : 2;
    if (null == e || "" === e) return "";
    var n = "string" == typeof e ? parseFloat(e) : e;
    return isNaN(n) ? "" : n.toFixed(t)
  }
};