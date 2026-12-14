import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  stat,
  open,
  unlink,
} from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runEas } from "./eas-cli.mjs";
const { values } = parseArgs({
  options: {
    build: { type: "string", multiple: true },
    version: { type: "string" },
    output: { type: "string" },
  },
});
if (!values.build?.length)
  throw new Error("Use --build EAS_BUILD_ID for each completed build.");
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
let version = values.version,
  root,
  manifest;
const hashFile = async (file) => {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
};
for (const id of values.build) {
  if (!uuid.test(id)) throw new Error("Invalid EAS build ID.");
  const build = JSON.parse(
    runEas(["build:view", id, "--json"], { capture: true }),
  );
  if (build.status !== "FINISHED")
    throw new Error(
      "Build " +
        id +
        " is " +
        build.status +
        "; artifacts are collected only after success.",
    );
  const buildVersion = build.appVersion;
  if (!version) version = buildVersion;
  if (!versionPattern.test(version ?? "") || buildVersion !== version)
    throw new Error("Build version does not match the release version.");
  const platform = build.platform?.toLowerCase(),
    profile = build.buildProfile ?? build.metadata?.buildProfile;
  const distribution = ["direct", "preview"].includes(profile)
    ? "direct"
    : "store";
  if (
    !["android", "ios"].includes(platform) ||
    (platform === "ios" && distribution !== "store")
  )
    throw new Error("Unsupported build platform/profile.");
  const format =
    platform === "ios" ? "ipa" : distribution === "direct" ? "apk" : "aab";
  root ??= path.resolve(
    values.output ??
      fileURLToPath(
        new URL("../../releases/mobile/" + version + "/", import.meta.url),
      ),
  );
  await mkdir(path.join(root, platform), { recursive: true });
  manifest ??= await readFile(path.join(root, "release.json"), "utf8")
    .then(JSON.parse)
    .catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return { version, generatedAt: new Date().toISOString(), files: [] };
    });
  if (manifest.version !== version)
    throw new Error("Output folder belongs to another version.");
  const commit = build.gitCommitHash;
  if (!/^[a-f0-9]{40}$/.test(commit ?? ""))
    throw new Error("EAS build is missing its source commit.");
  const filename = platform + "/schoaid-" + version + "." + format,
    file = path.join(root, filename),
    previous = manifest.files.find(
      (f) => f.platform === platform && f.distribution === distribution,
    );
  const exists = await stat(file)
    .then(() => true)
    .catch(() => false);
  if (exists) {
    if (previous?.buildId !== id || previous.sha256 !== (await hashFile(file)))
      throw new Error(
        "A different artifact already occupies this version. Choose a new release version.",
      );
    console.log("Already collected " + filename);
    continue;
  }
  const artifact =
    build.artifacts?.applicationArchiveUrl ?? build.artifacts?.buildUrl;
  const url = new URL(artifact);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("EAS did not return a valid HTTPS artifact.");
  const temp = file + ".partial-" + id;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(300000) });
    if (!response.ok || !response.body)
      throw new Error("Artifact download failed: " + response.status);
    await pipeline(
      Readable.fromWeb(response.body),
      createWriteStream(temp, { flags: "wx" }),
    );
    const signature = Buffer.alloc(4),
      handle = await open(temp, "r");
    try {
      await handle.read(signature, 0, 4, 0);
    } finally {
      await handle.close();
    }
    if (!signature.equals(Buffer.from([80, 75, 3, 4])))
      throw new Error("The EAS artifact is not a direct APK/AAB/IPA archive.");
    const sha256 = await hashFile(temp),
      size = (await stat(temp)).size;
    await rename(temp, file);
    const item = {
      platform,
      distribution,
      version,
      buildId: id,
      commit,
      format,
      file: filename,
      size,
      sha256,
      ...((build.runtimeVersion ?? build.runtime?.version)
        ? { runtimeVersion: build.runtimeVersion ?? build.runtime.version }
        : {}),
      ...(build.appBuildVersion
        ? { buildNumber: String(build.appBuildVersion) }
        : {}),
    };
    manifest.files = manifest.files.filter(
      (f) => !(f.platform === platform && f.distribution === distribution),
    );
    manifest.files.push(item);
    manifest.generatedAt = new Date().toISOString();
    await writeFile(
      path.join(root, "release.json.tmp"),
      JSON.stringify(manifest, null, 2) + "\n",
    );
    await rename(
      path.join(root, "release.json.tmp"),
      path.join(root, "release.json"),
    );
    console.log("Collected " + filename + " (" + size + " bytes).");
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}
console.log("Release folder: " + root);
