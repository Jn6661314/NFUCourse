var t = require("../../@babel/runtime/helpers/objectSpread2"),
  e = require("../../utils/config");
Component({
  properties: {
    gradientStyle: {
      type: String,
      value: ""
    },
    show: {
      type: Boolean,
      value: !1
    },
    selectedDate: {
      type: String,
      value: ""
    },
    theme: {
      type: String,
      value: ""
    }
  },
  data: {
    defaultDate: "",
    currentMonth: 0,
    currentYear: 0,
    weeks: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    monthNames: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    dates: [],
    selectedDate: "",
    formattedDate: "",
    popupHeight: "80vh",
    selectedDateBackground: "",
    nextButtonBackground: ""
  },
  lifetimes: {
    attached: function() {
      var t = this,
        a = e.getConfig().SEMESTER_START_DATE;
      this.setData({
        defaultDate: a
      });
      var o = this.properties.selectedDate;
      if (o || (o = a), "string" == typeof o && (o = new Date(o)), "[object Date]" !== Object.prototype.toString.call(o) || isNaN(o)) console.error("Invalid selectedDate:", o);
      else {
        var n = o.getFullYear(),
          r = o.getMonth();
        this.setData({
          currentYear: n,
          currentMonth: r,
          selectedDate: this.formatDateYMD(o),
          formattedDate: this.formatDate(o)
        }, (function() {
          console.log("Date set in data, calling updateCalendar..."), t.updateCalendar()
        }))
      }
      wx.getWindowInfo({
        success: function(e) {
          t.setData({
            popupHeight: .8 * e.windowHeight + "px"
          }), console.log("Window height:", e.windowHeight, "Popup height set to:", t.data.popupHeight)
        }
      })
    }
  },
  methods: {
    formatDateYMD: function(t) {
      var e = new Date(t),
        a = e.getFullYear(),
        o = String(e.getMonth() + 1).padStart(2, "0"),
        n = String(e.getDate()).padStart(2, "0");
      return "".concat(a, "-").concat(o, "-").concat(n)
    },
    formatDate: function(t) {
      if (console.log("formatDate called with:", t), !t) return "";
      var e = new Date(t),
        a = e.getDate(),
        o = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][e.getMonth()],
        n = e.getFullYear(),
        r = "".concat(o, " ").concat(a, ", ").concat(n);
      return console.log("Formatted date:", r), r
    },
    updateCalendar: function() {
      var t = this.data,
        e = t.currentYear,
        a = t.currentMonth;
      t.selectedDate;
      console.log("Updating calendar for year:", e, "month:", a);
      var o = new Date(e, a, 1),
        n = new Date(e, a + 1, 0),
        r = n.getDate(),
        s = o.getDay();
      console.log("First day of the month:", o), console.log("Last day of the month:", n), console.log("Days in month:", r), console.log("Start day of the month:", s);
      for (var c = [], l = 0; l < s; l++) c.push({
        day: "",
        isPlaceholder: !0
      });
      for (var i = 1; i <= r; i++) {
        var d = "".concat(e, "-").concat((a + 1).toString().padStart(2, "0"), "-").concat(i.toString().padStart(2, "0")),
          u = d === this.data.selectedDate,
          h = 1 === new Date(e, a, i).getDay();
        c.push({
          day: i,
          fullDate: d,
          isSelected: u,
          isMonday: h
        })
      }
      console.log("Generated dates:", c), this.setData({
        dates: c
      })
    },
    selectDate: function(e) {
      var a = e.currentTarget.dataset.date;
      if (console.log("Date selected:", a), a) {
        var o = this.formatDate(a);
        this.setData({
          selectedDate: a,
          formattedDate: o,
          dates: this.data.dates.map((function(e) {
            return t(t({}, e), {}, {
              isSelected: e.fullDate === a
            })
          }))
        }), console.log("Updated selectedDate and dates:", this.data.selectedDate, this.data.dates)
      }
    },
    changeMonth: function(t) {
      var e = this,
        a = parseInt(t.currentTarget.dataset.step);
      console.log("Change month by step:", a);
      var o = this.data.currentMonth + a,
        n = this.data.currentYear;
      o < 0 ? (o = 11, n--) : o > 11 && (o = 0, n++), this.setData({
        currentYear: n,
        currentMonth: o
      }, (function() {
        console.log("Month changed, updating calendar..."), e.updateCalendar()
      }))
    },
    switchToSpring: function() {
      var t = this,
        e = (new Date).getFullYear();
      this.setData({
        currentYear: e,
        currentMonth: 1
      }, (function() {
        t.updateCalendar()
      }))
    },
    switchToFall: function() {
      var t = this,
        e = (new Date).getFullYear();
      this.setData({
        currentYear: e,
        currentMonth: 8
      }, (function() {
        t.updateCalendar()
      }))
    },
    confirm: function() {
      console.log("Confirm button clicked. Selected date:", this.data.selectedDate), wx.setStorageSync("semesterStartDate", this.data.selectedDate), wx.setStorageSync("semesterStartDateBaseline", e.getConfig().SEMESTER_START_DATE), this.triggerEvent("confirm", {
        value: this.data.selectedDate
      }), this.setData({
        show: !1
      }), console.log("Popup closed.")
    },
    close: function() {
      console.log("Close button clicked."), this.triggerEvent("close"), this.setData({
        show: !1
      })
    },
    resetToDefault: function() {
      var t = this,
        a = ["✨", "🌟", "💫", "🌈", "💕", "🎀", "🎉", "🥳", "🔙"],
        o = a[Math.floor(Math.random() * a.length)],
        n = e.getConfig(),
        r = this.data.defaultDate || n.SEMESTER_START_DATE;
      console.log("Reset to default date:", r);
      var s = new Date(r);
      this.setData({
        currentYear: s.getFullYear(),
        currentMonth: s.getMonth(),
        selectedDate: this.formatDateYMD(s),
        formattedDate: this.formatDate(s)
      }, (function() {
        t.updateCalendar(), t.triggerEvent("resetdefault", {
          value: t.formatDateYMD(s),
          formattedDate: t.formatDate(s),
          emoji: o
        })
      }))
    }
  }
});