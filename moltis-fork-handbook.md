# Moltis Fork Management Handbook

> **Purpose:** Reference document for maintaining the Nebula Deck fork of Moltis.
> This fork integrates Moltis with the Nebula Deck Go backend for multi-tenant SaaS deployment.

---

### Git Remotes (inside `moltis/` repo)

| Remote     | URL                                          | Purpose                    |
|------------|----------------------------------------------|----------------------------|
| `origin`   | `git@github.com:dviecas/moltis.git`          | Your private fork          |
| `upstream` | `https://github.com/moltis-org/moltis.git`   | Original Moltis repository |

### Branch Strategy

| Branch        | Tracks                  | Purpose                                        |
|---------------|-------------------------|-------------------------------------------------|
| `main`        | Upstream release tags   | Pinned to a specific upstream release (e.g. `v0.42.0`). Never commit directly. |
| `molty-hands` | Your work               | All Nebula Deck integration changes live here. Rebased onto release tags.  |

**Tag convention:** After rebasing onto upstream `v0.42.0`, tag our branch `molty-hands-v0.42.0` for traceability.

---

## 2. Current State Assessment

Before doing anything, run this diagnostic from inside the `moltis/` repo:

```bash
cd ~/playground/moltis

# 1. Show current branch
git branch --show-current

# 2. Show all remotes
git remote -v

# 3. Show uncommitted changes
git status

# 4. Show which files differ from upstream
git diff --name-only upstream/main 2>/dev/null || echo "upstream remote not configured"

# 5. Verify the build compiles
cargo check 2>&1 | tail -20
```

**Expected healthy state:**
- Branch: `molty-hands` (Nebula Deck work branch)
- Remotes: `origin` → `dviecas/moltis.git`, `upstream` → `moltis-org/moltis.git`
- Modified files: only the ones listed in Section 4 below
- `cargo check`: exits 0

---

## 3. Initial Setup (one-time, if not already done)

### 3a. Configure the upstream remote

```bash
cd ~/playground/moltis

# Add upstream if not present
git remote get-url upstream 2>/dev/null || \
    git remote add upstream https://github.com/moltis-org/moltis.git

# Fetch upstream branches and tags
git fetch upstream

# Verify
git remote -v
```

### 3b. Create the `molty-hands` branch

```bash
cd ~/playground/moltis

# If you're on main or a detached HEAD with uncommitted changes:
git checkout -b molty-hands

# If the branch already exists:
git checkout molty-hands
```


---

## 4. Allowed Changes (Fork Scope)

The fork's diff against upstream must stay **minimal**. Only these files should differ:

### Files we modify

