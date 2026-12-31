function t(t, r) {
  4 === t.length && (t = "#" + t[1] + t[1] + t[2] + t[2] + t[3] + t[3]);
  var n = parseInt(t.substring(1, 3), 16),
    o = parseInt(t.substring(3, 5), 16),
    e = parseInt(t.substring(5, 7), 16);
  return n = Math.floor(n * (100 - r) / 100), o = (o = Math.floor(o * (100 - r) / 100)) < 255 ? o : 255, e = (e = Math.floor(e * (100 - r) / 100)) < 255 ? e : 255, "#" + (1 === (n = n < 255 ? n : 255).toString(16).length ? "0" + n.toString(16) : n.toString(16)) + (1 === o.toString(16).length ? "0" + o.toString(16) : o.toString(16)) + (1 === e.toString(16).length ? "0" + e.toString(16) : e.toString(16))
}
module.exports = {
  generateHeaderGradient: function(r) {
    r || (r = "#7986cb");
    var n = t(r, 10);
    return "linear-gradient(120deg, ".concat(r, ", ").concat(n, ")")
  },
  darkenColor: t
};