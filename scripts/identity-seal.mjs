// TRDD-W4MTW35A — the operator's manual re-seal / verify entry point.
//
// Usage:
//   node --import tsx scripts/identity-seal.mjs seal      re-seal current contents
//   node --import tsx scripts/identity-seal.mjs verify    verify and exit 0/1
//
// WHY A SCRIPT: an operator who edits a sealed file by hand (or restores one from a
// backup) leaves the seal disagreeing with disk, and the server then boots read-only.
// This is the sanctioned way to bless the new contents without hand-editing the seal.
// Agents have no reason to run it — and resealing does not help them anyway, because
// the seal is tamper-EVIDENCE (see lib/identity-seal.ts header), not containment.

async function main() {
  const cmd = process.argv[2]
  const mod = await import('../lib/identity-seal.ts')

  if (cmd === 'seal') {
    mod.sealIdentityFiles()
    console.log('[identity-seal] sealed current contents of', mod.SEALED_FILES.length, 'identity files')
    return 0
  }
  if (cmd === 'verify') {
    const r = mod.verifyIdentitySeal()
    console.log(r.details)
    for (const row of r.results) console.log(' ', row.status.padEnd(10), row.file)
    return r.ok ? 0 : 1
  }
  console.error('usage: node --import tsx scripts/identity-seal.mjs seal|verify')
  return 2
}

main().then(code => process.exit(code)).catch(err => {
  console.error('[identity-seal] failed:', err?.message ?? err)
  process.exit(1)
})