| File | What we change | Why |
|------|---------------|-----|
| `crates/provider-setup/src/key_store.rs` | `save_config()` POSTs to Go backend when `MOLTY_PROXY_BASE` is set. `load()` returns dummy key in proxy mode. | Credential storage goes through our encrypted proxy instead of local JSON file. |
| `crates/provider-setup/Cargo.toml` | Added `reqwest` with `blocking` + `json` features. | Needed for HTTP calls to Go backend from `key_store.rs`. |
| `crates/web/src/templates.rs` | Added `collect_container_mem()` function, `collect_disk_usage()`, and modified `collect_mem_snapshot()` to read from cgroup when `NEBULA_DECK=true`. Added `disk` and `nebula_deck` to GonData. | Container-aware memory reading for 256MB containers (reads from `/sys/fs/cgroup/memory.max` and `/sys/fs/cgroup/memory.current`). Disk usage tracking for storage quotas. |
| `Dockerfile` | BuildKit cache mounts (`--mount=type=cache`), artifact extraction step, mold linker. Removed `apps/courier` copy. | Reduces rebuild time from 30min to ~3min. Excludes unused courier app. |
| `crates/web/ui/src/components/OpenHandsAgentButton.tsx` | New file | Button component to spawn OpenHands agents from chat |
| `crates/web/ui/src/components/OpenHandsAgentModal.tsx` | New file | Modal dialog for agent session configuration |
| `crates/web/ui/src/pages/ChatPage.tsx` | Added OpenHands mount point | Integrates agent button into chat input row |
| `crates/web/ui/src/stores/openhands-store.ts` | New file | State management for OpenHands agent sessions |
| `crates/web/src/assets/icons/masks/icon-robot.svg` | New file | Robot icon for agent interface |
| `crates/gateway/src/node_exec.rs` | SSH key permission fix | Added `PermissionsExt` import, fixed file permissions to 0600 |
| `Cargo.toml` | Removed `apps/courier`, `crates/node-host`, `crates/swift-bridge` from workspace members and dependencies. | SaaS deployment doesn't need these components (courier app, multi-node hosting, Swift/macOS bridge). |
| `Cargo.lock` | Auto-generated from Cargo.toml changes. | Dependency tree cleanup. |
| `crates/cli/Cargo.toml` | Removed `moltis-node-host` dependency. | CLI doesn't need node hosting in SaaS mode. |
| `crates/cli/src/main.rs` | Removed `node_commands` module and `Node` command. | CLI doesn't expose node management in SaaS mode. |
| `crates/httpd/src/ssh_routes.rs` | Simplified file writing using `std::fs::write` instead of `OpenOptions`. | Code cleanup, same functionality. |
| `crates/web/src/templates/index.html` | Added disk info span element. Replaced hardcoded header links with conditional script (Nebula Deck: Docs/Support, Moltis: Changelog/Issues/Discussions). | SaaS branding and disk usage display. |
| `crates/web/ui/src/app.tsx` | Added `applyDisk()` function to display disk usage from gon data. | Shows storage quota in header. |
| `crates/web/ui/src/onboarding-view.tsx` | Added `nebula_deck` check to skip Remote Access step in onboarding. | SaaS users don't need SSH/Tailscale setup. |
| `crates/web/ui/src/pages/SettingsPage.tsx` | Added `nebula_deck` check to hide platform-level settings (remote-access, nodes, network-audit, sandboxes). | SaaS users can't access platform-level features. |
| `crates/web/ui/src/stores/command-store.ts` | Added commands for nodes and network audit. Added `nebula_deck` check to hide platform-level commands. | Command palette respects SaaS mode. |
| `crates/web/ui/src/types/gon.ts` | Added `disk?: [number, number]` and `nebula_deck?: boolean` to GonData interface. | Type definitions for SaaS features. |
| `.dockerignore` | New file with `**/node_modules` entry. | Excludes node_modules from Docker build context. |
| `.github/workflows/publish-image.yml` | New file for GitHub Actions to build and publish Docker image to GHCR. | Automated CI/CD for molty-hands branch. |
| `moltis-fork-handbook.md` | This handbook. | Documentation for fork maintenance. |

### Files we NEVER modify

| Directory / File | Reason |
|-----------------|--------|
| `crates/providers/src/anthropic.rs` | Provider streaming logic — changes here break rebase |
| `crates/providers/src/openai/` | Same as above |
| `crates/providers/src/github_copilot/` | Same as above |
| `crates/providers/src/kimi_code.rs` | Same as above |
| `crates/providers/src/http.rs` | Shared HTTP client — adding default headers here leaks tokens to all outbound requests |
| `crates/providers/src/registry/registration.rs` | Provider base_url routing — Moltis calls LLMs directly, proxy is only for OpenHands via Go backend |
| `crates/mcp-agent-bridge/` | MCP bridge — no integration needed here |
| `crates/providers/src/lib.rs` | Never add `#![feature(...)]` — project must stay on stable Rust |

### How to verify your diff is clean

```bash
cd ~/playground/moltis
git diff --name-only upstream/main
```

**Expected output (only these files):**
```
.dockerignore
.github/workflows/publish-image.yml
Cargo.lock
Cargo.toml
Dockerfile
crates/cli/Cargo.toml
crates/cli/src/main.rs
crates/gateway/src/node_exec.rs
crates/httpd/src/ssh_routes.rs
crates/provider-setup/Cargo.toml
crates/provider-setup/src/key_store.rs
crates/web/src/assets/icons/masks/icon-robot.svg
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
moltis-fork-handbook.md
```

If ANY other file appears (especially in `crates/providers/src/`), revert it:
```bash
git checkout upstream/main -- <unexpected-file>
```

---

## 5. Committing Changes

### 5a. Stage and commit inside the submodule

