var e = require("../../@babel/runtime/helpers/objectSpread2"),
  t = require("../../@babel/runtime/helpers/typeof"),
  o = require("../../@babel/runtime/helpers/toConsumableArray"),
  a = (getApp(), require("../../utils/gradientUtils.js")),
  s = ["超级幸运", "平安喜乐", "这就是我", "长乐未央​", "岁岁欢愉", "花晨月夕​", "春祺夏安​", "星河长明​", "世界第一"];
Page({
  data: {
    courseInfo: null,
    classmates: [],
    loading: !0,
    error: !1,
    errorMsg: "",
    courseColor: "",
    headerGradientColor: "",
    host: "http://127.0.0.1:8787",
    isRefreshing: !1,
    showStudentDetail: !1,
    selectedStudent: null,
    showToast: !1,
    toastType: "loading",
    toastText: "",
    toastBg: "rgba(0, 0, 0, 0.7)",
    randomBlessing: "超级幸运"
  },
  onLoad: function(e) {
    try {
      console.log("同班同学页面加载，接收到的参数:", e);
      var t, o = JSON.parse(decodeURIComponent(e.courseInfo || "{}"));
      t = e.courseColor ? decodeURIComponent(e.courseColor) : e.color ? decodeURIComponent(e.color) : "#7986cb";
      var s = a.generateHeaderGradient(t);
      console.log("解析后的颜色值:", t), console.log("解析后的课程信息:", o), this.getCourseTimeFromScheduleCache(o), this.setData({
        courseInfo: o,
        courseColor: t,
        headerGradientColor: s,
        course_time: o.course_time || ""
      }), this.checkAndUploadSchedule(), this.loadClassmates()
    } catch (e) {
      console.error("解析课程信息失败:", e), wx.showToast({
        title: "解析课程信息失败",
        icon: "none"
      }), setTimeout((function() {
        wx.navigateBack()
      }), 1500)
    }
  },
  getCourseTimeFromScheduleCache: function(e) {
    try {
      var t = wx.getStorageSync("schedule");
      if (!t) return void console.log("未找到课表缓存数据");
      var a = "string" == typeof t ? JSON.parse(t) : t;
      if (!a.data || !a.data.courses || !Array.isArray(a.data.courses)) return void console.log("课表数据结构不正确");
      a.data.year && (e.year = a.data.year), a.data.term && (e.term = a.data.term);
      var s = a.data.courses;
      console.log("可用课程数量:", s.length);
      var c = null;
      if (e.course_id && (c = s.find((function(t) {
          return t.course_id === e.course_id
        }))) && console.log("通过course_id找到匹配课程:", c), !c && e.title && e.teacher && (c = s.find((function(t) {
          return t.title === e.title && t.teacher === e.teacher
        }))) && console.log("通过课程名称+教师找到匹配课程:", c), c) {
        console.log("找到匹配课程:", c);
        var r = "";
        c.weekday ? r = {
          1: "星期一",
          2: "星期二",
          3: "星期三",
          4: "星期四",
          5: "星期五",
          6: "星期六",
          7: "星期日"
        } [c.weekday] || "星期".concat(c.weekday) : e.weekday && (r = e.weekday), e.weekday = r;
        var n = c.time || "",
          i = "";
        if (c.sessions) i = c.sessions;
        else if (c.list_sessions && c.list_sessions.length > 0) {
          var l = Math.min.apply(Math, o(c.list_sessions)),
            u = Math.max.apply(Math, o(c.list_sessions));
          i = l === u ? "".concat(l, "节") : "".concat(l, "-").concat(u, "节")
        } else e.sessions && (i = e.sessions);
        e.sessions = i;
        var d = "";
        if (c.weeks) d = c.weeks;
        else if (c.list_weeks && c.list_weeks.length > 0) {
          var h = c.list_weeks[0],
            g = c.list_weeks[c.list_weeks.length - 1];
          d = "".concat(h, "-").concat(g, "周")
        }
        var m = "";
        r && n && i ? (m = "".concat(r, " ").concat(n, " ").concat(i), d && (m += " ".concat(d))) : n && (m = n), e.original_course_time = m || n, e.course_time = n, c.course_id && (e.numeric_course_id = c.course_id), console.log("成功提取并设置课程时间，显示格式:", e.course_time), console.log("服务器传递格式:", e.original_course_time)
      } else console.log("未找到匹配的课程信息")
    } catch (e) {
      console.error("从课表缓存获取课程时间失败:", e)
    }
  },
  checkAndUploadSchedule: function() {
    var e = wx.getStorageSync("scheduleUploaded"),
      t = wx.getStorageSync("schedule");
    return console.log("上传检查 - 已上传标志:", e), console.log("上传检查 - 课表数据:", t ? "存在" : "不存在"), !e && t ? (console.log("未上传过课表，开始上传..."), this.uploadSchedule(t), !0) : (console.log("课表已上传过或无数据，跳过上传"), !1)
  },
  uploadSchedule: function(e) {
    var o, a = this;
    try {
      if (o = "string" == typeof e ? JSON.parse(e) : e, console.log("课表数据原始格式:", t(e)), !o.data || !o.data.courses) return console.error("课表数据格式不正确，没有找到courses数组"), console.log("课表数据内容:", JSON.stringify(o).substring(0, 200) + "..."), void wx.showToast({
        title: "课表数据格式错误",
        icon: "none"
      });
      if (!Array.isArray(o.data.courses) || 0 === o.data.courses.length) return console.error("课程数据为空或不是数组"), void wx.showToast({
        title: "课表数据为空",
        icon: "none"
      });
      var s = o.data.courses[0];
      if (console.log("课程示例:", JSON.stringify(s).substring(0, 200)), console.log("课程ID:", s.course_id), !s.course_id) return void console.error("课程ID不存在");
      try {
        var c = o.data.courses,
          r = {};
        c.forEach((function(e) {
          if (e.course_id && e.title) {
            var t = "".concat(e.title, "_").concat(e.teacher || "", "_").concat(e.place || "").trim();
            r[t] = e.course_id
          }
        })), wx.setStorageSync("courseIdMappings", r), console.log("课程ID映射表已更新，共映射", Object.keys(r).length, "门课程")
      } catch (e) {
        console.error("建立课程ID映射表失败:", e)
      }
    } catch (e) {
      return console.error("解析课表数据失败:", e), void wx.showToast({
        title: "课表数据解析失败",
        icon: "none"
      })
    }
    this.showCustomToast("上传课表中...", "loading", 0), wx.request({
      url: "".concat(this.data.host, "/upload_schedule/"),
      method: "POST",
      data: o,
      success: function(e) {
        var t;
        (a.hideCustomToast(), e.data && 200 === e.data.code) ? (wx.setStorageSync("scheduleUploaded", !0), console.log("课表数据上传成功，标志已设置"), console.log("服务器响应:", e.data), a.loadClassmates(!0)) : (console.error("课表数据上传失败:", e.data ? e.data.msg : "未知错误"), console.log("服务器响应详情:", e.data), wx.removeStorageSync("scheduleUploaded"), a.showCustomToast("上传失败: " + ((null === (t = e.data) || void 0 === t ? void 0 : t.msg) || "服务器错误"), "loading", 2e3), a.setData({
          loading: !1,
          isRefreshing: !1
        }))
      },
      fail: function(e) {
        a.hideCustomToast(), console.error("课表数据上传请求失败:", e), wx.removeStorageSync("scheduleUploaded"), a.showCustomToast("网络请求失败: " + e.errMsg, "loading", 2e3), a.setData({
          loading: !1,
          isRefreshing: !1
        })
      }
    })
  },
  loadClassmates: function() {
    var t = this,
      o = arguments.length > 0 && void 0 !== arguments[0] && arguments[0];
    if (this.data.courseInfo && this.data.courseInfo.course_id) {
      this.setData({
        loading: !0,
        error: !1
      });
      var a = this.data.courseInfo,
        s = a.course_id,
        c = a.title,
        r = a.teacher,
        n = a.classroom,
        i = a.weekday;
      console.log("当前课程信息:", this.data.courseInfo);
      var l = this.data.courseInfo.numeric_course_id || s,
        u = this.data.courseInfo.year || 2024,
        d = this.data.courseInfo.term || 2,
        h = this.data.courseInfo.original_course_time || this.data.courseInfo.course_time || this.data.course_time || "";
      h || (this.getCourseTimeFromScheduleCache(this.data.courseInfo), h = this.data.courseInfo.original_course_time || this.data.courseInfo.course_time || "", u = this.data.courseInfo.year || 2024, d = this.data.courseInfo.term || 2, h && this.setData({
        course_time: this.formatCourseTime(h)
      })), console.log("加载同班同学 - 课程ID: ".concat(l, ", 课程名称: ").concat(c, ", 教师: ").concat(r, ", 教室: ").concat(n, ", 时间: ").concat(h, ", 星期: ").concat(i, ", 原始时间: ").concat(this.data.courseInfo.original_course_time, ", 学年: ").concat(u, ", 学期: ").concat(d));
      wx.getStorageSync("studentId");
      var g = wx.getStorageSync("classmatesCacheVersion") || 0,
        m = "classmates_".concat(l, "_").concat(c, "_").concat(r, "_").concat(n, "_").concat(h, "_").concat(u, "_").concat(d);
      if (o) wx.removeStorageSync(m), console.log("强制刷新，清除缓存");
      else {
        var _ = wx.getStorageSync(m);
        if (_ && _.version === g) {
          if (_.courseDetails) {
            var f = "";
            if (_.courseDetails.course_time) {
              f = this.formatCourseTime(_.courseDetails.course_time);
              var v = e({}, _.courseDetails);
              v.course_time = f, v.original_course_time = _.courseDetails.course_time, this.setData({
                courseInfo: e(e({}, this.data.courseInfo), v),
                course_time: f
              })
            } else this.setData({
              courseInfo: e(e({}, this.data.courseInfo), _.courseDetails)
            });
            console.log("从缓存加载并格式化课程详情:", {
              "原始时间": _.courseDetails.course_time,
              "格式化后": f,
              "当前状态": this.data.courseInfo.course_time
            }), this.debugCourseTime()
          }
          return this.setData({
            classmates: _.data,
            loading: !1
          }), void console.log("使用缓存的同班同学数据:", _.data.length, "位同学")
        }
      }
      console.log("请求同班同学数据 - 课程ID: ".concat(l, ", 课程名称: ").concat(c, ", 教师: ").concat(r, ", 教室: ").concat(n, ", 时间: ").concat(h, ", 星期: ").concat(i, ", 学年: ").concat(u, ", 学期: ").concat(d));
      var w = this.data.courseInfo.original_course_time || h,
        S = {
          course_id: l,
          course_title: c,
          teacher_name: r,
          classroom: n,
          course_time: w,
          weekday: i,
          year: u,
          term: d,
          student_id: wx.getStorageSync("studentId") || "",
          cache_version: wx.getStorageSync("classmatesCacheVersion") || 0,
          force_refresh: o
        };
      console.log("发送请求数据:", S), wx.request({
        url: "".concat(this.data.host, "/get_classmates/"),
        method: "POST",
        data: S,
        success: function(o) {
          if (console.log("服务器返回同班同学数据:", o.data), 200 === o.data.code && o.data.data)
            if (o.data.data.classmates) {
              var a = wx.getStorageSync("username") || "";
              console.log("当前用户学号(username):", a);
              var s = o.data.data.classmates.map((function(e) {
                  var o = e.student_id === a;
                  return o && console.log("找到当前用户:", e.student_name, e.student_id), {
                    student_id: e.student_id,
                    name: e.student_name || "未知姓名",
                    class_name: t.getClassNameFromStudentId(e.student_id),
                    is_current_user: o
                  }
                })),
                c = o.data.data.cache_version || g,
                i = t.data.courseInfo || {},
                l = "";
              if (o.data.data.course_details) {
                var u = o.data.data.course_details.course_time || "";
                u && (l = t.formatCourseTime(u));
                var d = o.data.data.course_details.teacher_name,
                  h = r;
                d && h && d !== h && (console.warn("服务器返回的教师名称(".concat(d, ")与原始教师名称(").concat(h, ")不一致，保留原始教师名称")), o.data.data.course_details.teacher_display = h, o.data.data.course_details.server_teacher = d), u && w && u !== w && (console.warn("服务器返回的课程时间(".concat(u, ")与原始课程时间(").concat(w, ")不一致，保留原始时间信息")), o.data.data.course_details.client_course_time = w);
                var _ = o.data.data.course_details.location,
                  f = n;
                _ && f && _ !== f && (console.warn("服务器返回的地点(".concat(_, ")与原始地点(").concat(f, ")不一致，保留原始地点")), o.data.data.course_details.location_display = f, o.data.data.course_details.server_location = _), i = e(e(e({}, i), o.data.data.course_details), {}, {
                  original_teacher: r,
                  display_teacher: r || o.data.data.course_details.teacher_name,
                  original_classroom: n,
                  display_classroom: n || o.data.data.course_details.location,
                  original_course_time: w,
                  client_course_time: t.formatCourseTime(w),
                  server_course_time: l,
                  server_original_time: u
                }), t.setData({
                  courseInfo: i,
                  course_time: t.formatCourseTime(w)
                }), console.log("从服务器获取到课程详情:", {
                  "原始时间": u,
                  "格式化后时间": l,
                  "客户端时间": t.formatCourseTime(w),
                  "更新后状态": t.data.courseInfo
                }), t.debugCourseTime()
              }
              wx.setStorageSync(m, {
                data: s,
                courseDetails: o.data.data.course_details || {},
                version: c,
                timestamp: Date.now()
              }), o.data.data.cache_updated && wx.setStorageSync("classmatesCacheVersion", c), t.setData({
                classmates: s,
                loading: !1,
                isRefreshing: !1
              }), console.log("找到 ".concat(s.length, " 位同班同学"))
            } else t.setData({
              classmates: [],
              loading: !1,
              isRefreshing: !1
            });
          else t.setData({
            loading: !1,
            error: !0,
            isRefreshing: !1,
            errorMsg: "获取同班同学失败：" + (o.data && o.data.msg ? o.data.msg : "未知错误"),
            classmates: []
          }), console.error("获取同班同学失败:", o.data)
        },
        fail: function(e) {
          console.error("网络请求失败:", e), t.setData({
            loading: !1,
            error: !0,
            isRefreshing: !1,
            errorMsg: "网络请求失败：" + e.errMsg,
            classmates: []
          })
        }
      })
    } else this.setData({
      loading: !1,
      error: !0,
      errorMsg: "课程信息不完整"
    })
  },
  getClassNameFromStudentId: function(e) {
    if (!e || "string" != typeof e || e.length < 8) return "未知年级";
    try {
      var t = "20" + e.substring(0, 2);
      return "".concat(t, "级")
    } catch (e) {
      return "未知年级"
    }
  },
  refreshClassmates: function() {
    var e = this;
    if (this.data.isRefreshing) console.log("已在刷新中，跳过操作");
    else {
      this.setData({
        isRefreshing: !0
      });
      var t = wx.getStorageSync("classmatesLastRefresh") || 0,
        o = Date.now(),
        a = o - t > 6e5;
      console.log("上次刷新时间:", new Date(t).toLocaleTimeString()), console.log("当前时间:", new Date(o).toLocaleTimeString()), console.log("距离上次刷新:", Math.floor((o - t) / 1e3 / 60), "分钟"), console.log("是否真实刷新:", a), this.showCustomToast("正在刷新...", "loading"), this.setData({
        loading: !0
      }), a ? (wx.setStorageSync("classmatesLastRefresh", o), this.clearClassmatesCaches(), console.log("执行真实刷新，获取最新同班同学数据"), this.loadClassmates(!0), setTimeout((function() {
        e.completeRefreshing()
      }), 2e3)) : (console.log("执行伪刷新，仅从缓存加载"), setTimeout((function() {
        var t = 800 + 1200 * Math.random();
        setTimeout((function() {
          e.loadClassmates(!1), e.completeRefreshing(!0), setTimeout((function() {
            e.showCustomToast("刷新成功", "success", 1500)
          }), 300)
        }), t)
      }), 500))
    }
  },
  completeRefreshing: function() {
    var e = this,
      t = arguments.length > 0 && void 0 !== arguments[0] && arguments[0];
    this.hideCustomToast(), this.setData({
      isRefreshing: !1,
      loading: !1
    }), t || setTimeout((function() {
      e.showCustomToast("刷新成功", "success", 1500)
    }), 300), t ? console.log("伪刷新完成") : console.log("真实刷新完成")
  },
  clearClassmatesCaches: function() {
    try {
      wx.getStorageInfoSync().keys.forEach((function(e) {
        e.startsWith("classmates_") && (wx.removeStorageSync(e), console.log("已清除缓存:", e))
      }))
    } catch (e) {
      console.error("清除缓存失败:", e)
    }
  },
  navigateBack: function() {
    wx.navigateBack()
  },
  onStudentTap: function(t) {
    var o = t.currentTarget.dataset.id,
      a = this.data.classmates.find((function(e) {
        return e.student_id === o
      }));
    if (a) {
      var c = wx.getStorageSync("username") || "",
        r = a.student_id === c,
        n = this.formatCourseTime(this.data.courseInfo.course_time || this.data.course_time || ""),
        i = "超级幸运";
      if (r) {
        var l = Math.floor(Math.random() * s.length);
        i = s[l]
      }
      this.setData({
        selectedStudent: e(e({}, a), {}, {
          is_current_user: r
        }),
        showStudentDetail: !0,
        course_time: n,
        randomBlessing: i
      })
    }
  },
  closeStudentDetail: function() {
    this.setData({
      showStudentDetail: !1
    })
  },
  stopPropagation: function(e) {},
  preventTouchMove: function() {},
  showDebugInfo: function() {
    try {
      var e = wx.getStorageSync("scheduleUploaded"),
        t = wx.getStorageSync("schedule"),
        o = wx.getStorageSync("studentId"),
        a = wx.getStorageSync("username"),
        s = "未知";
      if (t) try {
        var c = "string" == typeof t ? JSON.parse(t) : t;
        c && c.data && c.data.courses && (s = c.data.courses.length)
      } catch (e) {}
      var r = this.data.classmates.find((function(e) {
          return e.is_current_user
        })),
        n = this.data.courseInfo || {},
        i = "客户端时间: ".concat(n.client_course_time || "未知", "\n") + "服务器时间: ".concat(n.server_course_time || "未知", "\n") + "服务器原始时间: ".concat(n.server_original_time || "未知", "\n") + "客户端原始时间: ".concat(n.original_course_time || "未知", "\n") + "当前显示时间: ".concat(this.data.course_time || "未知"),
        l = n.match_info ? "匹配类型: ".concat(n.match_info.match_type || "未知", "\n") + "匹配分数: ".concat(n.match_info.match_score || "未知", "\n") + "匹配详情: ".concat(n.match_info.match_details || "未知", "\n") + "匹配时间: ".concat(n.match_info.match_time || "未知") : "无匹配信息",
        u = "课程ID: ".concat(n.course_id || "未知", "\n") + "课程名称: ".concat(n.course_title || n.title || "未知", "\n") + "教师: ".concat(n.teacher_name || n.teacher || "未知", "\n") + "地点: ".concat(n.location || n.place || n.classroom || "未知", "\n") + "数据库ID: ".concat(n.course_db_id || "未知", "\n\n") + "【时间信息对比】\n".concat(i, "\n\n") + "【匹配信息】\n".concat(l),
        d = "课表已上传: ".concat(e ? "是" : "否", "\n") + "课程数量: ".concat(s, "\n") + "缓存学号(studentId): ".concat(o || "未设置", "\n") + "缓存学号(username): ".concat(a || "未设置", "\n") + "同班同学数: ".concat(this.data.classmates.length, "\n") + "识别为当前用户: ".concat(r ? r.name + "(" + r.student_id + ")" : "无", "\n") + "主机: ".concat(this.data.host, "\n\n") + "【课程详情】\n".concat(u);
      wx.showModal({
        title: "调试信息",
        content: d,
        showCancel: !1
      })
    } catch (e) {
      wx.showModal({
        title: "获取调试信息失败",
        content: e.message,
        showCancel: !1
      })
    }
  },
  retryLoad: function() {
    this.refreshClassmates()
  },
  onShareAppMessage: function() {
    return {
      title: "".concat(this.data.courseInfo.title, " 同班同学"),
      path: "/pages/schedule/schedule"
    }
  },
  showCustomToast: function(e) {
    var t = this,
      o = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : "loading",
      a = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : 1500;
    this.setData({
      showToast: !0,
      toastType: o,
      toastText: e,
      toastBg: "success" === o ? "rgba(39, 174, 96, 0.9)" : "rgba(0, 0, 0, 0.7)"
    }), a > 0 && setTimeout((function() {
      t.hideCustomToast()
    }), a)
  },
  hideCustomToast: function() {
    this.setData({
      showToast: !1
    })
  },
  formatCourseTime: function(e) {
    if (!e) return "";
    var t = e.replace(/\s*\d+(-\d+)?周$/, ""),
      o = t.match(/(星期[一二三四五六日1-7])\s+/),
      a = t.match(/(\d+-\d+节|\d+节)/);
    return o && a ? "".concat(o[1], " ").concat(a[1]) : t
  },
  getDisplayCourseTime: function(e) {
    return this.formatCourseTime(e)
  },
  getServerCourseTime: function(e) {
    return e || ""
  },
  debugCourseTime: function() {
    var e;
    console.log("当前课程时间状态：", {
      "courseInfo.course_time": null === (e = this.data.courseInfo) || void 0 === e ? void 0 : e.course_time,
      "data.course_time": this.data.course_time,
      "courseInfo完整对象": this.data.courseInfo
    })
  }
});