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
    this.generateGlows(), this.playText(0)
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
    this.playText(0)
  },
  playText: function(e) {
    var t = this;
    t._textTimer && clearTimeout(t._textTimer), t._charTimer && clearTimeout(t._charTimer), t._textTimer = null, t._charTimer = null, t._textIdx = e;
    e >= t.data.fullTexts.length ? t.setData({
      currentText: [],
      showContact: !0,
      index: e
    }) : (t.setData({
      currentText: [],
      showContact: !1,
      index: e
    }), t._charTimer = setTimeout((function() {
      t.setData({
        currentText: t.data.fullTexts[e].split("")
      }), t._charTimer = null, t._textTimer = setTimeout((function() {
        t.playText(e + 1)
      }), 4500)
    }), 600))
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
      a = this.data.ripples,
      pt = t.touches && t.touches[0] ? t.touches[0] : (t.changedTouches && t.changedTouches[0] ? t.changedTouches[0] : { clientX: 0, clientY: 0 });
    a.push({
      x: pt.clientX,
      y: pt.clientY
    }), this.setData({
      ripples: a
    }), setTimeout((function() {
      a.shift(), e.setData({
        ripples: a
      })
    }), 1e3);
    // 点击画面立即进入下一句；播完后再次点击从头播放
    var next = (e._textIdx || 0) + 1;
    e.playText(next > e.data.fullTexts.length ? 0 : next)
  }
});