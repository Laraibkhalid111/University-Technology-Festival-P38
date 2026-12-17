import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// On Windows a terminal can report the drive letter in lowercase (c:\ instead of C:\).
// Vitest then loads its own modules twice and every suite fails. Using the folder's real
// on-disk spelling as the root avoids that.
const root = fs.realpathSync.native(fileURLToPath(new URL(".", import.meta.url)));

export default defineConfig({
  root,
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    // The first run downloads a MongoDB binary for the in-memory replica set.
    hookTimeout: 600000,
    testTimeout: 30000,
  },
});
