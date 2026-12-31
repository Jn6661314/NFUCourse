Page({
  data: {
    sections: [{
      title: "欢迎来到南苑Course!",
      content: "想为你提供轻松愉悦的大学生活体验  \n                  希望你能在这里找到属于自己的节奏  ",
      icon: "🌿"
    }, {
      title: "如何查看课程？",
      content: "在首页  可以点击现在的周数来选择不同周数哦   有交互小惊喜  点击课程卡片可以查看更多详情  \n        Tips:点击 I  WISH YOU HAPPY EVERDAY 祝福语 可以获得一个屏幕能显示完整的课表哦 宝宝们自己截图做壁纸或者聊天背景就好啦 好多宝宝想我出这个功能 现在它来了 和标题一样 IT IS A GIFT FOR YOU ",
      icon: "📖"
    }, {
      title: "如何更新课表？",
      content: "在个人页面点击隐私页面 Privacy|隐私 有详细说明哦 在那里清除缓存然后再次登录课表就会更新啦 小苑非常贴心的帮你在本地记住了账号密码哦 再次登录是不用输入的 ",
      icon: "🍦"
    }, {
      title: "如何添加笔记？",
      content: "在『课程详情』页面 右下角有一个铅笔图标哦 点击这个图标就可以添加课程对应的笔记啦 \n        可以把老师的期末要求 平时的作业和一些课程有关的事情记在这里哦 希望这个功能可以带给你一些方便 不会忘掉重要的事情 我想这应该也是一个很治愈的过程",
      icon: "📜"
    }, {
      title: "如何订阅课程提醒？",
      content: "在设置页面打开『课程提醒』  即可在上课前 15 分钟收到通知哦  \n        Tips：欢迎点击设置页底下的时间框  可以解压  也可以增加订阅同意次数哦  点击现在这个界面的任意说明框也可以增加的  嘿嘿   由于微信的订阅消息的限制点击一次同意  只能发送一次课程提醒哦  订阅同意次数不够了就无法进行课程提醒啦 ",
      icon: "⏰"
    }, {
      title: "如何查看同班同学？",
      content: "在『课程详情』页面 左下角有邮筒图标哦 点击这个图标就可以查看同班同学啦 \n        因为新教务系统没有统计同班同学 所以这个数据是小程序自然统计的哦 只能统计小程序的使用人数 所以可能会有你的朋友不在课程里或者课程人数不准的情况啦 这个时候大家把小程序分享给自己的好友 ta使用小程序的那一刻数据就会同步哦 准确的数据要去学习通看哦~\n        Tips:期待南苑Course使用人数能和学习通一样多 到那一天 小C的数据就准确啦",
      icon: "📮"
    }, {
      title: "如何查看成绩详情？",
      content: "在[GRADE 成绩]页面 点开想查看的课程成绩 课程类型的旁边会有一个小云朵图标 点开小云朵图标就可以查看详细的平时分 期末成绩和课程总评啦",
      icon: "☁️"
    }, {
      title: "更多功能探索!",
      content: "还可以分享课表  查看考试成绩  查询考试安排  查找空教室自习  向我提出宝贵的建议  享受随机 Emoji 的乐趣  ",
      icon: "✨"
    }, {
      title: "最后 End♥️",
      content: "小程序的网站  欢迎大家访问  域名 nfu2006.asia 是南苑的生日 非常浪漫  \n\n        关于这个小程序  我有很多想说的  \n        思考了很久只想说 谢谢大家的喜欢~\n\n        没有你们的支持与喜欢 也不会有它的存在 \n\n        我希望能创造出的是一款 \n        当你点开它的那一刻 会被设计打动\n        在无聊的时候 会忍不住点开看看\n        让大家感觉到舒适的小程序 \n\n        所以我会执着于很多细节 \n        会反复研究配色\n        会为两个课程模块之间的间距翻阅设计手册 再一下午慢慢调整 \n        会为同一个界面画出许多稿子 直到找到最合适的感觉 \n        会为了实现心中的渐变效果 反复尝试不同方案\n        最终才发现——\n        原来要用两层遮罩才能达到理想的效果\n        也会为了大家期待的课程提醒功能 整夜调试接口 \n        而这些小小的坚持又在不知不觉中过去了一整天  \n\n        我真心地希望这款小程序可以便利你的生活 被你喜欢 成为一种上课前的习惯  \n\n        如果它能用一些小设计  一些有意思的点击  带给你一点点惊喜  \n\n        那我的目的也就达到了  \n\n        而我也真诚地感谢你 祝贺你成为了南苑Course的一员\n        \n        是你 \n\n        让南苑Course的存在变得更加完整与浪漫💌",
      icon: "🌈"
    }],
    showBottomToast: !1,
    showBackButton: !0
  },
  handleSubscribeClick: function() {
    var n = this;
    wx.requestSubscribeMessage({
      tmplIds: ["tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo"],
      success: function(t) {
        console.log("订阅授权结果：", t), "accept" === t.tg9Rm6jyJVaajqBv5801a_p7yNqmSA5wi1WNLzkfgDo && n.showBottomToast()
      },
      fail: function(n) {
        console.warn("订阅失败：", n)
      }
    })
  },
  showBottomToast: function() {
    var n = this;
    console.log("显示底部弹窗"), this.setData({
      showBottomToast: !0
    }), setTimeout((function() {
      n.setData({
        showBottomToast: !1
      })
    }), 2e3)
  },
  goBack: function() {
    wx.navigateBack()
  }
});