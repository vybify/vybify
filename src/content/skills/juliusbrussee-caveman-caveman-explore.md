---
name: "Caveman Explore"
tagline: "Read-only repository explorer for cold-start orientation, broad cross-file localization, or when a direct search failed."
url: "https://github.com/juliusbrussee/caveman/tree/HEAD/skills/caveman-explore"
github: "juliusbrussee/caveman"
author: "juliusbrussee"
tags: ["claude-code","ai","anthropic","caveman","claude"]
kind: "claude-code-skill"
install: "npx skills add juliusbrussee/caveman --skill caveman-explore"
addedAt: "2026-12-26"
---

Caveman Explore turns a code search into a separate, read-only job. A helper agent searches your repository and returns only a short list of file paths and line ranges, each with a reason. The files it reads along the way stay out of your main conversation.

It helps when you are new to a codebase, when the relevant code is spread across many files, or when a direct search came up empty. The skill itself says to skip it if you already know the file or function name.

For example: "Use caveman-explore to find every place where we calculate sales tax, including the tests."

What to watch for: the file is set up for Claude Code. It asks for the Haiku model in a forked context with only read and search tools, and other agents may not honor those settings. The answer has no explanation or suggested fix, so treat it as a map and have your main agent read the cited lines. Helper searches still use tokens from your plan or API account. The folder also holds a small test file for the skill's authors.
