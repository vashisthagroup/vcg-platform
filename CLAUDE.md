@AGENTS.md

## Commit author (required for deploys)

This repo is private, and Vercel only auto-deploys a private repo's commits
when their author is the account owner. Commits authored as
"Claude <noreply@anthropic.com>" are blocked and never go live.

Before committing in a fresh clone, set the author to the owner's GitHub
account (its GitHub noreply address, which GitHub always links to it):

```bash
git config user.name "vashisthagroup"
git config user.email "281251717+vashisthagroup@users.noreply.github.com"
```

Keep the usual Co-Authored-By line in commit messages. After pushing to
`main`, check the commit's Vercel status
(`gh api repos/vashisthagroup/vcg-platform/commits/<sha>/status`) shows the
deployment completed, not blocked.
