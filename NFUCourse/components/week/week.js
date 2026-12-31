var e = require("../../@babel/runtime/helpers/objectSpread2");
Component({
  properties: {
    isOpen: {
      type: Boolean,
      value: !1
    }
  },
  data: {
    selectedWeek: null,
    cards: [{
      week: 1,
      color: "#FF6F61",
      rotate: 60,
      translate: 60
    }, {
      week: 2,
      color: "#6B5B93",
      rotate: 30,
      translate: 15
    }, {
      week: 3,
      color: "#88B04B",
      rotate: 15,
      translate: 5
    }, {
      week: 4,
      color: "#F7CAC9",
      rotate: -60,
      translate: 60
    }, {
      week: 5,
      color: "#92A8D1",
      rotate: -45,
      translate: 30
    }, {
      week: 6,
      color: "#955251",
      rotate: -30,
      translate: 15
    }, {
      week: 7,
      color: "#B5E3D8",
      rotate: -15,
      translate: 5
    }, {
      week: 8,
      color: "#EAB8A1",
      rotate: 0,
      translate: 0
    }, {
      week: 9,
      color: "#F6C9D7",
      rotate: 15,
      translate: 5
    }, {
      week: 10,
      color: "#FFB74D",
      rotate: 45,
      translate: 30
    }, {
      week: 11,
      color: "#D8BFD8",
      rotate: 60,
      translate: 60
    }, {
      week: 12,
      color: "#FF8A80",
      rotate: 30,
      translate: 15
    }, {
      week: 13,
      color: "#FFC107",
      rotate: 15,
      translate: 5
    }, {
      week: 14,
      color: "#4DB6AC",
      rotate: -60,
      translate: 60
    }, {
      week: 15,
      color: "#FFD54F",
      rotate: -45,
      translate: 30
    }, {
      week: 16,
      color: "#7986CB",
      rotate: -30,
      translate: 15
    }, {
      week: 17,
      color: "#B2DFDB",
      rotate: -15,
      translate: 5
    }, {
      week: 18,
      color: "#FFAB40",
      rotate: 0,
      translate: 0
    }, {
      week: 19,
      color: "#FF8F00",
      rotate: 15,
      translate: 5
    }, {
      week: 20,
      color: "#5C6BC0",
      rotate: 45,
      translate: 30
    }]
  },
  methods: {
    selectWeek: function(t) {
      var a, r = Number(t.currentTarget.dataset.week),
        o = this.data.cards.find((function(e) {
          return e.week === r
        }));
      (null === (a = this.data.selectedWeek) || void 0 === a ? void 0 : a.week) === r ? (this.triggerEvent("confirm", o), this.setData({
        isOpen: !1
      })) : this.setData({
        selectedWeek: o,
        cards: this.data.cards.map((function(t) {
          return e(e({}, t), {}, {
            translate: t.week === r ? -20 : t.translate
          })
        }))
      })
    },
    closeModal: function() {
      this.setData({
        isOpen: !1,
        selectedWeek: null,
        cards: this.data.cards.map((function(t) {
          return e(e({}, t), {}, {
            enterClass: ""
          })
        }))
      })
    },
    openModal: function() {
      var t = this;
      this.setData({
        isOpen: !0
      }, (function() {
        setTimeout((function() {
          t.setData({
            cards: t.data.cards.map((function(t) {
              return e(e({}, t), {}, {
                enterClass: "card-enter"
              })
            }))
          })
        }), 50)
      }))
    }
  }
});