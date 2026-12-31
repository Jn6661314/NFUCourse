Component({
  properties: {
    show: {
      type: Boolean,
      value: !1
    },
    username: {
      type: String,
      value: ""
    },
    password: {
      type: String,
      value: ""
    }
  },
  methods: {
    close: function() {
      this.triggerEvent("close")
    },
    copyAll: function() {
      var t = this.data.username || "",
        e = this.data.password || "";
      t || e ? (wx.setClipboardData({
        data: "账号: ".concat(t, "\n密码: ").concat(e),
        success: function() {
          wx.showToast({
            title: "已复制账号密码",
            icon: "success",
            duration: 1500
          })
        }
      }), wx.vibrateShort && wx.vibrateShort({
        type: "light"
      })) : wx.showToast({
        title: "暂无账号密码",
        icon: "none",
        duration: 1500
      })
    },
    preventMove: function() {}
  }
});