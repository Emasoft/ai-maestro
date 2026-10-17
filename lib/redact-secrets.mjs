// TRDD-X5MVYUTO: scrub known secret shapes from crash output before it reaches
// pm2-error.log or logs/crash.log. An execFile error message and stack embed the
// full argv, so a secret passed on a command line (e.g. AID_AUTH=<value> to tmux)
// would otherwise be written verbatim to both sinks.
//
// This is pattern-based: it scrubs KNOWN shapes, it is not a proof of absence.
// Shapes: AID_AUTH=<value>, AID_AUTH: '<value>' (util.inspect key/value form),
// AID_AUTH: `<value>` (util.inspect backtick form), "AID_AUTH":"<value>" (JSON form),
// aim_tk_<token>, amp_live_sk_<key>, "Bearer <token>", aim_session=<cookie>,
// sk-ant-<kind><nn>-<token> (Anthropic keys and Claude OAuth tokens; the oat01 access-token shape is per tests/unit/oauth-rotator-safe-storage.test.ts:272, other kinds such as ort01, api03, admin01 are inferred),
// and PEM private key blocks.
// NOT covered: governance password, SMTP password on a `-w` argv, sudo tokens,
// raw-hex host keys (private.hex), generic password=/token= pairs,
// X-Sudo-Token header values, cookies other than aim_session,
// double-encoded JSON \"AID_AUTH\":\"…\" (a JSON string nested in JSON).

const PATTERNS = [
  [/"AID_AUTH"\s*:\s*"[^"]*"/g, '"AID_AUTH":"[redacted]"'],
  [/AID_AUTH:\s*`[^`]*`/g, 'AID_AUTH: `[redacted]`'],
  [/AID_AUTH=[^\s'"]+/g, 'AID_AUTH=[redacted]'],
  [/AID_AUTH:\s*(['"])[^'"]*\1/g, 'AID_AUTH: $1[redacted]$1'],
  [/aim_tk_[A-Za-z0-9_-]+/g, 'aim_tk_[redacted]'],
  [/amp_live_sk_[A-Za-z0-9_-]+/g, 'amp_live_sk_[redacted]'],
  [/Bearer\s+\S+/gi, 'Bearer [redacted]'],
  [/aim_session=[^;\s]+/g, 'aim_session=[redacted]'],
  [/sk-ant-[a-z]{2,8}\d{0,3}-[A-Za-z0-9_-]+/g, 'sk-ant-[redacted]'],
  [
    /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----/g,
    '[redacted private key]'
  ]
]

export function redactSecrets(text) {
  let out = String(text)
  for (const [pattern, replacement] of PATTERNS) out = out.replace(pattern, replacement)
  return out
}

// TRDD-X5MVYUTO: an exception thrown inside an uncaughtException listener is fatal
// (Node exits with code 7), so the scrub must never be able to kill the server it
// protects. util.inspect throws on a throwing [util.inspect.custom], and a template/String
// coercion throws on a hostile toString or a null-prototype object. The fallback is a
// FIXED string, so no secret can reach the sink through it; the console header line and
// the crash.log header (via formatCrashEntry) still record that the crash happened.
export function renderRedacted(value, render) {
  try {
    return redactSecrets(render(value))
  } catch {
    return '[CRASH-GUARD] value could not be rendered'
  }
}

// TRDD-X5MVYUTO: only the VALUE goes through renderRedacted, never the whole entry. The
// caller builds the header (timestamp + kind + origin), so a value that cannot be rendered
// still leaves the timestamp, the header and the "\n\n" separator in crash.log.
export function formatCrashEntry(header, value) {
  return `${header}\n${renderRedacted(value, (v) => String(v?.stack || v))}\n\n`
}
