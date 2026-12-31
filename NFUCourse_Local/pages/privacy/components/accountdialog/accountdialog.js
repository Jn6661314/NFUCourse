Component({
  properties: {
    show: { type: Boolean, value: !1 },
    username: { type: String, value: "" },
    password: { type: String, value: "" }
  },
  methods: {
    close: function() {
      this.triggerEvent("close");
    },
    copyText: function(e) {
      var value = e.currentTarget.dataset.value || "";
      if (!value) return;
      wx.setClipboardData && wx.setClipboardData({
        data: value,
        success: function() {
          wx.showToast && wx.showToast({ title: "已复制", icon: "none" });
        }
      });
    }
  }
});
