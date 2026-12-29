---
name: Tdd
tagline: "A test-driven development guide that helps your agent write tests worth keeping."
url: "https://skills.sh/mattpocock/skills/tdd"
github: mattpocock/skills
author: mattpocock
tags:
  - "claude-code"
  - mattpocock
kind: "claude-code-skill"
install: "npx skills add mattpocock/skills --skill tdd"
addedAt: "2026-05-05"
---

TDD is a reference for test-driven development: write a test that fails, write just enough code to pass it, then move to the next small piece. Most of it is about which tests are worth keeping. They should check behaviour through the public parts of your code, take expected values from somewhere independent, and avoid stand-ins that behave unlike the real service.

It helps when your agent writes tests that pass no matter what, or that break every time you reorganise code. The agent is told to agree with you on where to test before writing anything.

For example: "Use tdd to fix the bug where a discount code can be applied twice. Show me where you plan to test first."

What to watch for: tidying the code is deliberately left out of the loop and treated as part of review. The skill mentions two companion skills, codebase-design and code-review, which you would install separately. It reads your GLOSSARY.md if you have one. It ships no scripts and asks for no account, though the agent will run your test suite as it works.
