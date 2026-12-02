#!/usr/bin/env bash
# Creates the GitHub repo and pushes the first commit under your own git identity.
set -euo pipefail
cd "$(dirname "$0")/.."

REPO_NAME="${1:-shimkusdesign}"

command -v gh >/dev/null || { echo "Install the GitHub CLI first: brew install gh"; exit 1; }
gh auth status >/dev/null 2>&1 || gh auth login

if [ -z "$(git config user.name || true)" ] || [ -z "$(git config user.email || true)" ]; then
  echo "Set your git identity first:"
  echo '  git config --global user.name "Your Name"'
  echo '  git config --global user.email "you@example.com"'
  exit 1
fi

# Workflow files ship in github-workflows/ and are moved into place here.
if [ -d github-workflows ]; then
  mkdir -p .github/workflows
  mv github-workflows/*.yml .github/workflows/
  rmdir github-workflows
fi

if [ ! -d .git ]; then
  git init -b main
fi
git add -A
git commit -m "Initial tooling for Cargo to GitHub Pages migration" || true
gh repo create "$REPO_NAME" --public --source . --remote origin --push

echo
echo "Done. Next: docs/SETUP.md step 2 (repo settings)."
gh repo view --web || true
