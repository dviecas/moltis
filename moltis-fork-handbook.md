# Moltis Fork Management Handbook

> **Purpose:** Reference document for maintaining the Nebula Deck fork of Moltis.
> This fork integrates Moltis with the Go backend for multi-tenant SaaS deployment.
>
> **Last updated:** May 19, 2026

---

## 1. Repository Layout

```
~/playground/
├── moltis/                        ← Moltis fork (separate repo)
│   ├── crates/
│   │   ├── provider-setup/src/    ← key_store.rs (credential dual-write)
│   │   ├── httpd/src/server/      ← runtime.rs (tick broadcast, disk usage)
│   │   ├── gateway/src/           ← broadcast.rs (disk fields in tick)
│   │   ├── web/
│   │   │   ├── src/               ← templates.rs (NEBULA_DECK gon data)
│   │   │   └── ui/src/            ← Frontend components (SaaS UI, OpenHands)
│   │   └── providers/src/         ← DO NOT MODIFY (except registration.rs if needed)
│   ├── Dockerfile                 ← Build optimization
│   ├── .github/workflows/         ← CI/CD for image publishing
│   └── Cargo.toml
├── molty-hands/                   ← Go backend (main repo)
```

### Git Remotes (inside `moltis/` repo)

| Remote     | URL                                          | Purpose                    |
|------------|----------------------------------------------|----------------------------|
| `origin`   | `git@github.com:dviecas/moltis.git`          | Your private fork          |
| `upstream` | `https://github.com/moltis-org/moltis.git`   | Original Moltis repository |

### Branch Strategy

| Branch        | Tracks                  | Purpose                                        |
|---------------|-------------------------|-------------------------------------------------|
| `main`        | Upstream release tags   | Pinned to a specific upstream release. Never commit directly. |
| `molty-hands` | Your work               | All Nebula Deck integration changes. Rebased onto release tags. |

**Tag convention:** After rebasing onto upstream `20260517.03`, tag our branch `molty-hands-20260517.03`.

---

## 2. Current State Assessment

```bash
cd ~/playground/moltis

# 1. Show current branch
git branch --show-current

# 2. Show all remotes
git remote -v

# 3. Show which files differ from upstream
git diff --name-only upstream/main 2>/dev/null || echo "upstream remote not configured"

# 4. Verify the build compiles
cargo check 2>&1 | tail -20
```

---

## 3. Allowed Changes (Fork Scope)

### Files we modify

**Build / CI:**

| File | What we change | Why |
|------|---------------|-----|
| `Dockerfile` | BuildKit cache mounts, artifact extraction, mold linker | Reduces rebuild time from 30min to ~3min |
| `.github/workflows/publish-image.yml` | New file | CI/CD for GHCR image publishing |

**Credential dual-write (provider-setup crate):**

| File | What we change | Why |
|------|---------------|-----|
| `crates/provider-setup/Cargo.toml` | Added `reqwest` with `blocking` + `json` features | Needed for HTTP calls to Go backend |
| `crates/provider-setup/src/key_store.rs` | `save_config()` POSTs to Go backend; removed `molty-proxy-managed` early return | Credential dual-write. Moltis always uses real API keys directly. |

**Server-side SaaS behavior:**

| File | What we change | Why |
|------|---------------|-----|
| `crates/gateway/src/node_exec.rs` | SSH key permissions fix | `PermissionsExt`, atomic 0600 file creation |
| `crates/httpd/src/server/runtime.rs` | Disk usage in tick broadcast | Feeds disk data into live resource display |
| `crates/web/src/templates.rs` | NEBULA_DECK gon data, MemSnapshot disk fields | Passes SaaS flag + resource info to frontend |
| `crates/web/src/templates/index.html` | Status bar elements | RAM + disk display spans |

**Frontend SaaS UI:**

