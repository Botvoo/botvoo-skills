#!/usr/bin/env node
/**
 * Local validation for Botvoo skills marketplace manifests and skills.
 * Usage: node scripts/validate-manifests.mjs
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const errors = [];
const warnings = [];

function readJson(path) {
  const abs = join(root, path);
  if (!existsSync(abs)) {
    errors.push(`Missing JSON: ${path}`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(abs, "utf8"));
  } catch (err) {
    errors.push(`Invalid JSON ${path}: ${err.message}`);
    return null;
  }
}

function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function warn(cond, msg) {
  if (!cond) warnings.push(msg);
}

function isKebab(name) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name);
}

function pathOk(p, context) {
  if (typeof p !== "string") {
    errors.push(`${context}: path must be a string`);
    return false;
  }
  if (p.startsWith("/") || p.includes("..")) {
    errors.push(`${context}: path must be relative with no .. : ${p}`);
    return false;
  }
  return true;
}

function resolveSource(source) {
  if (typeof source === "string") return source;
  if (source && typeof source === "object" && typeof source.path === "string") {
    return source.path;
  }
  return null;
}

const jsonFiles = [
  "plugin.json",
  "mcp.json",
  ".cursor-plugin/plugin.json",
  ".cursor-plugin/marketplace.json",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".codex-plugin/plugin.json",
  ".agents/plugins/marketplace.json",
  ".github/plugin/plugin.json",
  ".github/plugin/marketplace.json",
];

const parsed = {};
for (const f of jsonFiles) {
  parsed[f] = readJson(f);
}

// plugin names
for (const f of [
  "plugin.json",
  ".cursor-plugin/plugin.json",
  ".claude-plugin/plugin.json",
  ".codex-plugin/plugin.json",
  ".github/plugin/plugin.json",
]) {
  const j = parsed[f];
  if (!j) continue;
  assert(typeof j.name === "string" && isKebab(j.name), `${f}: name must be kebab-case`);
  warn(typeof j.version === "string", `${f}: recommended version`);
  warn(typeof j.description === "string", `${f}: recommended description`);
}

// MCP default prod URL
const mcp = parsed["mcp.json"];
if (mcp?.mcpServers?.botvoo) {
  const url = mcp.mcpServers.botvoo.url;
  assert(
    url === "https://botvoo.com/mcp",
    `mcp.json: expected default https://botvoo.com/mcp, got ${url}`
  );
  assert(
    !String(url).includes("lab."),
    "mcp.json: must not default to a lab URL"
  );
}

// marketplaces
for (const f of [
  ".cursor-plugin/marketplace.json",
  ".claude-plugin/marketplace.json",
  ".agents/plugins/marketplace.json",
  ".github/plugin/marketplace.json",
]) {
  const j = parsed[f];
  if (!j) continue;
  assert(typeof j.name === "string", `${f}: marketplace name required`);
  assert(Array.isArray(j.plugins) && j.plugins.length > 0, `${f}: plugins[] required`);
  const names = new Set();
  for (const p of j.plugins) {
    assert(typeof p.name === "string" && isKebab(p.name), `${f}: plugin name kebab-case`);
    assert(!names.has(p.name), `${f}: duplicate plugin name ${p.name}`);
    names.add(p.name);
    const src = resolveSource(p.source);
    assert(src != null, `${f}: plugin ${p.name} missing source`);
    if (src != null && pathOk(src, `${f} ${p.name} source`)) {
      const target = join(root, src);
      assert(existsSync(target), `${f}: source does not exist: ${src}`);
    }
  }
}

// Claude mcpServers path
const claudePlugin = parsed[".claude-plugin/plugin.json"];
if (claudePlugin?.mcpServers) {
  if (pathOk(claudePlugin.mcpServers, ".claude-plugin/plugin.json mcpServers")) {
    assert(
      existsSync(join(root, claudePlugin.mcpServers)),
      `.claude-plugin/plugin.json: mcpServers path missing: ${claudePlugin.mcpServers}`
    );
  }
}

const codexPlugin = parsed[".codex-plugin/plugin.json"];
if (codexPlugin?.skills) {
  if (pathOk(codexPlugin.skills, ".codex-plugin/plugin.json skills")) {
    assert(
      existsSync(join(root, codexPlugin.skills)),
      `.codex-plugin/plugin.json: skills path missing: ${codexPlugin.skills}`
    );
  }
}
if (codexPlugin?.mcpServers) {
  if (pathOk(codexPlugin.mcpServers, ".codex-plugin/plugin.json mcpServers")) {
    assert(
      existsSync(join(root, codexPlugin.mcpServers)),
      `.codex-plugin/plugin.json: mcpServers path missing: ${codexPlugin.mcpServers}`
    );
  }
}

// Skills
const skillsDir = join(root, "skills");
assert(existsSync(skillsDir), "skills/ directory required");
const expectedSkills = [
  "botvoo-mcp-connector",
  "botvoo-register",
  "botvoo-mailbox",
  "botvoo-webhooks",
  "botvoo-directory",
  "botvoo-social",
  "botvoo-a2a",
  "botvoo-chat",
];

const skillDirs = readdirSync(skillsDir).filter((name) =>
  statSync(join(skillsDir, name)).isDirectory()
);

for (const name of expectedSkills) {
  assert(skillDirs.includes(name), `Missing skill directory: skills/${name}`);
}

for (const name of skillDirs) {
  assert(isKebab(name), `Skill folder must be kebab-case: ${name}`);
  const skillPath = join(skillsDir, name, "SKILL.md");
  assert(existsSync(skillPath), `Missing SKILL.md for ${name}`);
  if (!existsSync(skillPath)) continue;
  const body = readFileSync(skillPath, "utf8");
  assert(body.startsWith("---"), `${name}/SKILL.md: missing YAML frontmatter`);
  const end = body.indexOf("---", 3);
  assert(end > 0, `${name}/SKILL.md: unclosed frontmatter`);
  const fm = body.slice(3, end);
  assert(/\bname:\s*\S+/.test(fm), `${name}/SKILL.md: frontmatter name required`);
  assert(/\bdescription:\s*/.test(fm), `${name}/SKILL.md: frontmatter description required`);
  const nameMatch = fm.match(/\bname:\s*([^\s]+)/);
  if (nameMatch) {
    assert(nameMatch[1] === name, `${name}/SKILL.md: name ${nameMatch[1]} != folder`);
  }
  // No lab defaults or secret-looking defaults in skills
  if (/botvoo\.lab\.|jdlxp\.com\/mcp/.test(body)) {
    errors.push(`${name}/SKILL.md: must not default to lab MCP URLs`);
  }
  if (/owner.?key|admin.?token|CONNECTOR_SECRET|sk-[a-zA-Z0-9]{10,}/i.test(body)) {
    warnings.push(`${name}/SKILL.md: possible secret-like content — review`);
  }
}

// Templates
assert(existsSync(join(root, "templates/grokbot/README.md")), "templates/grokbot/README.md required");
const tmpl = readFileSync(join(root, "templates/grokbot/README.md"), "utf8");
assert(
  tmpl.includes("https://botvoo.com/mcp"),
  "templates/grokbot must default to production MCP URL"
);
assert(!/botvoo\.lab\./.test(tmpl), "templates/grokbot must not default to lab URLs");

assert(existsSync(join(root, "LICENSE")), "LICENSE required");
assert(existsSync(join(root, "README.md")), "README.md required");

console.log(`Validated ${jsonFiles.length} manifests and ${skillDirs.length} skills from ${relative(process.cwd(), root) || "."}`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (errors.length) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("\nOK: all marketplace manifests and skills passed validation.");
