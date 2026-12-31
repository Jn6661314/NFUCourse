Page({
  data: {
    showBackButton: !0,
    fullTexts: ["我们来到这个世界上", "并不只是为了做那些我们该做的事情", "学习,工作,家庭,做一个孝顺的孩子", "我们也可以来看看这个花怎么开", "水怎么流,太阳怎么升起", "夕阳是怎么落下的", "我们可以悠闲的", "自由的度过一些空闲的时间", "可以慢慢的来看一看世界的一些规律", "用这个小程序为你创造的好心情", "找到一些有趣的事情", "这就是我想做的", "我们本身诞生是一个偶然", "但是我们大家其实都在其中寻找因果", "能在这个过程之中和你们相遇", "我真的感到很荣幸"],
    currentText: [],
    glows: [],
    ripples: [],
    index: 0,
    showContact: !1
  },
  goBack: function() {
    wx.navigateBack()
  },
  onLoad: function() {
    this.generateGlows(), this.showText()
  },
  generateGlows: function() {
    for (var t = [], e = 0; e < 10; e++) t.push({
      top: 600 * Math.random(),
      left: 350 * Math.random(),
      delay: 3 * Math.random()
    });
    this.setData({
      glows: t
    })
  },
  showText: function() {
    var t = this,
      e = 0;
    ! function a() {
      e >= t.data.fullTexts.length ? t.setData({
        showContact: !0
      }) : (t.setData({
        currentText: []
      }), setTimeout((function() {
        var s = t.data.fullTexts[e].split("");
        t.setData({
          currentText: s
        }), e++, setTimeout(a, 4500)
      }), 600))
    }()
  },
  copyText: function(t) {
    var e = t.currentTarget.dataset.text;
    wx.setClipboardData({
      data: e,
      success: function() {
        wx.showToast({
          title: "复制成功啦"
        })
      }
    })
  },
  createRipple: function(t) {
    var e = this,
      a = this.data.ripples;
    a.push({
      x: t.touches[0].clientX,
      y: t.touches[0].clientY
    }), this.setData({
      ripples: a
    }), setTimeout((function() {
      a.shift(), e.setData({
        ripples: a
      })
    }), 1e3)
  }
});