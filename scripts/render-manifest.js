const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
require("dotenv").config();

const appId = required("MicrosoftAppId");
const publicBaseUrl = (process.env.PUBLIC_BASE_URL || "https://your-cloud-run-service-url.a.run.app").replace(/\/$/, "");
const appName = process.env.PROJECT_NAME || "CourtVision AI";
const appVersion = process.env.TEAMS_APP_VERSION || "1.0.1";
const packageDir = path.resolve(__dirname, "..", "manifest", "appPackage");

fs.mkdirSync(packageDir, { recursive: true });

const manifest = {
  "$schema": "https://developer.microsoft.com/json-schemas/teams/v1.19/MicrosoftTeams.schema.json",
  manifestVersion: "1.19",
  version: appVersion,
  id: appId,
  developer: {
    name: "CourtVision AI Team",
    websiteUrl: publicBaseUrl,
    privacyUrl: `${publicBaseUrl}/privacy`,
    termsOfUseUrl: `${publicBaseUrl}/terms`,
  },
  icons: {
    color: "color.png",
    outline: "outline.png",
  },
  name: {
    short: appName.slice(0, 30),
    full: `${appName} Teams Update Bot`,
  },
  description: {
    short: "Chat bot for Jira, GitHub, and project updates.",
    full: "A Microsoft Teams bot that summarizes Jira sprint state, blockers, GitHub activity, and deployment checklists for the project team.",
  },
  accentColor: "#0B6F6A",
  bots: [
    {
      botId: appId,
      scopes: ["personal", "team", "groupChat"],
      supportsFiles: false,
      isNotificationOnly: false,
      commandLists: [
        {
          scopes: ["personal", "team", "groupChat"],
          commands: [
            { title: "status", description: "Show project milestone summary" },
            { title: "jira", description: "Show Jira sprint snapshot" },
            { title: "blockers", description: "Show active blockers" },
            { title: "github", description: "Show GitHub PR and issue summary" },
            { title: "deploy", description: "Show Cloud Run deployment checklist" },
          ],
        },
      ],
    },
  ],
  validDomains: [new URL(publicBaseUrl).hostname],
};

fs.writeFileSync(path.join(packageDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
fs.writeFileSync(path.join(packageDir, "color.png"), createPng(192, 192, [11, 111, 106, 255], [255, 255, 255, 255]));
fs.writeFileSync(path.join(packageDir, "outline.png"), createPng(32, 32, [255, 255, 255, 0], [0, 0, 0, 255]));

console.log(`Teams app package files written to ${packageDir}`);
console.log("Zip manifest.json, color.png, and outline.png before uploading to Teams.");

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function createPng(width, height, background, foreground) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const radius = width * 0.38;

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;

    for (let x = 0; x < width; x += 1) {
      const pixelStart = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const onCircle = Math.sqrt(dx * dx + dy * dy) < radius;
      const onLetter = isLetterPixel(x / width, y / height);
      const color = onCircle || onLetter ? foreground : background;
      raw[pixelStart] = color[0];
      raw[pixelStart + 1] = color[1];
      raw[pixelStart + 2] = color[2];
      raw[pixelStart + 3] = color[3];
    }
  }

  const chunks = [
    pngChunk("IHDR", Buffer.concat([
      uint32(width),
      uint32(height),
      Buffer.from([8, 6, 0, 0, 0]),
    ])),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ];

  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks]);
}

function isLetterPixel(nx, ny) {
  const c = Math.hypot(nx - 0.5, ny - 0.5) < 0.22 && Math.hypot(nx - 0.55, ny - 0.5) > 0.13;
  const v = ny > 0.32 && ny < 0.72 && Math.abs(nx - (0.36 + (ny - 0.32) * 0.65)) < 0.035;
  return c || v;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type);
  return Buffer.concat([
    uint32(data.length),
    typeBuffer,
    data,
    uint32(crc32(Buffer.concat([typeBuffer, data]))),
  ]);
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0, 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
