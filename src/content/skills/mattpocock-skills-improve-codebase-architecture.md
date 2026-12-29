---
name: Improve Codebase Architecture
tagline: "Find parts of a codebase that are hard to change and get a visual report of suggested refactors."
url: "https://skills.sh/mattpocock/skills/improve-codebase-architecture"
github: mattpocock/skills
author: mattpocock
tags:
  - "claude-code"
  - mattpocock
kind: "claude-code-skill"
install: "npx skills add mattpocock/skills --skill improve-codebase-architecture"
addedAt: "2026-05-05"
---

Improve Codebase Architecture looks through a project for places where the structure makes changes harder than they should be, such as many tiny modules you have to jump between to follow one idea. It writes an HTML report with a before and after diagram for each suggestion, rates how strongly it recommends each one, then questions you about whichever you pick.

It helps when a codebase has grown quickly, perhaps mostly written by an agent, and you want to know what to tidy first. Unless you name an area, it looks first at files that changed often in recent commits.

For example, type: "/improve-codebase-architecture Look at the checkout code, which breaks every time we touch it."

What to watch for: you call it by name. It relies on three other skills from the same repository, codebase-design, grilling and domain-modeling, so install them too. The report is saved in your computer's temporary folder and opened for you, and it loads Tailwind and Mermaid from the web. During the follow-up questions the agent can update your GLOSSARY.md and offer to record decisions. It asks for no account.
