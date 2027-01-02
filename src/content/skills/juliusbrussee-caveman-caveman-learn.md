---
name: "Caveman Learn"
tagline: "Act on a Caveman learn report - review the ranked token sinks, apply cost-lowering fixes with per-edit consent, and report what those fixes returned."
url: "https://github.com/juliusbrussee/caveman/tree/HEAD/skills/caveman-learn"
github: "juliusbrussee/caveman"
author: "juliusbrussee"
tags: ["claude-code","ai","anthropic","caveman","claude"]
kind: "claude-code-skill"
install: "npx skills add juliusbrussee/caveman --skill caveman-learn"
addedAt: "2026-12-26"
---

Caveman Learn is for cutting what your coding agent spends on tokens. It reads a report from the "caveman learn" command, walks you through the biggest sources of use, and proposes fixes such as trimming a long CLAUDE.md, moving text you keep pasting into Caveman's memory tool, or cleaning up duplicate and broken memory files. Each edit waits for your yes, and trims are re-measured.

It helps when your sessions feel expensive and you do not know why.

For example: "Use caveman-learn to show my biggest token sinks, then propose a trim for my CLAUDE.md. Do not change anything until I approve the diff."

What to watch for: you need the Caveman command line tool installed, since the skill runs its commands. It edits your agent's instruction and memory files, so commit or back them up first. The report draws on your past sessions, and some of its findings are correlations rather than proven causes. The skill tells the agent to present savings as local estimates, not verified ones. The folder includes test files.
