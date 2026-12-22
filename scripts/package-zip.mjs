import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const releaseDir = path.resolve("release");
const unpackedDir = path.join(releaseDir, "unpacked");

fs.rmSync(releaseDir, { recursive: true, force: true });
fs.mkdirSync(path.join(unpackedDir, "dist"), { recursive: true });

fs.cpSync(path.resolve("public"), unpackedDir, { recursive: true });
fs.cpSync(path.resolve("dist"), path.join(unpackedDir, "dist"), { recursive: true });

const zipPath = path.join(releaseDir, "koopex-edge-ecom-inspector.zip");
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${unpackedDir}\\*' -DestinationPath '${zipPath}' -Force"`,
  { stdio: "inherit" }
);
console.log(`Packaged extension ZIP at: ${zipPath}`);
