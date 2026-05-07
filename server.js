const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const requestedRoot = process.argv[2] ? path.resolve(__dirname, process.argv[2]) : __dirname;
const root = requestedRoot.startsWith(__dirname) ? requestedRoot : __dirname;
const port = Number(process.env.PORT) || 4173;

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

function safeResolve(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  const filePath = path.normalize(path.join(root, cleanPath));
  if (!filePath.startsWith(root)) {
    return null;
  }

  return filePath;
}

function readFile(targetPath, response) {
  fs.readFile(targetPath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("404 Not Found");
      return;
    }

    const extension = path.extname(targetPath).toLowerCase();
    const contentType = mimeTypes[extension] || "application/octet-stream";
    response.writeHead(200, { "Content-Type": contentType });
    response.end(content);
  });
}

const server = http.createServer((request, response) => {
  const requestPath = request.url === "/" ? "/index.html" : request.url;
  const resolved = safeResolve(requestPath);

  if (!resolved) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  fs.stat(resolved, (error, stats) => {
    if (!error && stats.isDirectory()) {
      readFile(path.join(resolved, "index.html"), response);
      return;
    }

    readFile(resolved, response);
  });
});

server.listen(port, "0.0.0.0", () => {
  const networks = os.networkInterfaces();
  const candidates = [];

  Object.values(networks).forEach((network) => {
    (network || []).forEach((entry) => {
      if (entry.family === "IPv4" && !entry.internal) {
        candidates.push(`http://${entry.address}:${port}`);
      }
    });
  });

  console.log(`Static server ready at http://localhost:${port}`);
  console.log(`Serving files from ${root}`);

  if (candidates.length > 0) {
    console.log("LAN preview:");
    candidates.forEach((url) => console.log(`  ${url}`));
  }
});
