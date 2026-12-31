Component({
  properties: {
    title: {
      type: String,
      value: "课程表"
    },
    textColor: {
      type: String,
      value: "#ffffff"
    },
    showBack: {
      type: Boolean,
      value: !0
    }
  },
  data: {
    statusBarHeight: 20,
    menuButtonInfo: null
  },
  methods: {
    handleBackClick: function() {
      wx.navigateBack({
        fail: function() {
          wx.switchTab({
            url: "/pages/index/index"
          })
        }
      })
    }
  },
  lifetimes: {
    attached: function() {
      try {
        var t = wx.getMenuButtonBoundingClientRect(),
          e = wx.getSystemInfoSync();
        this.setData({
          statusBarHeight: e.statusBarHeight,
          menuButtonInfo: {
            left: t.left,
            width: t.width,
            height: t.height,
            top: t.top,
            right: e.windowWidth - t.right
          }
        })
      } catch (t) {
        console.warn("使用默认导航栏参数:", t), this.setData({
          statusBarHeight: 20,
          menuButtonInfo: {
            left: 278,
            width: 87,
            height: 32,
            top: 24,
            right: 10
          }
        })
      }
    }
  }
});