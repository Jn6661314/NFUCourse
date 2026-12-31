var t, e, a = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  n = require("../../@babel/runtime/helpers/asyncToGenerator"),
  o = require("../../@babel/runtime/helpers/objectSpread2"),
  i = require("pinyin-pro"),
  r = (require("../../utils/getopenid"), require("../../utils/config"));
Page({
  onPageScroll: function(t) {
    t.scrollTop < 0 && wx.pageScrollTo({
      scrollTop: 0,
      duration: 0
    })
  },
  onTouchMove: function(t) {
    var e = t.touches[0];
    return !(e && e.clientY < 0) || (t.preventDefault(), !1)
  },
  data: {
    gradientStyle: "",
    oldGradientStyle: "",
    isTransitioning: !1,
    showBottomToast: !1,
    showStartTimePopup: !1,
    emoji: "",
    emojiAnimation: {},
    user: {
      name: "Harry Marsh",
      avatar: null !== (t = wx.getStorageSync("userAvatar")) && void 0 !== t ? t : "/images/avatar.jpg"
    },
    showDateToast: !1,
    toastDate: "",
    toastEmoji: "✨",
    toastTitle: "",
    settings: [{
      name: "My Account | 账户",
      icon: "/images/account.png",
      path: "/pages/person/person"
    }, {
      name: "StartTime | 学期时间",
      icon: "/images/starttime.png",
      path: "",
      bindtap: "openStartTimePopup"
    }, {
      name: "Notifications | 课程提醒",
      key: "notifications",
      value: null === (e = wx.getStorageSync("notifications")) || void 0 === e || e,
      type: "switch",
      icon: "/images/notification.png"
    }, {
      name: "Privacy | 隐私",
      icon: "/images/security.png",
      path: "/pages/privacy/privacy"
    }, {
      name: "Manual | 手册",
      icon: "/images/manual.png",
      path: "/pages/manual/manual"
    }, {
      name: "About | 关于",
      icon: "/images/about.png",
      path: "/pages/about/about"
    }],
    days: 0,
    hours: 0,
    minutes: 0,
    timer: null,
    selectedDate: "",
    editingName: !1
  },
  handleSubscribeClick: function() {
    var t = this;
    wx.requestSubscribeMessage({
      tmplIds: ["tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo"],
      success: function(e) {
        console.log("订阅授权结果：", e), "accept" === e.tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo && t.showBottomToast()
      },
      fail: function(t) {
        console.warn("订阅失败：", t)
      }
    })
  },
  showBottomToast: function() {
    var t = this;
    console.log("显示底部弹窗"), this.setData({
      showBottomToast: !0
    }), setTimeout((function() {
      t.setData({
        showBottomToast: !1
      })
    }), 2e3)
  },
  toggleSwitchManual: function(t) {
    var e = this,
      a = t.currentTarget.dataset.key,
      n = !this.data.settings.find((function(t) {
        return t.key === a
      })).value,
      o = wx.getStorageSync("schedule");
    "notifications" === a && n ? wx.requestSubscribeMessage({
      tmplIds: ["tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo"],
      success: function(t) {
        "accept" === t.tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo ? (e.updateSwitchState(a, n), wx.setStorageSync("notifications", !0), wx.request({
          url: "http://127.0.0.1:8787/upload_schedule",
          method: "POST",
          data: {
            schedule: o,
            openid: wx.getStorageSync("openid")
          },
          success: function(t) {},
          fail: function(t) {
            console.error("上传课表失败：", t), wx.showToast({
              title: "上传失败",
              icon: "none"
            })
          }
        }), e.setData({
          showCustomToast: !0
        }), setTimeout((function() {
          e.setData({
            showCustomToast: !1
          })
        }), 1500)) : wx.showToast({
          title: "订阅失败",
          icon: "none"
        })
      },
      fail: function(t) {
        console.error("订阅请求失败：", t), wx.showToast({
          title: "订阅失败",
          icon: "none"
        })
      }
    }) : (this.updateSwitchState(a, n), wx.setStorageSync("notifications", n), wx.request({
      url: "http://127.0.0.1:8787/delete_schedule",
      method: "POST",
      data: {
        openid: wx.getStorageSync("openid")
      },
      success: function(t) {
        wx.showToast({
          title: "课程提醒已取消",
          icon: "none"
        })
      },
      fail: function(t) {
        console.error("删除课表失败：", t), wx.showToast({
          title: "删除失败",
          icon: "none"
        })
      }
    }))
  },
  updateSwitchState: function(t, e) {
    var a = this.data.settings.map((function(a) {
      return a.key === t ? o(o({}, a), {}, {
        value: e
      }) : a
    }));
    this.setData({
      settings: a
    }), wx.setStorageSync(t, e)
  },
  openStartTimePopup: function() {
    console.log("StartTime clicked");
    var t = r.getConfig().SEMESTER_START_DATE,
      e = wx.getStorageSync("semesterStartDate") || t;
    this.setData({
      showStartTimePopup: !0,
      selectedDate: e
    })
  },
  closeStartTimePopup: function() {
    this.setData({
      showStartTimePopup: !1
    })
  },
  handleStartTimeSelect: function(t) {
    var e = this,
      a = t.detail.value;
    console.log("开始的时间:", a), this.setData({
      selectedDate: a
    }), wx.setStorageSync("semesterStartDate", a), wx.setStorageSync("semesterStartDateBaseline", r.getConfig().SEMESTER_START_DATE);
    var n = ["✨", "🌟", "💫", "🌈", "💕", "🎀", "🎉", "🥳", "🌸", "🦄", "🍀"],
      o = n[Math.floor(Math.random() * n.length)],
      i = new Date(a),
      s = i.getFullYear(),
      c = (i.toLocaleString("en-US", {
        month: "short"
      }), i.getDate()),
      u = (i.toLocaleString("en-US", {
        weekday: "short"
      }), ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][i.getDay()]),
      l = i.getMonth() + 1;
    this.setData({
      toastDate: "".concat(u, "，").concat(s, "年").concat(l, "月").concat(c, "日"),
      showDateToast: !0,
      toastEmoji: o,
      toastTitle: "开学日期设置成功啦～"
    }), setTimeout((function() {
      e.setData({
        showDateToast: !1
      })
    }), 3e3), this.closeStartTimePopup()
  },
  generateRandomEmoji: function() {
    var t = this,
      e = ["😍", "☺️", "🤗", "🥰", "🥳", "😻", "💖", "🧂", "🌈", "📸", "🫨", "🥵️", "🧸", "👄", "🤣", "😄", "👀", "🎂", "🌦️", "😇"],
      a = e[Math.floor(Math.random() * e.length)];
    this.setData({
      emojiAnimation: null,
      emoji: ""
    }, (function() {
      setTimeout((function() {
        var e = wx.createAnimation({
          duration: 2e3,
          timingFunction: "ease-out"
        });
        e.scale(2).opacity(1).step().scale(0).opacity(0).step(), t.setData({
          emoji: a,
          emojiAnimation: e.export()
        })
      }), 40)
    }))
  },
  animateEmoji: function() {
    var t = this,
      e = wx.createAnimation({
        duration: 1e3,
        timingFunction: "ease-out",
        transformOrigin: "center center"
      });
    e.opacity(0).scale(0).step({
      duration: 0
    }), e.opacity(1).scale(2).step(), this.setData({
      emojiAnimation: e.export()
    }), console.log("动画数据: ", this.data.emojiAnimation), setTimeout((function() {
      t.setData({
        emoji: ""
      })
    }), 1500)
  },
  updateStartTimeSetting: function(t) {
    var e = this.data.settings.map((function(e) {
      return "StartTime" === e.name ? o(o({}, e), {}, {
        name: "StartTime: ".concat(t)
      }) : e
    }));
    this.setData({
      settings: e
    })
  },
  formatDate: function(t) {
    return new Date(t).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    })
  },
  onLoad: function() {
    var t = this;
    return n(a().mark((function e() {
      return a().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            return t.setRandomGradient(), t.startTimer(), e.next = 4, t.loadUserData();
          case 4:
            t.ensureDefaultAvatar();
          case 5:
          case "end":
            return e.stop()
        }
      }), e)
    })))()
  },
  ensureDefaultAvatar: function() {
    wx.getStorageSync("userAvatar") || this.setDefaultAvatar()
  },
  onShow: function() {
    var t = this;
    setTimeout((function() {
      t.setRandomGradient()
    }), 300), wx.getStorageSync("openid") || (console.log("⚠️ openid 缓存为空，开始获取 openid..."), wx.login({
      success: function(t) {
        t.code ? (console.log("获取到的 code:", t.code), wx.request({
          url: "http://127.0.0.1:8787/get_openid",
          method: "POST",
          data: {
            code: t.code
          },
          success: function(t) {
            t.data.openid ? (wx.setStorageSync("openid", t.data.openid), console.log("✅ 获取并存储 openid:", t.data.openid)) : console.error("❌ 获取 openid 失败:", t.data.error)
          },
          fail: function(t) {
            console.error("请求失败:", t)
          }
        })) : console.error("wx.login 失败！" + t.errMsg)
      },
      fail: function(t) {
        console.error("wx.login 调用失败:", t)
      }
    }))
  },
  loadUserData: function() {
    var t = this;
    return n(a().mark((function e() {
      var n, o, r, s, c, u;
      return a().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            if (n = wx.getStorageSync("schedule")) {
              e.next = 4;
              break
            }
            return console.warn("⚠️ 课表数据为空！"), e.abrupt("return");
          case 4:
            if (e.prev = 4, r = JSON.parse(n), s = (null === (o = r.data) || void 0 === o ? void 0 : o.name) || "未知", console.log("📌 学生姓名:", s), !(c = wx.getStorageSync("pinyinName"))) {
              e.next = 13;
              break
            }
            return console.log("📌 读取缓存的拼音姓名:", c), t.setData({
              "user.name": c
            }), e.abrupt("return");
          case 13:
            u = (0, i.pinyin)(s, {
              toneType: "none"
            }).split(" ").map((function(t) {
              return t.charAt(0).toUpperCase() + t.slice(1)
            })).join(" "), console.log("📌 转换后拼音姓名:", u), wx.setStorageSync("pinyinName", u), t.setData({
              "user.name": u
            }), e.next = 22;
            break;
          case 19:
            e.prev = 19, e.t0 = e.catch(4), console.error("❌ 解析课表数据出错:", e.t0);
          case 22:
          case "end":
            return e.stop()
        }
      }), e, null, [
        [4, 19]
      ])
    })))()
  },
  startEditName: function() {
    this.setData({
      editingName: !0
    })
  },
  finishEditName: function(t) {
    var e = (t.detail.value || "").trim();
    e ? (wx.setStorageSync("pinyinName", e), this.setData({
      "user.name": e
    })) : this.loadDefaultUserName(), this.setData({
      editingName: !1
    })
  },
  loadDefaultUserName: function() {
    var t = wx.getStorageSync("pinyinName");
    if (t) this.setData({
      "user.name": t
    });
    else {
      var e = wx.getStorageSync("schedule");
      if (e) try {
        var a, n = (null === (a = JSON.parse(e).data) || void 0 === a ? void 0 : a.name) || "Harry Marsh",
          o = (0, i.pinyin)(n, {
            toneType: "none"
          }).split(" ").map((function(t) {
            return t.charAt(0).toUpperCase() + t.slice(1)
          })).join(" ");
        wx.setStorageSync("pinyinName", o), this.setData({
          "user.name": o
        })
      } catch (t) {
        this.setData({
          "user.name": "Harry Marsh"
        })
      } else this.setData({
        "user.name": "Harry Marsh"
      })
    }
  },
  onUnload: function() {
    this.data.timer && (clearInterval(this.data.timer), this.setData({
      timer: null
    }))
  },
  startTimer: function() {
    var t = this,
      e = new Date(2025, 2, 21);
    this.updateTimer(e);
    var a = setInterval((function() {
      t.updateTimer(e)
    }), 6e4);
    this.setData({
      timer: a
    })
  },
  updateTimer: function(t) {
    var e = new Date - t,
      a = Math.floor(e / 864e5),
      n = Math.floor(e / 36e5 % 24),
      o = Math.floor(e / 6e4 % 60);
    this.setData({
      days: a,
      hours: n,
      minutes: o
    })
  },
  setRandomGradient: function() {
    var t, e = this,
      a = ["linear-gradient(to right, rgb(254, 202, 202), rgb(254, 240, 138))", "linear-gradient(to right, rgb(186, 230, 253), rgb(221, 214, 254))", "linear-gradient(to right, rgb(255, 175, 189), rgb(255, 195, 160))", "linear-gradient(to right, rgb(252, 202, 252), rgb(181, 194, 254))", "linear-gradient(to right, rgb(202, 224, 255), rgb(214, 203, 255))", "linear-gradient(to right, rgb(255, 236, 210), rgb(252, 182, 159))", "linear-gradient(to right, rgb(255, 210, 220), rgb(255, 240, 200))", "linear-gradient(to right, rgb(201, 255, 248 ), rgb(222, 209, 248))", "linear-gradient(to right, rgb(250, 214, 255), rgb(198, 222, 255))", "linear-gradient(to right, rgb(204, 185, 255), rgb(255, 224, 251))", "linear-gradient(to right, rgb(150, 255, 195), rgb(230, 210, 255))", "linear-gradient(to right, rgb(255, 190, 200), rgb(255, 235, 170))", "linear-gradient(to right, rgb(255, 213, 244), rgb(203, 228, 255))", "linear-gradient(to right, rgb(240, 216, 252), rgb(200, 240, 255))"],
      n = this.data.gradientStyle;
    do {
      t = a[Math.floor(Math.random() * a.length)]
    } while (t === n && a.length > 1);
    n ? (this.setData({
      oldGradientStyle: n,
      gradientStyle: t,
      switchBackground: t,
      isTransitioning: !1
    }), setTimeout((function() {
      e.setData({
        isTransitioning: !0
      })
    }), 50)) : this.setData({
      gradientStyle: t,
      switchBackground: t
    })
  },
  goToPage: function(t) {
    var e = t.currentTarget.dataset.path;
    e && wx.navigateTo({
      url: e
    })
  },
  handleTimerClick: function() {
    var t = wx.createAnimation({
      duration: 150,
      timingFunction: "ease-in-out"
    });
    t.scale(.9).step(), t.scale(1).step(), this.setData({
      timerAnimation: t.export()
    }), this.generateRandomEmoji()
  },
  changeAvatar: function() {
    var t = this;
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: function(e) {
        if (e.tempFiles && e.tempFiles.length > 0) {
          var a = e.tempFiles[0].tempFilePath;
          wx.setStorageSync("userAvatar", a), t.setData({
            "user.avatar": a
          })
        } else t.setDefaultAvatar()
      },
      fail: function() {
        t.setDefaultAvatar()
      }
    })
  },
  onShareAppMessage: function() {
    return {
      title: "南苑Course♡",
      path: "/pages/setting/setting",
      imageUrl: "http://inews.gtimg.com/newsapp_bt/0/13846906944/1000"
    }
  },
  onShareTimeline: function() {
    return {
      title: "南苑Course♡",
      imageUrl: "https://s3.bmp.ovh/imgs/2025/04/09/1d65d1b687e39361.png"
    }
  },
  setDefaultAvatar: function() {
    var t = "https://c-ssl.duitang.com/uploads/blog/202207/12/20220712115523_898e3.jpg";
    wx.setStorageSync("userAvatar", t), this.setData({
      "user.avatar": t
    })
  },
  handleDefaultReset: function(t) {
    var e = this,
      a = t.detail,
      n = a.value,
      o = a.formattedDate,
      i = a.emoji;
    console.log("恢复默认开学日期:", n, o, i), this.setData({
      selectedDate: n
    }), wx.setStorageSync("semesterStartDate", n), wx.setStorageSync("semesterStartDateBaseline", r.getConfig().SEMESTER_START_DATE);
    var s = i || "🔄",
      c = new Date(n),
      u = c.getFullYear(),
      l = c.getMonth() + 1,
      g = c.getDate(),
      m = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][c.getDay()];
    this.setData({
      toastDate: "".concat(m, "，").concat(u, "年").concat(l, "月").concat(g, "日"),
      showDateToast: !0,
      toastEmoji: s,
      toastTitle: "已恢复默认开学日期～"
    }), setTimeout((function() {
      e.setData({
        showDateToast: !1
      })
    }), 3e3), this.closeStartTimePopup()
  }
});