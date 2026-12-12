import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { build } from "esbuild";
const file = (p) => read(p, "utf8");
const {
  outputFiles: [bundle],
} = await build({
  entryPoints: ["app.mjs"],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  target: "es2020",
});
let fonts = "",
  credits = file("node_modules/three/LICENSE");
for (const [name, f] of [
  ["Manrope", "manrope"],
  ["JetBrains", "jetbrains-mono"],
]) {
  const dir = "node_modules/@fontsource-variable/" + f + "/";
  credits += "\n" + file(dir + "LICENSE");
  for (const sub of ["latin", "cyrillic"]) {
    const data = read(
      dir + "files/" + f + "-" + sub + "-wght-normal.woff2",
    ).toString("base64");
    fonts +=
      "@font-face{font-family:" +
      name +
      ";font-weight:200 800;src:url(data:font/woff2;base64," +
      data +
      ') format("woff2");unicode-range:' +
      (sub === "latin" ? "U+0000-03FF,U+2000-FFFF" : "U+0400-052F") +
      "}";
  }
}
const html = file("template.html")
  .replace("/*fonts*/", () => fonts)
  .replace("/*styles*/", () => file("site.css"))
  .replace("/*bundle*/", () =>
    bundle.text.replace(/<\/script/gi, "<\\/script"),
  );
mkdirSync("../outputs", { recursive: true });
write("../outputs/index.html", html + "\n<!--\n" + credits + "\n-->");
