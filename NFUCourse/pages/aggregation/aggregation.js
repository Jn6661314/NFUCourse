var e = require("../../utils/utils.js");
Page({
  data: {
    activeIndex: -1,
    greeting: "Welcome Back",
    timeIcon: "/images/icons/sun.svg",
    timeClass: "day",
    postmarkSrc: "",
    colorItems: [{
      name: "GRADE 成绩",
      hex: "#3B395D",
      textClass: "light-text",
      page: "grade",
      icon: "/images/icons/grade.svg",
      needMultiline: !1
    }, {
      name: "EXAM 考试",
      hex: "#9085BC",
      textClass: "light-text",
      page: "exam",
      icon: "/images/icons/exam.svg",
      needMultiline: !1
    }, {
      name: "CREDIT 学分",
      hex: "#F2CBE0",
      textClass: "dark-text",
      page: "credit",
      icon: "/images/icons/credit.svg",
      needMultiline: !1
    }, {
      name: "EMPTY CLASSROOM 空教室",
      namePrimary: "EMPTY CLASSROOM",
      nameSecondary: "空教室",
      hex: "#CB6D9A",
      textClass: "light-text",
      page: "empty",
      icon: "/images/icons/classroom.svg",
      needMultiline: !0
    }, {
      name: "NFUNest 南苑社团",
      hex: "#A66C93",
      textClass: "light-text",
      page: "nest",
      icon: "/images/icons/nest.svg",
      needMultiline: !1,
      isNestCard: !0
    }, {
      name: "TO BE CONTINUED",
      hex: "#8F477B",
      textClass: "light-text",
      page: "introduce",
      icon: "/images/icons/more.svg",
      needMultiline: !1
    }]
  },
  onLoad: function() {
    this.setTimeBasedSettings(), this.setPostmarkByWeekday()
  },
  onShow: function() {
    this.setPostmarkByWeekday()
  },
  setPostmarkByWeekday: function() {
    var t = (new Date).getDay(),
      a = {
        0: "SUN",
        1: "MON",
        2: "TUE",
        3: "WED",
        4: "THU",
        5: "FRI",
        6: "SAT"
      } [t],
      n = {
        0: "ZERONIGHT",
        1: "HappyEveryDay",
        2: "HappyEveryDay",
        3: "HappyEveryDay",
        4: "HappyEveryDay",
        5: "HappyEveryDay",
        6: "HappyEveryDay"
      } [t],
      s = e.generateDynamicPostmark(a, n);
    this.setData({
      postmarkSrc: s
    })
  },
  setTimeBasedSettings: function() {
    var e, t, a, n = (new Date).getHours();
    n >= 5 && n < 12 ? (e = "Good Morning | 早上好呀~", t = "/images/icons/sunrise.svg", a = "morning") : n >= 12 && n < 18 ? (e = "Good Afternoon | 下午好", t = "/images/icons/sun.svg", a = "day") : n >= 18 && n < 20 ? (e = "Good Evening | 晚上好呀~", t = "/images/icons/sunset.svg", a = "evening") : (e = "Good Night | 晚安啦~", t = "/images/icons/moon.svg", a = "night"), this.setData({
      greeting: e,
      timeIcon: t,
      timeClass: a
    })
  },
  handleTap: function(e) {
    var t = this,
      a = e.currentTarget.dataset.index;
    this.setData({
      activeIndex: a
    });
    var n = this.data.colorItems[a];
    if (n && n.page)
      if (n.isMapCard) {
        var s = wx.getStorageSync("schedule"),
          i = {
            schedule: s ? encodeURIComponent(JSON.stringify(s)) : null
          };
        wx.navigateToMiniProgram({
          appId: (getApp().globalData.miniAppIds && getApp().globalData.miniAppIds.map) || "",
          path: "pages/index/index",
          extraData: i,
          envVersion: "release",
          success: function(e) {
            console.log("成功跳转到南苑地图小程序", e), t.setData({
              activeIndex: -1
            })
          },
          fail: function(e) {
            console.error("跳转到南苑地图小程序失败", e), wx.showToast({
              title: "跳转失败",
              icon: "none",
              duration: 2e3
            }), t.setData({
              activeIndex: -1
            })
          }
        })
      } else if (n.isNestCard) wx.navigateToMiniProgram({
      appId: (getApp().globalData.miniAppIds && getApp().globalData.miniAppIds.nest) || "",
      path: "pages/home/home",
      envVersion: "release",
      success: function(e) {
        console.log("成功跳转到南苑Nest小程序", e), t.setData({
          activeIndex: -1
        })
      },
      fail: function(e) {
        console.error("跳转到南苑Nest小程序失败", e), wx.showToast({
          title: "跳转失败",
          icon: "none",
          duration: 2e3
        }), t.setData({
          activeIndex: -1
        })
      }
    });
    else {
      var o = "/pages/".concat(n.page, "/").concat(n.page);
      setTimeout((function() {
        wx.navigateTo({
          url: o,
          success: function() {
            console.log("导航成功到:", o)
          },
          fail: function(e) {
            console.error("导航失败:", e), wx.showToast({
              title: "页面开发中...",
              icon: "none",
              duration: 2e3
            })
          },
          complete: function() {
            setTimeout((function() {
              t.setData({
                activeIndex: -1
              })
            }), 500)
          }
        })
      }), 50)
    }
  },
  touchStart: function(e) {
    var t = e.currentTarget.dataset.index;
    this.setData({
      activeIndex: t
    })
  },
  touchEnd: function() {
    this.setData({
      activeIndex: -1
    })
  }
});