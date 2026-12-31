Component({
  properties: {
    currentWeek: {
      type: Number,
      value: 1
    }
  },
  data: {
    mode: "",
    vacationMessages: ["忙碌暂告一段落\n愿你有个悠长的午后\n放假快乐ya", "万物可爱，人间值得\n找回慢下来的节奏\n放假快乐ya", "生活明朗，万物可爱\n把时间留给自己\n放假快乐ya", "在这个温柔的假期\n愿你与美好不期而遇\n放假快乐ya", "云卷云舒，岁月静好\n去感受风的自由吧\n放假快乐ya", "暂停一下，去收集\n生活里的细碎微光\n放假快乐ya", "怎么又点开啦\n好好休息哦\n放假快乐ya"],
    preSemesterMessages: ["假期余额悄然流逝\n新的旅程正在路上\n准备好出发了吗", "把慵懒收进行囊\n去奔赴下一场山海\n又要见面啦", "夏日的风渐凉\n新故事即将开始\n慢慢调回作息哦", "阳光换了个角度\n照向新的方向\n欢迎回到校园", "休息够了的话\n就重新出发吧\n新学期在等你"],
    currentMessage: ""
  },
  lifetimes: {
    attached: function() {
      this.checkVacationStatus()
    }
  },
  observers: {
    currentWeek: function() {
      this.checkVacationStatus()
    }
  },
  methods: {
    checkVacationStatus: function() {
      var e = this.data.currentWeek,
        t = "";
      e < 0 ? t = "pre-semester" : (e < 1 || e > 19) && (t = "vacation"), this.setData({
        mode: t
      }), t && !this.data.currentMessage && this.getRandomMessage()
    },
    getRandomMessage: function() {
      var e = this.data,
        t = e.mode,
        a = e.vacationMessages,
        n = e.preSemesterMessages,
        s = "pre-semester" === t ? n : a,
        r = Math.floor(Math.random() * s.length);
      this.setData({
        currentMessage: s[r]
      })
    }
  }
});