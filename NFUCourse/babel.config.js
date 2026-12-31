module.exports = {
  presets: ["@babel/preset-env"],
  plugins: [
    ["@babel/plugin-transform-runtime", {
      absoluteRuntime: !1,
      corejs: !1,
      helpers: !0,
      regenerator: !0,
      useESModules: !1
    }]
  ]
};