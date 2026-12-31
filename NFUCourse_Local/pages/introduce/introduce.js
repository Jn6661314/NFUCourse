Page({
  data: {
    showBackButton: !0,
    isEnvelopeOpen: !0
  },
  goBack: function() {
    wx.navigateBack()
  },
  onLoad: function() {
    this.setData({
      animateHeart: !0
    })
  },
  toggleEnvelope: function() {
    this.setData({
      isEnvelopeOpen: !this.data.isEnvelopeOpen
    })
  },
  handleCardClick: function(t) {
    var a = t.currentTarget.dataset.type,
      e = "wechat" === a ? "Zero__Night" : "candy_night@163.com";
    wx.showModal({
      title: "wechat" === a ? "微信号" : "邮箱",
      content: e,
      confirmText: "复制",
      success: function(t) {
        t.confirm && wx.setClipboardData({
          data: e
        })
      }
    })
  }
});