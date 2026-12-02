# First-time setup

## 1. Create the GitHub repo and push

Needs: a GitHub account, `git`, and the GitHub CLI (`brew install gh`, then `gh auth login`).

```bash
cd ~/Documents/shimkusdesign
bash scripts/first-push.sh
```

This makes the first commit under your own git name and email, creates a public repo `shimkusdesign` on your account, and pushes. To do it by hand instead: create an empty repo on github.com, then `git init -b main && git add -A && git commit -m "Initial tooling" && git remote add origin <url> && git push -u origin main`.

## 2. Repo settings (one time)

- **Settings > Pages > Build and deployment > Source:** GitHub Actions
- **Settings > Actions > General > Workflow permissions:** tick "Allow GitHub Actions to create and approve pull requests"

## 3. First mirror

- **Actions > Mirror from Cargo > Run workflow**
- When it finishes it opens a pull request. Download the `mirror-reports` artifact from the run and open `reports/compare/index.html` to see Cargo and the copy side by side.
- Merge the PR when the report looks right. Merging deploys the site.

## 4. Domain

Follow `docs/DNS.md`.

## Working locally (optional)

```bash
npm install
npx playwright install chromium
npm run mirror        # probe + capture + localize (needs internet access to cargo.site)
npm run check         # offline audit
npm run serve         # preview at http://localhost:4173
npm run compare       # Cargo vs local copy, report in reports/compare/index.html
```
