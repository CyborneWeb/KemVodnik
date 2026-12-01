const { getDefaultConfig } = require("expo/metro-config");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Ensure Metro bundles pre-populated SQLite .db files from assets/db/
if (!config.resolver.assetExts.includes("db")) {
  config.resolver.assetExts.push("db");
}

module.exports = config;
