Object.defineProperty(exports, "__esModule", {
  value: !0
}), exports.getOpenid = function() {
  return new Promise((function(o, e) {
    wx.login({
      success: function(n) {
        n.code ? wx.request({
          url: "http://127.0.0.1:8787/get_openid",
          method: "POST",
          data: {
            code: n.code
          },
          success: function(n) {
            console.log("获取 openid 响应:", n.data), n.data.openid ? (wx.setStorageSync("openid", n.data.openid), o(n.data.openid)) : (console.error("未获取到 openid:", n.data), e("未获取到 openid"))
          },
          fail: function(o) {
            console.error("请求失败:", o), e("请求失败")
          }
        }) : (console.error("wx.login 失败:", n), e("wx.login 失败"))
      },
      fail: function(o) {
        console.error("wx.login 调用失败:", o), e("wx.login 调用失败")
      }
    })
  }))
};