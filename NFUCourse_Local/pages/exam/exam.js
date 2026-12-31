var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../../@babel/runtime/helpers/asyncToGenerator");
Page({
  data: {
    examList: [],
    loading: !1,
    errorMessage: "",
    showBackButton: !0,
    studentInfo: null,
    termInfo: null
  },
  goBack: function() {
    wx.navigateBack()
  },
  isExamExpired: function(e) {
    try {
      var t = e.split("(")[0],
        a = new Date(t);
      a.setHours(0, 0, 0, 0);
      var r = new Date;
      return r.setHours(0, 0, 0, 0), a < r
    } catch (e) {
      return console.error("日期格式解析错误:", e), !1
    }
  },
  fetchExamData: function(a, r) {
    return t(e().mark((function t() {
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            return e.abrupt("return", new Promise((function(e, t) {
              wx.request({
                url: "http://127.0.0.1:8787/get_exam/",
                method: "POST",
                header: {
                  "Content-Type": "application/json",
                  "Cache-Control": "no-cache, no-store, must-revalidate"
                },
                data: {
                  username: a,
                  password: r,
                  timestamp: (new Date).getTime()
                },
                success: function(a) {
                  console.log("服务器返回的数据:", a), 200 === a.statusCode ? (console.log("考试日程获取成功:", a.data), e(a.data)) : (console.error("获取考试日程失败:", a.data.detail), t(a.data.detail || "获取考试日程失败"))
                },
                fail: function(e) {
                  console.error("网络请求失败:", e), t("网络错误，请检查网络连接")
                }
              })
            })));
          case 1:
          case "end":
            return e.stop()
        }
      }), t)
    })))()
  },
  getExamSchedule: function() {
    var a = this;
    return t(e().mark((function t() {
      var r, n, o, s, c, u, i;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            if (a.setData({
                loading: !0,
                errorMessage: ""
              }), r = wx.getStorageSync("username"), n = wx.getStorageSync("password"), r && n) {
              e.next = 7;
              break
            }
            return console.warn("缓存中没有找到用户名或密码"), a.setData({
              errorMessage: "请先登录以获取考试日程",
              loading: !1
            }), e.abrupt("return");
          case 7:
            return console.log("正在发送请求...", {
              username: r
            }), e.prev = 8, e.next = 11, a.fetchExamData(r, n);
          case 11:
            1e3 === (o = e.sent).code ? (s = o.data, c = {
              name: s.name,
              sid: s.sid
            }, u = {
              year: s.year,
              term: s.term
            }, s.courses && s.courses.length > 0 && (i = s.courses.map((function(e) {
              var t = a.isExamExpired(e.time);
              return {
                courseId: e.course_id,
                courseName: e.title,
                examTime: e.time,
                location: "".concat(e.xq, " ").concat(e.location),
                seatNumber: e.zwh || "未分配",
                examInfo: e,
                isExpired: t
              }
            }))).length > 0 ? a.setData({
              examList: i,
              studentInfo: c,
              termInfo: u,
              loading: !1
            }) : a.setData({
              studentInfo: c,
              termInfo: u,
              errorMessage: "暂时没有考试安排哦~",
              loading: !1
            })) : 1005 === o.code ? a.setData({
              errorMessage: "暂时没有考试安排哦~",
              loading: !1
            }) : a.setData({
              errorMessage: o.msg || "获取考试信息失败",
              loading: !1
            }), e.next = 18;
            break;
          case 15:
            e.prev = 15, e.t0 = e.catch(8), a.setData({
              errorMessage: e.t0,
              loading: !1
            });
          case 18:
          case "end":
            return e.stop()
        }
      }), t, null, [
        [8, 15]
      ])
    })))()
  },
  onLoad: function() {
    console.log("页面加载，尝试获取考试日程..."), this.getExamSchedule()
  }
});