var e = require("../../utils/config"),
  t = ["https://c-ssl.duitang.com/uploads/blog/202501/18/WXSb3BjvUQ2vZVD.jpeg", "https://wx4.sinaimg.cn/mw2000/006kmaMXly1i9yrzfdbv3j316o1kwgxc.jpg", "https://wx3.sinaimg.cn/mw2000/006kmaMXly1i9cpg4g3fwj30u0140jxw.jpg", "https://wx2.sinaimg.cn/mw2000/006kmaMXly1i88tiho4p5j30qo1bewhs.jpg", "https://wx1.sinaimg.cn/mw2000/006kmaMXly1i5mr0a8njzj30t8178tfp.jpg", "https://wx2.sinaimg.cn/mw690/007WwdLtgy1ib70lldxd1j30u01t3qay.jpg", "https://wx3.sinaimg.cn/mw690/007WwdLtgy1ib6x5sdmucj30j615ijw3.jpg"];
Page({
  data: {
    showBackButton: !0,
    showAccountDialog: !1,
    username: "",
    password: "",
    backgroundImage: "",
    currentBgIndex: 0,
    isCustomBg: !1
  },
  onLoad: function() {
    var e = wx.getStorageSync("customBgPath");
    if (e) try {
      return wx.getFileSystemManager().accessSync(e), void this.setData({
        backgroundImage: e,
        isCustomBg: !0
      })
    } catch (e) {
      wx.removeStorageSync("customBgPath")
    }
    var a = Math.floor(Math.random() * t.length);
    this.setData({
      backgroundImage: t[a],
      currentBgIndex: a
    })
  },
  switchBackground: function() {
    var e = (this.data.currentBgIndex + 1) % t.length;
    this.setData({
      backgroundImage: t[e],
      currentBgIndex: e,
      isCustomBg: !1
    }), wx.vibrateShort && wx.vibrateShort({
      type: "light"
    })
  },
  uploadCustomBackground: function() {
    var e = this;
    wx.vibrateShort && wx.vibrateShort({
      type: "light"
    }), wx.chooseImage({
      count: 1,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: function(t) {
        var a = t.tempFilePaths[0],
          o = wx.getFileSystemManager(),
          r = "".concat(wx.env.USER_DATA_PATH, "/custom_bg_").concat(Date.now()),
          c = wx.getStorageSync("customBgPath");
        if (c) try {
          o.unlinkSync(c)
        } catch (e) {}
        try {
          var s = o.readFileSync(a);
          o.writeFileSync(r, s), wx.setStorageSync("customBgPath", r), e.setData({
            backgroundImage: r,
            isCustomBg: !0
          }), wx.showToast({
            title: "背景已更新",
            icon: "success",
            duration: 1500
          })
        } catch (e) {
          wx.showToast({
            title: "保存失败，请重试",
            icon: "error",
            duration: 1500
          })
        }
      }
    })
  },
  goBack: function() {
    wx.navigateBack()
  },
  showAccountInfo: function() {
    var e = wx.getStorageSync("username") || "",
      t = wx.getStorageSync("password") || "";
    this.setData({
      username: e,
      password: t,
      showAccountDialog: !0
    }), wx.vibrateShort && wx.vibrateShort({
      type: "light"
    })
  },
  closeAccountDialog: function() {
    this.setData({
      showAccountDialog: !1
    })
  },
  clearCourseCache: function() {
    try {
      var t = wx.getStorageSync("username"),
        a = wx.getStorageSync("password"),
        o = (wx.getStorageSync("scheduleCacheVersion"), wx.getStorageSync("scoreList")),
        r = wx.getStorageSync("gradeCacheVersion"),
        c = wx.getStorageSync("gradeDetailCache"),
        s = wx.getStorageSync("gradeDetailCacheVersion");
      wx.removeStorageSync("schedule"), wx.removeStorageSync("announcement"), t && wx.setStorageSync("username", t), a && wx.setStorageSync("password", a), wx.setStorageSync("scheduleCacheVersion", e.getVersion("SCHEDULE_CACHE_VERSION")), void 0 !== o && wx.setStorageSync("scoreList", o), void 0 !== r && wx.setStorageSync("gradeCacheVersion", r), void 0 !== c && wx.setStorageSync("gradeDetailCache", c), void 0 !== s && wx.setStorageSync("gradeDetailCacheVersion", s), wx.showToast({
        title: "课表缓存已更新!",
        icon: "success",
        duration: 2e3
      }), setTimeout((function() {
        wx.reLaunch({
          url: "/pages/schedule/schedule"
        })
      }), 1500)
    } catch (e) {
      console.error("清除课程缓存失败:", e), wx.showToast({
        title: "清除课程缓存失败!",
        icon: "error",
        duration: 2e3
      })
    }
  },
  clearGradeCache: function() {
    try {
      wx.removeStorageSync("scoreList"), wx.removeStorageSync("gradeCacheVersion"), wx.removeStorageSync("gradeDetailCache"), wx.removeStorageSync("gradeDetailCacheVersion"), wx.setStorageSync("scheduleCacheVersion", e.getVersion("SCHEDULE_CACHE_VERSION")), wx.showToast({
        title: "成绩缓存已清除!",
        icon: "success",
        duration: 2e3
      }), setTimeout((function() {
        wx.reLaunch({
          url: "/pages/grade/grade"
        })
      }), 1500)
    } catch (e) {
      console.error("清除成绩缓存失败:", e), wx.showToast({
        title: "清除成绩缓存失败!",
        icon: "error",
        duration: 2e3
      })
    }
  }
});