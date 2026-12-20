var __defProp = Object.defineProperty;

var __name = (target, value) => __defProp(target, "name", { configurable: true, value });

const On = (await import("./Worker.js")).On;

var Target_default = /* @__PURE__ */ __name(async (Current) => (await import("deepmerge-ts")).deepmerge(
  (await import("./Worker.js")).default,

  {
    define: {
      __DEV__: On ? "true" : "false",
      __INCREMENT__: `"${`${On ? "DEVELOPMENT" : "PRODUCTION"}-${(await import("ulid")).ulid()}`}"`
    },
    drop: On ? [] : ["debugger", "console"],
    entryPoints: (await import("@playform/build/Target/Function/Entry.js")).default(Current, ["Source/Configuration/*"]),
    logOverride: { "suspicious-logical-operator": "silent" },
    outbase: "Source",
    outdir: "Target",
    platform: "browser",
    treeShaking: !On
  }
), "default");

export {
  On,
  Target_default as default
};

//# sourceMappingURL=Target.js.map
