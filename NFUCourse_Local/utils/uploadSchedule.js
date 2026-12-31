var o = "http://127.0.0.1:8787";

function e(e) {
  var t, a = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {},
    n = a.onSuccess,
    s = void 0 === n ? function() {} : n,
    c = a.onFail,
    d = void 0 === c ? function() {} : c,
    r = a.host,
    l = void 0 === r ? o : r;
  try {
    var i = (t = "string" == typeof e ? JSON.parse(e) : e) && 1005 === t.code,
      u = t && t.data && Array.isArray(t.data.courses),
      g = u ? t.data.courses.length : 0;
    if (i || 0 === g) {
      console.log("空课表，跳过上传（不提示错误）"), wx.setStorageSync("scheduleUploaded", !0);
      try {
        s({
          skipped: !0
        })
      } catch (o) {}
      return
    }
  } catch (o) {
    return console.error("解析课表数据失败:", o), wx.showToast({
      title: "课表数据解析失败",
      icon: "none"
    }), void d("解析课表数据失败")
  }
  wx.showLoading({
    title: "上传课表中...",
    mask: !0
  }), wx.request({
    url: "".concat(l, "/upload_schedule/"),
    method: "POST",
    data: t,
    success: function(o) {
      var e, t;
      (wx.hideLoading(), o.data && 200 === o.data.code) ? (wx.setStorageSync("scheduleUploaded", !0), console.log("课表数据上传成功，标志已设置"), s(o.data)) : (console.error("课表数据上传失败:", o.data ? o.data.msg : "未知错误"), wx.removeStorageSync("scheduleUploaded"), wx.showToast({
        title: "上传失败: " + ((null === (e = o.data) || void 0 === e ? void 0 : e.msg) || "服务器错误"),
        icon: "none",
        duration: 2e3
      }), d((null === (t = o.data) || void 0 === t ? void 0 : t.msg) || "服务器错误"))
    },
    fail: function(o) {
      wx.hideLoading(), console.error("课表数据上传请求失败:", o), wx.removeStorageSync("scheduleUploaded"), wx.showToast({
        title: "网络请求失败",
        icon: "none",
        duration: 2e3
      }), d(o.errMsg)
    }
  })
}
module.exports = {
  checkAndUploadSchedule: function() {
    var t, a = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {},
      n = a.onSuccess,
      s = void 0 === n ? function() {} : n,
      c = a.onFail,
      d = void 0 === c ? function() {} : c,
      r = a.host,
      l = void 0 === r ? o : r,
      i = wx.getStorageSync("scheduleUploaded"),
      u = wx.getStorageSync("schedule");
    if (console.log("上传检查 - 已上传标志:", i), console.log("上传检查 - 课表数据:", u ? "存在" : "不存在"), !u) return console.log("无课表数据，跳过上传"), !1;
    try {
      t = "string" == typeof u ? JSON.parse(u) : u
    } catch (o) {
      return console.warn("课表解析失败，跳过上传"), !1
    }
    var g = t && 1005 === t.code,
      h = t && t.data && Array.isArray(t.data.courses),
      S = h ? t.data.courses.length : 0;
    return g || 0 === S ? (console.log("检测到空课表（code=1005 或 courses 为空），跳过上传"), wx.setStorageSync("scheduleUploaded", !0), !1) : i ? (console.log("课表已上传过或已标记，跳过上传"), !1) : (console.log("未上传过课表，开始上传..."), e(t, {
      onSuccess: s,
      onFail: d,
      host: l
    }), !0)
  },
  uploadSchedule: e,
  HOST: o
};