---
name: Setup Matt Pocock Skills
tagline: "One-time setup that tells Matt Pocock's engineering skills where your issues, labels and project docs live."
url: "https://skills.sh/mattpocock/skills/setup-matt-pocock-skills"
github: mattpocock/skills
author: mattpocock
tags:
  - "claude-code"
  - mattpocock
kind: "claude-code-skill"
install: "npx skills add mattpocock/skills --skill setup-matt-pocock-skills"
addedAt: "2026-05-05"
---

This is the one-time setup step for Matt Pocock's engineering skills. It looks at your repository, then asks where you track issues (GitHub, GitLab, local Markdown files or something else), which labels to use when sorting them, and where your project's glossary and decision records should live. The answers go into a short section of CLAUDE.md or AGENTS.md and a few files under docs/agents.

It helps when you are about to use skills from that collection, such as triage, and want them to read and write the right places instead of guessing.

For example, type: "/setup-matt-pocock-skills" in the root of your project, then answer each question as it comes.

What to watch for: you call it by name. It shows you a draft before writing the files. A GitHub or GitLab tracker needs a repository and the gh or glab command line tool signed in to your account. It can add a git remote, rename an old CONTEXT.md glossary to GLOSSARY.md if you agree, and create missing labels on your tracker. On its own it does little: its value depends on using the other skills.
