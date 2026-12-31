require("../../@babel/runtime/helpers/Arrayincludes");
var t = require("../../@babel/runtime/helpers/toConsumableArray"),
  n = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  e = require("../../@babel/runtime/helpers/asyncToGenerator");
Component({
  properties: {
    show: {
      type: Boolean,
      value: !1
    }
  },
  data: {
    countdown: 6,
    countdownTimer: null,
    currentAnnouncementIndex: 0,
    confirmedAnnouncements: [],
    touchDirection: null,
    pageTimerStarted: !1,
    announcements: [],
    loading: !0
  },
  lifetimes: {
    attached: function() {
      console.log("=== 公告组件attached ==="), this.loadAnnouncements()
    },
    detached: function() {
      console.log("=== 公告组件detached ==="), this.clearTimer()
    }
  },
  observers: {
    show: function(t) {
      console.log("[公告] show属性变化:", t), t ? (this.setData({
        currentAnnouncementIndex: 0
      }), this.startCountdown(), console.log("[公告] 当前公告数据:", this.data.announcements), console.log("[公告] 公告数量:", this.data.announcements.length)) : this.clearTimer()
    }
  },
  methods: {
    loadAnnouncements: function() {
      var t = this;
      return e(n().mark((function e() {
        var o, a, r, c;
        return n().wrap((function(n) {
          for (;;) switch (n.prev = n.next) {
            case 0:
              if (console.log("=== 开始加载公告数据 ==="), n.prev = 1, o = require("../../utils/config.js"), a = o.getVersion("ANNOUNCEMENT_VERSION") || 1, console.log("[公告] 当前版本号:", a), r = wx.getStorageSync("announcement_cache"), console.log("[公告] 缓存数据:", r), !r || r.version !== a) {
                n.next = 12;
                break
              }
              return console.log("[公告] 使用缓存数据,缓存版本:", r.version), t.setData({
                announcements: r.announcements,
                loading: !1
              }), console.log("[公告] 缓存公告数量:", r.announcements.length), n.abrupt("return");
            case 12:
              return console.log("[公告] 缓存过期或不存在,从服务器获取..."), n.next = 15, t.fetchFromServer();
            case 15:
              c = n.sent, console.log("[公告] 服务器返回数据:", c), c ? (console.log("[公告] 服务器返回公告数量:", c.announcements ? c.announcements.length : 0), console.log("[公告] 公告详细数据:", JSON.stringify(c.announcements, null, 2)), t.setData({
                announcements: c.announcements || [],
                loading: !1
              }), wx.setStorageSync("announcement_cache", {
                version: a,
                announcements: c.announcements || [],
                cacheTime: Date.now()
              }), console.log("[公告] 已缓存最新数据")) : (console.error("[公告] 服务器返回数据为空"), t.setData({
                loading: !1
              })), n.next = 24;
              break;
            case 20:
              n.prev = 20, n.t0 = n.catch(1), console.error("[公告] 加载失败:", n.t0), t.setData({
                loading: !1
              });
            case 24:
            case "end":
              return n.stop()
          }
        }), e, null, [
          [1, 20]
        ])
      })))()
    },
    fetchFromServer: function() {
      return new Promise((function(t) {
        console.log("[公告] 开始请求API: http://127.0.0.1:8787/get_announcements"), wx.request({
          url: "http://127.0.0.1:8787/get_announcements?_t=".concat(Date.now()),
          method: "GET",
          success: function(n) {
            var e, o;
            (console.log("[公告] API请求成功"), console.log("[公告] HTTP状态码:", n.statusCode), console.log("[公告] 返回的完整数据:", n.data), n.data && 1e3 === n.data.code && n.data.data) ? (console.log("[公告] 数据格式正确,准备返回"), t(n.data.data)) : (console.error("[公告] 数据格式错误:"), console.error("  - code:", null === (e = n.data) || void 0 === e ? void 0 : e.code), console.error("  - data:", null === (o = n.data) || void 0 === o ? void 0 : o.data), t(null))
          },
          fail: function(n) {
            console.error("[公告] API请求失败:", n), console.error("  - 错误信息:", n.errMsg), t(null)
          }
        })
      }))
    },
    clearTimer: function() {
      this.data.countdownTimer && (clearInterval(this.data.countdownTimer), this.setData({
        countdownTimer: null
      }))
    },
    startCountdown: function() {
      var t = this;
      if (!this.data.pageTimerStarted) {
        this.clearTimer(), this.setData({
          pageTimerStarted: !0,
          countdown: 6
        });
        var n = setInterval((function() {
          var n = t.data.countdown;
          n > 0 ? t.setData({
            countdown: n - 1
          }) : t.clearTimer()
        }), 1e3);
        this.setData({
          countdownTimer: n
        })
      }
    },
    close: function() {
      var t = this;
      this.clearTimer(), this.triggerEvent("close"), setTimeout((function() {
        t.setData({
          countdown: 6,
          pageTimerStarted: !1
        })
      }), 300)
    },
    confirm: function() {
      var n, e = null === (n = this.data.announcements[this.data.currentAnnouncementIndex]) || void 0 === n ? void 0 : n.id,
        o = t(this.data.confirmedAnnouncements);
      e && !o.includes(e) && (o.push(e), this.setData({
        confirmedAnnouncements: o
      })), wx.vibrateShort && wx.vibrateShort({
        type: "light"
      }), this.data.announcements.filter((function(t) {
        return !o.includes(t.id)
      })).length > 0 ? this.nextAnnouncement() : (this.clearTimer(), this.triggerEvent("confirm"), this.setData({
        countdown: 6,
        pageTimerStarted: !1
      }))
    },
    vibrate: function() {
      wx.vibrateShort && wx.vibrateShort({
        type: "light"
      })
    },
    prevAnnouncement: function() {
      this.vibrate();
      var t = this.data.currentAnnouncementIndex,
        n = this.data.announcements.length;
      if (!(n <= 1)) {
        var e = t - 1;
        e < 0 && (e = n - 1), this.setData({
          currentAnnouncementIndex: e
        })
      }
    },
    nextAnnouncement: function() {
      this.vibrate();
      var t = this.data.currentAnnouncementIndex,
        n = this.data.announcements.length;
      if (!(n <= 1)) {
        var e = t + 1;
        e >= n && (e = 0), this.setData({
          currentAnnouncementIndex: e
        })
      }
    },
    handleTouchStart: function(t) {
      this.touchStartX = t.touches[0].clientX
    },
    handleTouchMove: function(t) {
      if (void 0 !== this.touchStartX) {
        this.touchStartY = t.touches[0].clientY;
        var n = t.touches[0].clientX - this.touchStartX;
        Math.abs(n) > Math.abs(t.touches[0].clientY - this.touchStartY) && this.setData({
          touchDirection: n > 0 ? "right" : "left"
        })
      }
    },
    handleTouchEnd: function(t) {
      if (void 0 !== this.touchStartX && this.data.touchDirection) {
        var n = t.changedTouches[0].clientX - this.touchStartX;
        Math.abs(n) > 50 && (n > 0 ? this.prevAnnouncement() : this.nextAnnouncement()), this.touchStartX = void 0, this.touchStartY = void 0, this.setData({
          touchDirection: null
        })
      }
    },
    onSwiperChange: function(t) {
      "touch" === t.detail.source && this.vibrate(), this.setData({
        currentAnnouncementIndex: t.detail.current
      })
    },
    goToAnnouncement: function(t) {
      this.vibrate(), this.setData({
        currentAnnouncementIndex: t.currentTarget.dataset.index
      })
    },
    previewImage: function(t) {
      var n = t.currentTarget.dataset.url,
        e = this.data.announcements[this.data.currentAnnouncementIndex].content.filter((function(t) {
          return "image" === t.type
        })).map((function(t) {
          return t.url
        }));
      0 !== e.length && (wx.vibrateShort && wx.vibrateShort({
        type: "light"
      }), wx.previewImage({
        urls: e,
        current: n || e[0]
      }))
    }
  }
});