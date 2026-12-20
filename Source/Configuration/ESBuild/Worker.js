export const On = process.env["NODE_ENV"] === "development" ||
    process.env["TAURI_ENV_DEBUG"] === "true";
export const Clean = process.env["Clean"] === "true";
/**
 * @module ESBuild
 *
 */
export default {
    assetNames: "Asset/[name]-[hash]",
    bundle: false,
    color: true,
    drop: On ? [] : ["debugger"],
    format: "esm",
    ignoreAnnotations: !On,
    keepNames: On,
    legalComments: On ? "inline" : "none",
    logLevel: "debug",
    metafile: true,
    minify: !On,
    outbase: "Source/Configuration",
    outdir: "Configuration",
    platform: "node",
    plugins: [
        {
            name: "Target",
            // @ts-ignore
            setup({ onStart, initialOptions: { outdir } }) {
                switch (true) {
                    case Clean === true:
                        onStart(async () => {
                            try {
                                outdir
                                    ? await (await import("node:fs/promises")).rm(outdir, {
                                        recursive: true,
                                    })
                                    : {};
                            }
                            catch (_Error) {
                                console.log(_Error);
                            }
                        });
                        break;
                    default:
                        break;
                }
            },
        },
    ],
    sourcemap: On,
    target: "esnext",
    tsconfig: "tsconfig.json",
    write: true,
};
export const { sep, posix } = await import("node:path");