```bash
cd ~/playground/moltis

# Verify you're on the right branch
git branch --show-current
# Must say: molty-hands

# Review what you're about to commit
git diff --stat
git diff  # read the actual diff

# Stage only the files we're allowed to change
git add \
    .dockerignore \
    .github/workflows/publish-image.yml \
    Cargo.lock \
    Cargo.toml \
    Dockerfile \
    crates/cli/Cargo.toml \
    crates/cli/src/main.rs \
    crates/gateway/src/node_exec.rs \
    crates/httpd/src/ssh_routes.rs \
    crates/provider-setup/Cargo.toml \
    crates/provider-setup/src/key_store.rs \
    crates/web/src/assets/icons/masks/icon-robot.svg \
    crates/web/src/templates.rs \
    crates/web/src/templates/index.html \
    crates/web/ui/src/app.tsx \
    crates/web/ui/src/components/OpenHandsAgentButton.tsx \
    crates/web/ui/src/components/OpenHandsAgentModal.tsx \
    crates/web/ui/src/onboarding-view.tsx \
    crates/web/ui/src/pages/ChatPage.tsx \
    crates/web/ui/src/pages/SettingsPage.tsx \
    crates/web/ui/src/stores/command-store.ts \
    crates/web/ui/src/stores/openhands-store.ts \
    crates/web/ui/src/types/gon.ts \
    moltis-fork-handbook.md

# DO NOT use `git add .` — it may pick up unintended changes

# Commit with a descriptive message
git commit -m "feat(molty-hands): add SaaS mode with NEBULA_DECK gating

Adds comprehensive SaaS functionality for Nebula Deck deployment:

Backend changes:
- Container-aware memory reading from cgroup (256MB containers)
- Disk usage tracking with storage quotas
- Removed unused crates: apps/courier, crates/node-host, crates/swift-bridge
- Removed node commands from CLI

Frontend changes:
- NEBULA_DECK flag hides platform-level settings (remote-access, nodes, network-audit, sandboxes)
- Customized header links for SaaS (Docs/Support vs Changelog/Issues/Discussions)
- Disk usage display in header
- Onboarding skips Remote Access step in SaaS mode
- Command palette respects SaaS mode

Infrastructure:
- Added .dockerignore for node_modules
- Added GitHub Actions workflow for automated Docker image publishing
- Updated fork handbook with all allowed changes

When NEBULA_DECK=true, Moltis runs in SaaS mode with restricted platform access.
When unset, behavior is identical to upstream Moltis."
```

### 5b. Push to your private fork

```bash
cd ~/playground/moltis
git push -u origin molty-hands
```

### 5c. Trigger GitHub Actions build

After pushing to the `molty-hands` branch, GitHub Actions will automatically build and publish the Docker image to GHCR. Monitor the build in the "Actions" tab of the moltis repository.

The image will be available at: `ghcr.io/dviecas/moltis:molty-hands`

---

## 6. Syncing with Upstream

We pin to **release tags** rather than tracking `main`. This avoids pulling in
half-finished upstream work, gives us tested code, and makes our submodule
pointer meaningful (e.g. "we are based on Moltis v0.42.0").

### 6a. Check available upstream releases

```bash
cd ~/playground/moltis

# Fetch all upstream refs including tags
git fetch upstream --tags

# List recent release tags (sorted newest first)
git tag -l 'v*' --sort=-v:refname | head -20

# See what we're currently based on
git log --oneline -1 molty-hands
git describe --tags --abbrev=0 upstream/main
```

Choose the target tag. Example: `v0.42.0`.

### 6b. Update your `main` branch to the chosen tag

```bash
cd ~/playground/moltis

# Point main at the exact release tag (not the moving main branch)
git checkout main
git reset --hard v0.42.0    # ← replace with your target tag
git push origin main --force-with-lease
```

### 6c. Rebase your changes onto the new tag

```bash
cd ~/playground/moltis
git checkout molty-hands

# Rebase onto the tagged release
git rebase v0.42.0          # ← replace with your target tag
```

**If the rebase succeeds (no conflicts):**

```bash
# Tag our own release for traceability
git tag molty-hands-v0.42.0   # matches upstream tag we rebased onto

git push --force-with-lease origin molty-hands
git push origin --tags
```

**If conflicts occur:**

