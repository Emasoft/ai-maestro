// TRDD-X5MVYUTO: scrub known secret shapes from crash output before it reaches
// pm2-error.log or logs/crash.log. An execFile error message and stack embed the
// full argv, so a secret passed on a command line (e.g. AID_AUTH=<value> to tmux)
// would otherwise be written verbatim to both sinks.
//
// This is pattern-based: it scrubs KNOWN shapes, it is not a proof of absence.
// Shapes: AID_AUTH=<value>, aim_tk_<token>, amp_live_sk_<key>, "Bearer <token>",
// aim_session=<cookie>, and PEM private key blocks.

const PATTERNS = [
  [/AID_AUTH=[^\s'"]+/g, 'AID_AUTH=[redacted]'],
  [/aim_tk_[A-Za-z0-9_-]+/g, 'aim_tk_[redacted]'],
  [/amp_live_sk_[A-Za-z0-9_-]+/g, 'amp_live_sk_[redacted]'],
  [/Bearer\s+\S+/gi, 'Bearer [redacted]'],
  [/aim_session=[^;\s]+/g, 'aim_session=[redacted]'],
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
