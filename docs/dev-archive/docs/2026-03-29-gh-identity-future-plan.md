# Future: GitHub Identity Authentication + Git Credentials Switch

## Current State (v0.27.0)
- Simple userName + single password in governance.json
- User can set/change password via Settings → Host card → User section
- GovernancePasswordDialog shows display name field in setup mode

## Future Implementation (follow-up PR)

### Per-GH-Identity Passwords
- Each `gh auth status` identity has its own salted+hashed password
- Switching GH users (`gh auth switch`) requires different password
- Storage: governance.json `{ identities: { "<gh-username>": { passwordHash, createdAt } } }`
- Localhost-only restriction for password creation

### Git Credentials Auto-Switch
- When user switches GH identity, AI Maestro also switches git global credentials
- `git config --global user.name` and `git config --global user.email` auto-updated
- Each GH user has different git credentials to distinguish commits
- Agent-level git configs (`git config --local`) may also need updating for per-agent repos

### Registration Flow
- Settings → Host card → detected GH identities listed
- "Register" button for new identities
- "Forgot Password" with localhost-only reset
- Password requirements: min 8 chars, uppercase, lowercase, digit

### Security
- bcrypt with 12 salt rounds
- No 2FA for now
- Agents cannot read governance.json (outside working directories)
