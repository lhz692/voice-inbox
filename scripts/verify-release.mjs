import { access, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const expectedTag = process.argv[2];
const errors = [];

const readJson = async (fileName) =>
  JSON.parse(await readFile(join(root, fileName), "utf8"));

const [manifest, pkg, versions] = await Promise.all([
  readJson("manifest.json"),
  readJson("package.json"),
  readJson("versions.json")
]);

if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
  errors.push(`manifest.json 的版本号不是 x.y.z 格式：${manifest.version}`);
}

if (manifest.version !== pkg.version) {
  errors.push(
    `版本号不一致：manifest.json=${manifest.version}，package.json=${pkg.version}`
  );
}

if (manifest.id !== pkg.name) {
  errors.push(`插件 ID 不一致：manifest.json=${manifest.id}，package.json=${pkg.name}`);
}

if (versions[manifest.version] !== manifest.minAppVersion) {
  errors.push(
    `versions.json 缺少 ${manifest.version} → ${manifest.minAppVersion} 的映射`
  );
}

if (expectedTag && expectedTag !== manifest.version) {
  errors.push(
    `Release 标签必须与插件版本完全一致：标签=${expectedTag}，版本=${manifest.version}`
  );
}

for (const fileName of [
  "main.js",
  "manifest.json",
  "styles.css",
  "versions.json"
]) {
  try {
    await access(join(root, fileName));
  } catch {
    errors.push(`缺少发布文件：${fileName}`);
  }
}

if (errors.length > 0) {
  console.error("发布检查失败：");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(
  `发布检查通过：${manifest.name} ${manifest.version}（标签 ${expectedTag ?? manifest.version}）`
);
