var e = require("../../@babel/runtime/helpers/toConsumableArray"),
  t = require("../../utils/gradientUtils.js");
Page({
  data: {
    courseId: "",
    courseName: "",
    courseDetail: "",
    courseColor: "",
    headerGradientColor: "",
    noteText: "",
    images: [],
    viewMode: !0
  },
  onLoad: function(e) {
    console.log("笔记页面加载，接收到的参数:", e);
    var o = e.courseId ? decodeURIComponent(e.courseId) : "",
      a = e.courseName ? decodeURIComponent(e.courseName) : "未知课程",
      s = e.courseDetail ? decodeURIComponent(e.courseDetail) : "",
      r = e.courseColor ? decodeURIComponent(e.courseColor) : "#3f86f3",
      c = t.generateHeaderGradient(r);
    if (!o) return console.error("缺少必要参数 courseId:", e), void wx.showToast({
      title: "无法加载笔记信息",
      icon: "none"
    });
    this.setData({
      courseId: o,
      courseName: a,
      courseDetail: s,
      courseColor: r,
      headerGradientColor: c
    }), console.log("设置数据(已解码):", this.data), this.loadNote()
  },
  loadNote: function() {
    var e = this.data.courseId;
    try {
      var t = (wx.getStorageSync("courseNotes") || {})[e] || {
        text: "",
        images: []
      };
      this.setData({
        noteText: t.text,
        images: t.images || []
      })
    } catch (e) {
      console.error("加载笔记失败:", e), wx.showToast({
        title: "加载笔记失败",
        icon: "none"
      })
    }
  },
  switchToEdit: function() {
    this.setData({
      viewMode: !1
    })
  },
  onNoteInput: function(e) {
    this.setData({
      noteText: e.detail.value
    })
  },
  chooseImage: function() {
    var t = this;
    wx.chooseMedia({
      count: 9,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: function(o) {
        var a = t.data.images,
          s = o.tempFiles.map((function(e) {
            return e.tempFilePath
          }));
        t.setData({
          images: [].concat(e(a), e(s))
        })
      }
    })
  },
  previewImage: function(e) {
    var t = e.currentTarget.dataset.url,
      o = this.data.images;
    wx.previewImage({
      current: t,
      urls: o,
      showmenu: !0,
      success: function() {
        console.log("图片预览成功")
      },
      fail: function(e) {
        console.error("图片预览失败:", e), wx.showToast({
          title: "预览失败",
          icon: "none"
        })
      }
    })
  },
  deleteImage: function(e) {
    var t = this,
      o = e.currentTarget.dataset.index,
      a = this.data.images;
    wx.showModal({
      title: "删除图片",
      content: "确定要删除这张图片吗？",
      confirmColor: "#ff4d4f",
      success: function(e) {
        e.confirm && (a.splice(o, 1), t.setData({
          images: a
        }), wx.showToast({
          title: "已删除",
          icon: "success"
        }))
      }
    })
  },
  saveNote: function() {
    var e = this.data,
      t = e.courseId,
      o = e.noteText,
      a = e.images;
    try {
      var s = wx.getStorageSync("courseNotes") || {};
      s[t] = {
        text: o,
        images: a,
        updateTime: (new Date).getTime()
      }, wx.setStorageSync("courseNotes", s), this.setData({
        viewMode: !0
      }), wx.showToast({
        title: "笔记已保存",
        icon: "success"
      })
    } catch (e) {
      console.error("保存笔记失败:", e), wx.showToast({
        title: "保存笔记失败",
        icon: "none"
      })
    }
  },
  navigateBack: function() {
    wx.navigateBack({
      fail: function() {
        wx.switchTab({
          url: "/pages/schedule/schedule"
        })
      }
    })
  }
});