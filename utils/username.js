// utils/username.js — the same username rules as the server (functions/username.js).
export const normalizeUsername = (v) => String(v ?? "").trim().replace(/^@/, "").toLowerCase();

// "" when the username looks fine; otherwise the reason. The server has the final say (taken/reserved names).
export function usernameProblem(raw) {
  const name = normalizeUsername(raw);
  if (!name) return "Enter a username.";
  if (name.length < 3 || name.length > 20) return "Use 3 to 20 characters.";
  if (!/^[a-z][a-z0-9._]*$/.test(name)) return "Start with a letter. Use only letters, numbers, dots and underscores.";
  if (/[._]{2,}/.test(name) || /[._]$/.test(name)) return "No double dots/underscores, and don't end with one.";
  return "";
}