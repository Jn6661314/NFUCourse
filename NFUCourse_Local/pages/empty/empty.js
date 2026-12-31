var t = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  e = require("../../@babel/runtime/helpers/asyncToGenerator"),
  a = require("../../utils/poemptyroom.js");
Page({
  data: {
    weekData: [],
    modalVisible: !1,
    modalContent: "",
    showBackButton: !0,
    loading: !1,
    campusOptions: ["神岗", "本部"],
    selectedCampus: "神岗",
    backgroundGradient: "",
    gentleMessages: ["🌤️ 阳光正好 · 书页也温柔", "☁️ 哈喽 · 一切都在路上", "🌻 慢慢来 · 也没关系", "✨ 心怀热爱 · 日子自会发光", "🌾 自习室的风很安静 · 就像你在努力的样子", "🌈 不必完美 · 青春本就该有试错的光", "💐 今天的校园 · 因你的认真而更好看"],
    currentGentleMessage: "",
    allData: null
  },
  goBack: function() {
    wx.navigateBack()
  },
  onLoad: function() {
    var t = wx.getStorageSync("selectedCampus"),
      e = !t || "神岗" !== t && "本部" !== t ? "神岗" : t;
    this.setRandomGradient(), this.setData({
      selectedCampus: e
    }), this.setRandomGentleMessage(), this.loadEmptyRoomData()
  },
  loadEmptyRoomData: function() {
    var r = this;
    return e(t().mark((function e() {
      var n, i;
      return t().wrap((function(t) {
        for (;;) switch (t.prev = t.next) {
          case 0:
            return r.setData({
              loading: !0
            }), t.prev = 1, t.next = 4, a.getEmptyRoomData();
          case 4:
            n = t.sent, i = a.getWeekDataByCampus(n, r.data.selectedCampus), r.setData({
              allData: n,
              weekData: i,
              loading: !1
            }), t.next = 14;
            break;
          case 9:
            t.prev = 9, t.t0 = t.catch(1), console.error("加载空教室数据失败:", t.t0), r.setData({
              weekData: [],
              loading: !1
            }), wx.showToast({
              title: "加载数据失败",
              icon: "none"
            });
          case 14:
          case "end":
            return t.stop()
        }
      }), e, null, [
        [1, 9]
      ])
    })))()
  },
  onUnload: function() {
    wx.setStorageSync("selectedCampus", this.data.selectedCampus)
  },
  onHide: function() {
    wx.setStorageSync("selectedCampus", this.data.selectedCampus)
  },
  setRandomGentleMessage: function() {
    var t = this.data.gentleMessages,
      e = Math.floor(Math.random() * t.length);
    this.setData({
      currentGentleMessage: t[e]
    })
  },
  onCampusToggle: function(t) {
    var e, r, n, i = null == t || null === (e = t.currentTarget) || void 0 === e || null === (r = e.dataset) || void 0 === r ? void 0 : r.value,
      s = null == t || null === (n = t.detail) || void 0 === n ? void 0 : n.value,
      o = "string" == typeof i ? i : "string" == typeof s ? s : s ? "本部" : "神岗";
    if (this.setData({
        selectedCampus: o
      }), this.setRandomGradient(), this.setRandomGentleMessage(), wx.setStorageSync("selectedCampus", o), this.data.allData) {
      var g = a.getWeekDataByCampus(this.data.allData, o);
      this.setData({
        weekData: g
      })
    }
  },
  setRandomGradient: function() {
    var t = ["linear-gradient(to right, rgb(254, 212, 212), rgb(254, 236, 180))", "linear-gradient(to right, rgb(192, 232, 255), rgb(218, 222, 254))", "linear-gradient(to right, rgb(255, 185, 195), rgb(255, 205, 175))", "linear-gradient(to right, rgb(244, 210, 252), rgb(200, 210, 254))", "linear-gradient(to right, rgb(210, 230, 255), rgb(220, 215, 255))", "linear-gradient(to right, rgb(255, 240, 220), rgb(252, 195, 170))", "linear-gradient(to right, rgb(255, 220, 225), rgb(255, 238, 210))", "linear-gradient(to right, rgb(205, 255, 245), rgb(220, 225, 250))", "linear-gradient(to right, rgb(245, 220, 255), rgb(210, 230, 255))", "linear-gradient(to right, rgb(215, 200, 255), rgb(250, 225, 250))", "linear-gradient(to right, rgb(180, 255, 215), rgb(225, 220, 255))", "linear-gradient(to right, rgb(255, 200, 210), rgb(255, 235, 190))", "linear-gradient(to right, rgb(255, 220, 245), rgb(210, 235, 255))", "linear-gradient(to right, rgb(242, 220, 252), rgb(210, 240, 255))"],
      e = Math.floor(Math.random() * t.length);
    this.setData({
      backgroundGradient: t[e]
    })
  },
  onRoomTap: function(t) {
    var e = t.currentTarget.dataset.room;
    this.setData({
      modalVisible: !0,
      modalContent: "📍 你选择了 <strong>".concat(e, "</strong><br/>📖 快去学习哦！")
    })
  },
  closeModal: function() {
    this.setData({
      modalVisible: !1
    })
  }
});