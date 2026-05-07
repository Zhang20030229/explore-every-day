const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "www");

const filesToCopy = [
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "sw.js"
];

const directoriesToCopy = ["icons", "src"];

function removeDir(targetPath) {
  if (!fs.existsSync(targetPath)) {
    return;
  }

  fs.rmSync(targetPath, { recursive: true, force: true });
}

function ensureDir(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
}

function copyFile(relativePath) {
  const source = path.join(rootDir, relativePath);
  const target = path.join(outputDir, relativePath);
  ensureDir(path.dirname(target));
  fs.copyFileSync(source, target);
}

function copyDirectory(relativePath) {
  const source = path.join(rootDir, relativePath);
  const target = path.join(outputDir, relativePath);
  ensureDir(target);
  copyDirectoryContents(source, target);
}

function copyDirectoryContents(sourceDir, targetDir) {
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });

  entries.forEach((entry) => {
    const source = path.join(sourceDir, entry.name);
    const target = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      ensureDir(target);
      copyDirectoryContents(source, target);
      return;
    }

    ensureDir(path.dirname(target));
    fs.copyFileSync(source, target);
  });
}

function build() {
  removeDir(outputDir);
  ensureDir(outputDir);

  filesToCopy.forEach(copyFile);
  directoriesToCopy.forEach(copyDirectory);

  console.log(`Web assets copied to ${outputDir}`);
}

build();
