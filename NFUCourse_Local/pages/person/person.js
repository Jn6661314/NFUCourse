var t = require("pinyin-pro");
Page({
  data: {
    showBackButton: !0,
    ticket: {
      time: "",
      name: "",
      date: "",
      sid: "",
      image: ""
    },
    images: ["https://c-ssl.duitang.com/uploads/blog/202301/08/20230108161945_68d1d.gif", "https://i0.hdslb.com/bfs/article/5cf5fef3945b9a2d50cb4886d9a502533ff3440a.gif", "https://alioss.gcores.com/uploads/image/fcd2c287-5544-4744-ba38-f954725b0768_watermark.gif", "https://n.sinaimg.cn/sinakd20112/564/w1564h3000/20220108/e686-862816566182ca6d6efeb8dddd9a2567.jpg", "https://c-ssl.duitang.com/uploads/blog/202208/28/20220828184449_5ded9.jpeg", "http://hbimg.huaban.com/79b68c499852eaeb7f720320b8dfca12ce57d7b2577fd-Tb9BTY", "https://s3.bmp.ovh/imgs/2025/05/07/462e607d586b5f1f.jpg", "https://c-ssl.duitang.com/uploads/blog/202503/23/8gS5X70pTg6XldG.gif", "https://c-ssl.duitang.com/uploads/blog/202408/25/5zSyzej9IO0WY4w.jpg", "https://c-ssl.duitang.com/uploads/blog/202405/19/YxSapW94TqaeDAV.jpg", "http://hbimg.huaban.com/5f4103918e0e688860065b18509003127a2b11b17313e9-p10zZR", "https://c-ssl.dtstatic.com/uploads/blog/202203/10/20220310124825_0df78.thumb.1000_0.jpeg", "https://c-ssl.duitang.com/uploads/blog/202102/09/20210209200531_c77eb.jpeg", "https://c-ssl.duitang.com/uploads/blog/202303/22/20230322160945_f70bb.jpg", "https://c-ssl.duitang.com/uploads/item/201801/31/20180131042852_aRiQr.jpeg", "http://hbimg.huaban.com/5c08bce303e2a72f570af7b4665da58621006bca1378f4-5sUlS4", "https://s3.bmp.ovh/imgs/2025/04/10/4321c73568f13145.jpeg", "http://gd-hbimg.huaban.com/2c68610a887dcfb0050014c08148c5c856b1f78123d133-tKkINB", "https://clubimg.club.vmall.com/data/attachment/forum/202108/03/175741jjeht2ntxbzqm5op.jpg", "https://p4.itc.cn/images01/20230609/7a221c25f8854de0a2e90fe027a26d7e.jpeg", "https://s3.bmp.ovh/imgs/2025/04/07/4ff06ed9ac822c5e.png", "https://c-ssl.duitang.com/uploads/item/201810/03/20181003235531_Cf2cy.gif"],
    currentImageIndex: 0
  },
  onLoad: function() {
    this.loadStaticData(), this.updateImageAndTime()
  },
  loadStaticData: function() {
    try {
      var a = wx.getStorageSync("schedule"),
        e = a ? ("string" == typeof a ? JSON.parse(a) : a) : {},
        d = e.data || {},
        meta = e.meta || {},
        u = wx.getStorageSync("username") || "",
        sid = String(d.sid || d.xh || meta.sid || (u && "demo" !== u ? u : "") || ""),
        name = String(d.name || d.xm || meta.name || wx.getStorageSync("studentName") || "").trim();
      if (!name || "未知" === name || "undefined" === name) name = "";
      var src = wx.getStorageSync("pinyinNameSource") || "",
        py = name ? wx.getStorageSync("pinyinName") || "" : "";
      if (name && (src !== name || !py || "Wei Zhi" === py)) {
        py = (0, t.pinyin)(name, {
          toneType: "none"
        }).split(" ").map((function(t) {
          return t.charAt(0).toUpperCase() + t.slice(1)
        })).join(" ");
        wx.setStorageSync("pinyinName", py), wx.setStorageSync("pinyinNameSource", name)
      } else if (!name) {
        wx.removeStorageSync("pinyinName"), wx.removeStorageSync("pinyinNameSource"), py = ""
      }
      this.setData({
        "ticket.name": py || "Student",
        "ticket.sid": sid || "未知学号"
      }), console.log("📌 学生姓名:", this.data.ticket.name), console.log("📌 学号:", this.data.ticket.sid)
    } catch (t) {
      console.error("❌ 初始化数据出错:", t)
    }
  },
  updateImageAndTime: function() {
    var t = this,
      a = Math.floor(Math.random() * this.data.images.length);
    this.setData({
      currentImageIndex: a,
      "ticket.image": this.data.images[a]
    }, (function() {
      console.log("🖼 当前图片索引:", a), console.log("📸 当前图片链接:", t.data.ticket.image)
    })), this.updateDateTime()
  },
  updateDateTime: function() {
    var t = this,
      a = new Date,
      e = "".concat(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][a.getMonth()], " ").concat(a.getDate(), ", ").concat(a.getFullYear()),
      c = a.getHours(),
      s = a.getMinutes().toString().padStart(2, "0"),
      i = c >= 12 ? "PM" : "AM";
    c = c % 12 || 12, this.setData({
      "ticket.date": e,
      "ticket.time": "".concat(c, ":").concat(s, " ").concat(i)
    }, (function() {
      console.log("📅 日期已更新:", t.data.ticket.date), console.log("⏰ 时间已更新:", t.data.ticket.time)
    }))
  },
  goBack: function() {
    wx.navigateBack()
  }
});