| File | What we change | Why |
|------|---------------|-----|
| `crates/web/ui/src/app.tsx` | SaaS conditional rendering, MemInfo interface, applyMemory with disk | Navbar links, resource display, removed broken applyDisk |
| `crates/web/ui/src/onboarding-view.tsx` | Step filtering | Hides Security + Remote Access steps when NEBULA_DECK |
| `crates/web/ui/src/pages/SettingsPage.tsx` | Settings hiding | Hides 4 settings pages when NEBULA_DECK |
| `crates/web/ui/src/pages/ChatPage.tsx` | OpenHands mount point | Agent button in chat input row |
| `crates/web/ui/src/components/OpenHandsAgentButton.tsx` | New file | Button to spawn agents from chat |
| `crates/web/ui/src/components/OpenHandsAgentModal.tsx` | New file | Agent session modal UI |
| `crates/web/ui/src/stores/openhands-store.ts` | New file | Agent session state management |
| `crates/web/ui/src/stores/command-store.ts` | SaaS commands | Command palette adjustments |
| `crates/web/ui/src/types/gon.ts` | Type definition | NEBULA_DECK flag, disk fields in GonData |

### Files we NEVER modify

| Directory / File | Reason |
|-----------------|--------|
| `crates/providers/src/anthropic.rs` | Provider streaming logic — changes here break rebase |
| `crates/providers/src/openai/` | Same as above |
| `crates/providers/src/github_copilot/` | Same as above |
| `crates/providers/src/kimi_code.rs` | Same as above |
| `crates/providers/src/http.rs` | Shared HTTP client — adding headers here leaks to all requests |
| `crates/providers/src/lib.rs` | Never add `#![feature(...)]` — project must stay on stable Rust |
| `crates/providers/src/registry/registration.rs` | Must be identical to upstream |
| `crates/mcp-agent-bridge/` | MCP bridge — no integration needed here |

### Verification

```bash
cd ~/playground/moltis
git diff --name-only upstream/main | sort
```

Expected output (only these files + any new components):
```
.github/workflows/publish-image.yml
Dockerfile
crates/gateway/src/node_exec.rs
crates/httpd/src/server/runtime.rs
crates/provider-setup/Cargo.toml
crates/provider-setup/src/key_store.rs
crates/web/src/templates.rs
crates/web/src/templates/index.html
crates/web/ui/src/app.tsx
crates/web/ui/src/components/OpenHandsAgentButton.tsx
crates/web/ui/src/components/OpenHandsAgentModal.tsx
crates/web/ui/src/onboarding-view.tsx
crates/web/ui/src/pages/ChatPage.tsx
crates/web/ui/src/pages/SettingsPage.tsx
crates/web/ui/src/stores/command-store.ts
crates/web/ui/src/stores/openhands-store.ts
crates/web/ui/src/types/gon.ts
```

If provider files appear (especially in `crates/providers/src/`), revert:
```bash
git checkout upstream/main -- <unexpected-file>
```

---

## 4. Key Design Decisions

1. **All SaaS behavior gated behind `NEBULA_DECK=true` env var.** When unset, fork behaves identically to upstream. This must remain true.

2. **Moltis calls LLMs directly.** The `get_api_key()` function in `key_store.rs` must NEVER return a dummy/proxy key. The old `molty-proxy-managed` early return was removed — don't re-add it.

3. **MOLTY_PROXY_BASE is for credential dual-write URL only.** NOT an HTTP proxy for the reqwest client. The shared provider HTTP client (`init_shared_http_client`) must NEVER receive MOLTY_PROXY_BASE.

4. **Settings hiding, not removal.** Four settings pages hidden via conditional in SettingsPage.tsx (Remote Access, Nodes, Network Audit, Sandboxes config). Don't delete the pages.

5. **Onboarding step filtering.** Security and Remote Access steps hidden when NEBULA_DECK (Caddy handles TLS, no remote access needed in SaaS).

---

## 5. Committing Changes

```bash
cd ~/playground/moltis

# Verify branch
git branch --show-current  # must say: molty-hands

# Review diff
git diff --stat
git diff

# Stage ONLY allowed files
git add \
    Dockerfile \
    .github/workflows/ \
    crates/provider-setup/ \
    crates/gateway/src/node_exec.rs \
    crates/httpd/src/server/runtime.rs \
    crates/web/src/templates.rs \
    crates/web/src/templates/index.html \
    crates/web/ui/src/

# DO NOT use `git add .`

git commit -m "feat(nebula-deck): <description>"
git push -u origin molty-hands
```

