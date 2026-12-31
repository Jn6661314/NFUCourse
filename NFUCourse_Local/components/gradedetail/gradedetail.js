var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../../@babel/runtime/helpers/objectSpread2"),
  a = require("../../@babel/runtime/helpers/asyncToGenerator"),
  r = require("../../utils/config");
Component({
  options: {
    styleIsolation: "apply-shared"
  },
  properties: {
    show: {
      type: Boolean,
      value: !1
    },
    courseInfo: {
      type: Object,
      value: null
    }
  },
  data: {
    loading: !1,
    detailData: null,
    detailCache: {}
  },
  lifetimes: {
    attached: function() {
      this.checkAndClearDetailCache();
      var e = wx.getStorageSync("gradeDetailCache") || {};
      this.setData({
        detailCache: e
      })
    }
  },
  observers: {
    "show, courseInfo": function(e, t) {
      e && t && this.fetchGradeDetail()
    }
  },
  methods: {
    stopPropagation: function() {},
    onMaskTap: function() {
      this.triggerEvent("close")
    },
    onClose: function() {
      this.triggerEvent("close")
    },
    fetchGradeDetail: function() {
      var r = this;
      return a(e().mark((function a() {
        var o, n, c, s, i, l, u, d, g, h, p, m, w, f;
        return e().wrap((function(e) {
          for (;;) switch (e.prev = e.next) {
            case 0:
              if (o = r.properties.courseInfo) {
                e.next = 3;
                break
              }
              return e.abrupt("return");
            case 3:
              if (console.log("接收到的课程信息:", o), n = o.year, c = o.semester, s = o.name, i = o.jxb_id, "1" == c ? "3" : "12", i) {
                e.next = 10;
                break
              }
              return wx.showToast({
                title: "暂无详细成绩信息",
                icon: "none"
              }), r.triggerEvent("close"), e.abrupt("return");
            case 10:
              if (l = "1" == c ? "3" : "12", u = "".concat(n, "_").concat(l, "_").concat(i, "_").concat(s), !r.data.detailCache[u]) {
                e.next = 18;
                break
              }
              return console.log("📌 使用缓存的成绩详情:", u), (d = r.data.detailCache[u]).term && (d.termText = 3 === d.term ? "1" : "2"), r.setData({
                detailData: d,
                loading: !1
              }), e.abrupt("return");
            case 18:
              if (r.setData({
                  loading: !0
                }), e.prev = 19, g = wx.getStorageSync("username"), h = wx.getStorageSync("password"), g && h) {
                e.next = 26;
                break
              }
              return wx.showToast({
                title: "请先登录",
                icon: "none"
              }), r.triggerEvent("close"), e.abrupt("return");
            case 26:
              return console.log("📤 发送成绩详情请求参数:", {
                username: g,
                password: h,
                jxb_id: i,
                year: n,
                term: l,
                kcmc: s
              }), e.next = 29, r.makeRequest("http://127.0.0.1:8787/get_grade_detail/", {
                username: g,
                password: h,
                jxb_id: i,
                year: n,
                term: l,
                kcmc: s
              });
            case 29:
              p = e.sent, console.log("📊 成绩详情接口返回:", p), 200 === p.statusCode && p.data && 1e3 === p.data.code ? ((m = p.data.data).term && (m.termText = 3 === m.term ? "1" : "2"), (w = t({}, r.data.detailCache))[u] = m, r.setData({
                detailCache: w,
                detailData: m,
                loading: !1
              }), wx.setStorageSync("gradeDetailCache", w)) : (wx.showToast({
                title: (null === (f = p.data) || void 0 === f ? void 0 : f.msg) || "获取详情失败",
                icon: "none"
              }), r.setData({
                loading: !1
              }), r.triggerEvent("close")), e.next = 40;
              break;
            case 34:
              e.prev = 34, e.t0 = e.catch(19), console.error("❌ 获取成绩详情失败:", e.t0), wx.showToast({
                title: "网络错误",
                icon: "none"
              }), r.setData({
                loading: !1
              }), r.triggerEvent("close");
            case 40:
            case "end":
              return e.stop()
          }
        }), a, null, [
          [19, 34]
        ])
      })))()
    },
    makeRequest: function(e, t) {
      return new Promise((function(a, r) {
        wx.request({
          url: e,
          method: "POST",
          header: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          data: t,
          success: a,
          fail: r
        })
      }))
    },
    checkAndClearDetailCache: function() {
      try {
        var e = wx.getStorageSync("gradeDetailCacheVersion"),
          t = r.getVersion("GRADE_DETAIL_CACHE_VERSION");
        if (console.log("成绩详情缓存版本: ".concat(e, ", 目标版本: ").concat(t)), e && e === t) console.log("成绩详情缓存版本已是最新，无需清理");
        else {
          console.log("开始清理成绩详情相关缓存...");
          wx.getStorageSync("gradeDetailCache");
          wx.removeStorageSync("gradeDetailCache"), wx.setStorageSync("gradeDetailCacheVersion", t), console.log("成绩详情缓存清理完成，已设置为目标版本")
        }
      } catch (e) {
        console.error("成绩详情缓存检查失败:", e)
      }
    }
  }
});