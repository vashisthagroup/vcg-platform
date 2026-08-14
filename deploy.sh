#!/usr/bin/env bash
# ============================================================================
# VCG Platform — one-shot deploy script
# Run this on YOUR machine (with GitHub + Vercel access). It does everything:
#   ./deploy.sh YOUR_GITHUB_USERNAME
#
# Prerequisites (one-time):
#   - `gh` CLI installed and logged in:   gh auth login
#   - Vercel CLI installed and logged in: npm i -g vercel && vercel login
# ============================================================================
set -euo pipefail

GH_USER="${1:?Usage: ./deploy.sh <github-username>}"
REPO="vcg-platform"

echo "▶ 1/4  Installing dependencies…"
npm install

echo "▶ 2/4  Creating GitHub repo '$REPO'…"
gh repo create "$REPO" --public --source=. --remote=origin --push || \
  echo "  (repo may already exist — continuing)"

echo "▶ 3/4  Pushing code to GitHub…"
git push -u origin main 2>/dev/null || git push -u origin master

echo "▶ 4/4  Deploying to Vercel…"
echo "  → Add this env var when prompted (or in Vercel dashboard):"
echo "       GROQ_API_KEY = <your groq key>"
vercel --prod

echo ""
echo "✅ Done. Your app is live. Check the URL Vercel printed above."
echo "   (Optional) set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in Vercel"
echo "   env vars for a persistent Postgres database."
