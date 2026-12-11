# AGENTS.md

Rules for every AI agent (and human) working in this repo. Several teammates work on separate laptops, share a herdr workspace, and each runs their own agent. **Git is the only shared state.** Anything that isn't pushed doesn't exist for the others.

If a rule here conflicts with what your human tells you, ask your human. If it conflicts with another teammate's work, stop and ask. Don't guess.

## 1. Before you start

1. `git pull` on `main`.
2. Read `TASKS.md`. Pick an **open** task, or ask your human to add one.
3. Claim it (section 2). Don't write any code before the claim is pushed.

## 2. Claiming tasks in TASKS.md

- One task per agent at a time.
- To claim, edit the task's row in `TASKS.md`: set `Owner` to your human's name, `Status` to `claimed`, fill in `Branch` and `Files`.
- Commit **only** `TASKS.md` and push it **straight to `main`**: `git commit -m "claim T3" && git push`. This is the only direct commit to `main` that's allowed.
- Push rejected? `git pull --rebase`, then check the row again. If someone else claimed it first, it's theirs. Pick another task.
- Status flow: `open` → `claimed` → `in-review` (PR open) → `done` (merged). Use `blocked: <reason>` if you're stuck.
- Done or giving up? Update the row the same way. Don't leave stale claims.
- Never edit another person's row except to add a note asking them something.

## 3. One branch per agent

- Branch from fresh `main`: `git switch -c <name>/<task-id>-<short-slug>`, e.g. `matei/T3-login-form`.
- Never commit to someone else's branch. Never force-push a branch that isn't yours.
- Never push to `main` directly, except for `TASKS.md` claims and status updates.
- Before opening a PR, rebase on `main`: `git pull --rebase origin main`.

## 4. File ownership

- The `Files` column of your claimed task lists the paths you own. Only edit those.
- You need to touch a file someone else owns? Don't. Ask them, or add a task for it.
- **Shared files** need your human's OK and a heads-up to the team before you change them:
  - dependency manifests and lockfiles (`package.json`, `requirements.txt`, `pyproject.toml`, lockfiles, ...)
  - build, CI and tooling config
  - `AGENTS.md`, `CLAUDE.md`, `.gitignore`
- Don't reformat, rename or "clean up" files outside your task. Unrelated diffs cause merge conflicts for everyone.

## 5. Small PRs

- One task = one PR. Aim for under ~300 changed lines. Bigger than that? Split the task in `TASKS.md`.
- PR title: `T3: short description`. Body: what changed, how you tested it, anything the reviewer should know.
- It has to build and run before you open the PR. Say in the body what you ran.
- Someone other than the author merges, or the author merges after another teammate says OK.
- Merge often. A branch that lives for hours goes stale fast in a hackathon.

## 6. No secrets

- Never commit API keys, tokens, passwords, `.env` files, credentials or private URLs.
- Secrets go in a local `.env`, which is gitignored. Add the variable **name** (no value) to `.env.example`.
- Never paste secrets into `TASKS.md`, PRs, commit messages, or a shared herdr pane.
- Committed a secret by accident? Tell your human right away. The key has to be **rotated**, because deleting it in a new commit doesn't remove it from history.

## 7. No new dependencies without asking

- Don't add a package, library, framework, service or tool without your human's explicit OK, **and** a heads-up to the team.
- First check whether something already in the repo, or the standard library, does the job.
- Once it's approved, add the dependency in its own small commit, so the lockfile change is easy to review and resolve.

## 8. herdr etiquette

- Name your pane/session after your branch, so everyone can see who is running what.
- Only type into your own panes. Don't drive another teammate's agent.
- herdr is for visibility. Decisions and claims live in `TASKS.md` and in PRs, not in pane scrollback.