```bash
# Git will tell you which files conflict. For each file:
# 1. Open the file and resolve the conflict markers (<<<<<<< / >>>>>>> )
# 2. Stage the resolved file
git add <resolved-file>

# 3. Continue the rebase
git rebase --continue

# If the conflict is in a file we shouldn't have changed, abort and investigate:
git rebase --abort
git diff v0.42.0 -- <conflicting-file>  # see what upstream changed
```

**Conflict resolution rules:**
- If the conflict is in `key_store.rs`: resolve manually — keep our proxy logic while adopting upstream's structural changes.
- If the conflict is in ANY other file: we shouldn't have changes there. Revert to the tag's version: `git checkout v0.42.0 -- <file>`.
- If upstream renamed or moved `KeyStore`: adapt our changes to the new location.

### 6d. Trigger GitHub Actions build

After pushing the updated `molty-hands` branch and tags, GitHub Actions will automatically build and publish the Docker image to GHCR. Monitor the build in the "Actions" tab of the moltis repository.

The image will be available at: `ghcr.io/dviecas/moltis:molty-hands` and `ghcr.io/dviecas/moltis:molty-hands-v0.42.0`

### 6e. When to sync

- **After a new Moltis release** that has features or fixes you want.
- **Before a Nebula Deck production deploy** — ensure you're on a stable upstream base.
- **NOT** on every upstream commit. Tags are milestones; `main` is a moving target.

---

## 7. Building the Fork

### 7a. Local development (fast iteration)

```bash
cd ~/playground/moltis

# Install dependencies (one-time)
# Requires: Rust toolchain, just (task runner)
cargo install just

# Build Tailwind CSS (one-time, or after UI changes)
just build-css

# Debug build — serves assets from disk, hot-reload on page refresh
just build
./target/debug/moltis
```

### 7b. Cloud Build (Automated)

Every push to the `molty-hands` branch or a `molty-hands-v*` tag triggers a GitHub Action that builds and publishes the Docker image to GHCR.

**Registry:** `ghcr.io/dviecas/moltis:molty-hands`

**Monitoring:** Check the "Actions" tab in the GitHub repo to ensure the build succeeds.

**Usage:** The VPS no longer builds this image. Ensure the VPS is logged into GHCR:

```bash
echo $GITHUB_TOKEN | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

### 7c. Local Docker image (for development testing)

For local testing, you can build the image manually:

```bash
cd ~/playground/moltis

# Build the image for local development
docker compose -f docker-compose.local.yml --profile build-only build moltis-base

# Verify the image exists
docker images | grep moltis/moltis

# The Go provisioner references this image name: moltis/moltis:local
```

**Build time expectations:**
- First build: ~15-20 minutes (compiling all 500+ Rust crates)
- Subsequent builds (code changes only): ~2-5 minutes (BuildKit cache mounts preserve compiled dependencies)
- No code changes (Dockerfile-only): ~30 seconds

**If the build is slow after a code change,** verify the cache mounts are working:
```bash
# Look for "CACHED" on steps 2-11 in the build output.
# Step 12 (cargo build) should show "Compiling" only for changed crates.
# If you see ALL crates recompiling, the cache was invalidated.
```

### 7d. Troubleshooting Docker builds

**Problem: `COPY --from=final-builder /build/target/release/moltis ... not found`**
This happens because `--mount=type=cache,target=/build/target` hides the target directory after the RUN step completes. The Dockerfile must copy artifacts OUT of the cache mount during the same RUN command. Verify the Dockerfile has:

```dockerfile
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/build/target \
    cargo build --release -p moltis --features wasm && \
    mkdir -p /build/artifacts && \
    cp /build/target/release/moltis /build/artifacts/moltis
```

And the COPY step references `/build/artifacts/`, not `/build/target/`.

**Problem: WASM files not found during artifact copy**
WASM targets are built in a separate step (before the cache-mounted step). The cache mount shadows them. Extract WASM artifacts in their own step, before the main cargo build:

```dockerfile
# Step N: Build WASM (no cache mount here)
RUN rustup target add wasm32-wasip2 && \
    cargo build --target wasm32-wasip2 ...