---

## 6. Syncing with Upstream

Pin to **release tags** (format: `YYYYMMDD.NN`), not `main`.

```bash
cd ~/playground/moltis

# Fetch upstream
git fetch upstream --tags

# List recent releases
git tag -l '2026*' --sort=-v:refname | head -10

# Rebase onto target (e.g., 20260517.03)
git checkout molty-hands
git rebase 20260517.03

# If successful:
git tag molty-hands-20260517.03
git push --force-with-lease origin molty-hands
git push origin --tags
```

### Conflict resolution rules
- Conflict in our modified files → resolve manually, keep our SaaS logic
- Conflict in files we shouldn't have changed → revert: `git checkout <tag> -- <file>`
- **ChatPage.tsx conflicts are likely** when upstream adds persistent agent sessions (#566)

### When to sync
- After a new Moltis release with features or fixes you want
- Before a production deploy
- NOT on every upstream commit

---

## 7. Building

### Local Docker image (development)

```bash
cd ~/playground/moltis
docker build -t ghcr.io/dviecas/nebula-deck-moltis:local .
```

- First build: ~15-20 minutes
- Subsequent builds: ~2-5 minutes (BuildKit cache)
- No code changes: ~30 seconds

### Cloud build (production)

Push to `molty-hands` branch triggers GitHub Actions → publishes to GHCR.

```bash
# Pull on VPS
docker pull ghcr.io/dviecas/nebula-deck-moltis:latest
```

---

## 8. Environment Variables (Moltis Container)

Set by Go backend provisioner:

| Variable | Value | Purpose |
|----------|-------|---------|
| `NEBULA_DECK` | `true` | SaaS mode flag — gates all fork behavior |
| `TENANT_ID` | `<subdomain>` | Tenant identifier |
| `USER_ID` | `<zitadel-user-id>` | User identifier |
| `BRIDGE_URL` | `http://backend:8080/api/mcp` | MCP bridge endpoint |
| `MOLTIS_NO_TLS` | `true` | TLS handled by Caddy |
| `RUST_LOG` | `info` | Log level |
| `MOLTY_PROXY_BASE` | `http://backend:8080/api/llm-proxy` | Credential dual-write URL |
| `MOLTY_PROXY_TOKEN` | `<64-char hex>` | Per-tenant auth token |
| `DISK_LIMIT_BYTES` | `1073741824` | Disk limit for resource display |

**Both ProvisionMoltis and RecreateMoltis must set identical env vars.** If you add one to ProvisionMoltis, add it to RecreateMoltis too.

---

## 9. Emergency Procedures

### Revert provider files

```bash
cd ~/playground/moltis
git checkout upstream/main -- crates/providers/src/
cargo check
```

### Rebase failed

```bash
git rebase --abort
# Save patches, reset, re-apply manually
git format-patch upstream/main --stdout > /tmp/nebula-deck.patch
git checkout main && git branch -D molty-hands && git checkout -b molty-hands
git apply /tmp/nebula-deck.patch
```

### Docker build cache corrupted

```bash
docker buildx stop && docker builder prune -a -f
# Rebuild from scratch (~15-20 min)
docker build --no-cache -t ghcr.io/dviecas/nebula-deck-moltis:local .
```

---

## 10. Quick Reference

```bash
# Check state
cd ~/playground/moltis && git branch --show-current && git status --short

# Verify diff scope
git diff --name-only upstream/main

# Build check
cargo check

# Commit (specific files only)
git add <files> && git commit -m "feat(nebula-deck): <desc>"

# Push (triggers CI)
git push origin molty-hands

# Sync with upstream tag
git fetch upstream --tags && git rebase <tag> && git push --force-with-lease

# Local Docker build
docker build -t ghcr.io/dviecas/nebula-deck-moltis:local .

# Emergency revert
git checkout upstream/main -- crates/providers/src/
```
