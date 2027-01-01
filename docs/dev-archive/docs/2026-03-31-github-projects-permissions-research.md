# GitHub Projects V2 Permissions Research

Date: 2026-03-31

## 1. Project-Level Permission Levels

Three levels: **Read** (view only), **Write** (view + edit items/fields/views), **Admin** (view + edit + manage collaborators/settings).

Organization owners are always Admin regardless of base role settings.

## 2. Who Can Manage Project Items

- **Read**: Can only view the project board, items, and fields.
- **Write**: Can add, move, edit, and delete items; create draft issues; modify custom fields; create/edit views.
- **Admin**: Everything Write can do, plus invite/remove collaborators and change project settings.

## 3. Repository Roles vs Projects V2

Repo roles (Read, Triage, Write, Maintain, Admin) are **independent** from Projects V2 permissions. A repo collaborator with Write on a repository does NOT automatically get Write on a linked project. Project access must be granted separately through the project's "Manage access" settings, or via the org-level base role.

## 4. Organization vs Personal Projects

- **Org projects**: Support base role for all org members, can invite teams or individuals, org owners are auto-Admin.
- **Personal (user) projects**: Can only invite individual GitHub users (not teams). Fine-grained PATs currently **cannot** access user-owned Projects V2 (known limitation).

## 5. API Permissions (PAT / GitHub App)

- **Classic PAT**: Requires `project` scope (full control) or `read:project` scope (read-only).
- **Fine-grained PAT**: Requires `Organization projects` permission with `read`, `write`, or `admin` level. User-owned projects are NOT supported by fine-grained PATs yet.
- **GitHub App**: Requires `Organization projects` permission at the desired level (read/write/admin). Projects V2 is managed via the **GraphQL API** (not REST).

## 6. Branch Protection and Collaborator Roles

Branch protection rules are repo-level (separate from Projects):
- **Required PR reviews**: PRs need N approvals from users with Write+ before merging.
- **Required status checks**: All specified CI checks must pass.
- **Push restrictions**: Only specified users/teams/apps can push to protected branches.
- **Bypass**: Repo admins and custom roles with "bypass branch protections" can bypass by default. Admins can enable "Do not allow bypassing" to enforce rules universally.
- Role mapping: Read=view only, Triage=manage issues, Write=push+merge, Maintain=manage settings (not destructive), Admin=full control including branch protection.

## 7. Inviting Collaborators to Projects V2

1. Go to Project Settings > Manage access.
2. Click "Invite collaborators."
3. Search by username or team name.
4. Select permission level (Read, Write, or Admin).
5. Click Invite.

For org projects, you can also set the base role to grant default access to all org members.

## 8. Base Role Setting

The "Base role" in org project settings controls default access for ALL organization members:
- **No access** (default): Only owners and explicitly invited users can see the project.
- **Read**: All org members can view the project.
- **Write**: All org members can view and edit.
- **Admin**: All org members are admins (use with caution).

Individual grants override the base role upward (never downward). A user granted Write individually keeps Write even if base role is Read.

## Key Takeaway for AI Maestro Integration

Project permissions and repo permissions are **two separate systems**. When setting up team collaboration:
1. Grant repo access (Write role minimum for contributors).
2. Grant project access separately (Write for task management).
3. Set branch protection on main/release branches.
4. Use a classic PAT with `project` scope or fine-grained PAT with `Organization projects: write` for API automation.
