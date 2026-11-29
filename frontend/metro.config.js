const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
// Generated exports and test traces are not source; ignore them during preview.
const escapedRoot = __dirname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList || []),
  new RegExp(
    "^" +
      escapedRoot +
      "[/\\\\](backend|dist|test-results|playwright-report)([/\\\\]|$)",
  ),
];
module.exports = config;
