Component({
  data: {
    list: [{
      pagePath: "/pages/schedule/schedule",
      iconPath: "/images/schedule.png"
    }, {
      pagePath: "/pages/aggregation/aggregation",
      iconPath: "/images/exam.png"
    }, {
      pagePath: "/pages/setting/setting",
      iconPath: "/images/settings.png"
    }]
  },
  methods: {
    switchTab: function(e) {
      var a = e.currentTarget.dataset.path;
      console.log("🔄 切换到:", a), wx.switchTab({
        url: a,
        success: function() {
          console.log("页面切换成功")
        },
        fail: function(e) {
          console.error("页面切换失败:", e)
        }
      })
    }
  }
});