# Step N+1: Extract WASM before cache mount hides them
RUN mkdir -p /build/artifacts && \
    cp /build/target/wasm32-wasip2/release/*.wasm /build/artifacts/ 2>/dev/null || \
    cp /build/target/wasm32-wasip2/debug/*.wasm /build/artifacts/

# Step N+2: Main build WITH cache mount
RUN --mount=type=cache,target=/build/target \
    cargo build --release ... && \
    cp /build/target/release/moltis /build/artifacts/moltis
```

**Problem: Build keeps restarting from scratch**
If using an AI agent that triggers `docker compose build`, each invocation may invalidate the build context if any file changed. Solutions:
1. Run builds manually in a separate terminal, not through the agent.
2. Do not edit files while a build is in progress.
3. Kill orphaned BuildKit sessions: `docker buildx stop && docker builder prune -f`

---

## 8. Environment Variables (Moltis Container)

These env vars are set by the Go backend provisioner when spawning a Moltis container:

| Variable | Value | Purpose |
|----------|-------|---------|
| `TENANT_ID` | `t-<id>` | Tenant identifier |
| `USER_ID` | `u-<id>` | User identifier |
| `MOLTY_PROXY_BASE` | `http://backend:8080/api/llm-proxy` | Base URL for credential proxy |
| `MOLTY_BACKEND_TOKEN` | `<64-char hex>` | Per-tenant auth token for proxy |
| `MOLTIS_BIND` | `0.0.0.0` | Accept connections from outside container |
| `MOLTIS_PORT` | `13131` | Standard Moltis port |
| `MOLTIS_NO_TLS` | `true` | Disable TLS (Caddy handles it) |
| `MOLTIS_PASSWORD` | `<BackendToken>` | Pre-set password, skips setup code prompt |
| `RUST_LOG` | `info` | Log level |
| `NEBULA_DECK` | `true` | Enable container-aware memory and disk reading |
| `NEBULA_STORAGE_LIMIT` | `1073741824` (1GB) | Storage limit in bytes for data directory (default: 1GB) |

**Backwards compatibility:** When `MOLTY_PROXY_BASE` is unset, the fork behaves identically to upstream Moltis (local file storage, direct provider connections).

**Container-aware memory reading:** When `NEBULA_DECK=true`, the web UI reads memory limits and usage from cgroup files (`/sys/fs/cgroup/memory.max` and `/sys/fs/cgroup/memory.current`) instead of using `sysinfo::System` which reports host RAM. This is essential for containers with 256MB memory limits where the host may have 64GB+ RAM. The navbar displays "X MB / 256 MB" format in containers instead of host RAM. Falls back to `sysinfo::System` if cgroup files don't exist or contain "max".

**Container-aware disk usage:** When `NEBULA_DECK=true`, the web UI calculates the total size of the Moltis data directory (`~/.moltis/`) recursively and compares it against the `NEBULA_STORAGE_LIMIT` environment variable (default: 1GB). This is essential for containers with limited storage where `statvfs` would return the host's full disk size. The disk usage is available in the frontend via `gon.get("disk")` which returns `[used_bytes, limit_bytes]` or `None` when `NEBULA_DECK` is not set.

---

## 9. Integration Architecture

```
User Browser
    │
    ▼
Caddy (TLS termination)
    │
    ├── app.nebuladeck.dev → Go Backend (:8080)
    │       │
    │       ├── POST /api/credentials/:alias     ← user stores API key
    │       ├── ALL  /api/llm-proxy/:alias/*     ← Moltis/agents call this
    │       │       (decrypts key, forwards to real provider)
    │       └── POST /tenants/create             ← spawns Moltis container
    │
    └── t-<id>.nebuladeck.dev → Moltis Container (:13131)
            │
            ├── Settings → Providers → Save Key
            │       └── key_store.rs → POST {MOLTY_PROXY_BASE}/../api/credentials/{provider}
            │                          with X-Molty-Token header
            │
            └── Chat → LLM Request
                    └── Uses base_url = {MOLTY_PROXY_BASE}/{provider_name}
                        Go backend decrypts real key, injects it, forwards upstream
```

---

## 10. Verification Checklist

Run after any fork change or upstream sync:

```bash
cd ~/playground/moltis

# 1. Build check
cargo check
# Must exit 0

# 2. Diff scope check
git diff --name-only upstream/main | sort
# Must only show:
#   Dockerfile
#   crates/gateway/src/node_exec.rs
#   crates/provider-setup/Cargo.toml
#   crates/provider-setup/src/key_store.rs
#   crates/web/src/assets/icons/masks/icon-robot.svg
#   crates/web/src/templates.rs
#   crates/web/ui/src/components/OpenHandsAgentButton.tsx
#   crates/web/ui/src/components/OpenHandsAgentModal.tsx
#   crates/web/ui/src/pages/ChatPage.tsx
#   crates/web/ui/src/stores/openhands-store.ts

# 3. No unstable features
grep -r "feature(yield" crates/ || echo "OK: no unstable features"
# Must print "OK"

# 4. No provider file changes
git diff upstream/main -- crates/providers/src/anthropic.rs \
    crates/providers/src/openai/ \
    crates/providers/src/github_copilot/ \
    crates/providers/src/kimi_code.rs \
    crates/providers/src/http.rs \
    crates/providers/src/lib.rs \
    crates/providers/src/registry/registration.rs
# Must produce empty output

# 5. Proxy logic is actually wired (not just _underscored away)
grep -n "MOLTY_PROXY_BASE" crates/provider-setup/src/key_store.rs
# Must return at least one match

# 6. Verify GitHub Actions build completed successfully
# Check the "Actions" tab in the moltis GitHub repository
```

---

## 11. Emergency Procedures

### "I accidentally modified provider files and the build is broken"

```bash
cd ~/playground/moltis

# Revert ALL provider files to upstream
git checkout upstream/main -- \
    crates/providers/src/anthropic.rs \
    crates/providers/src/openai/ \
    crates/providers/src/github_copilot/ \
    crates/providers/src/kimi_code.rs \
    crates/providers/src/http.rs \
    crates/providers/src/lib.rs \
    crates/providers/Cargo.toml

# Also revert MCP bridge if touched
git checkout upstream/main -- crates/mcp-agent-bridge/

# Verify clean compile
cargo check
```

### "Rebase failed catastrophically"

```bash
cd ~/playground/moltis

# Abort the rebase
git rebase --abort

# You're back on the pre-rebase molty-hands branch (Nebula Deck work branch).
# Try a merge instead of rebase (creates a merge commit but avoids conflict resolution):
git merge main --no-edit

# If merge also fails, do a manual re-apply:
# 1. Save your changes as patches
git format-patch upstream/main --stdout > /tmp/molty-hands-changes.patch

# 2. Reset to upstream
git checkout main
git branch -D molty-hands
git checkout -b molty-hands

# 3. Re-apply manually
git apply /tmp/molty-hands-changes.patch
# Fix any failures, commit
```

### "The Docker build cache is corrupted"

```bash
# Stop all BuildKit builders
docker buildx stop

# Prune everything
docker builder prune -a -f

# Rebuild from scratch (will take 15-20 min)
cd ~/playground/moltis
docker compose -f docker-compose.local.yml --profile build-only build moltis-base --no-cache
```

### "I need to completely start over with the fork"

```bash
cd ~/playground/moltis

# Reset to the last known good state
git fetch origin
git reset --hard origin/molty-hands

# If you need to re-clone entirely:
cd ~/playground
rm -rf moltis
git clone -b molty-hands git@github.com:dviecas/moltis.git moltis
cd moltis
git remote add upstream https://github.com/moltis-org/moltis.git
git fetch upstream
```

---

## 12. Quick Reference Commands

```bash
# Check current state
cd ~/playground/moltis && git branch --show-current && git status --short

# Commit fork changes (from inside moltis/)
git add <specific-files-only> && git commit -m "feat(molty-hands): <description>"

# Push fork (triggers GitHub Actions build)
git push origin molty-hands

# Sync with upstream release tag (replace v0.42.0 with target tag)
cd ~/playground/moltis && git fetch upstream --tags && git checkout molty-hands && git rebase v0.42.0 && git push --force-with-lease origin molty-hands

# Pull latest pre-built image on VPS
docker pull ghcr.io/dviecas/moltis:molty-hands

# Verify diff is clean
cd ~/playground/moltis && git diff --name-only upstream/main

# Emergency revert of provider files
cd ~/playground/moltis && git checkout upstream/main -- crates/providers/src/
```