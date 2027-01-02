---
name: "Debugging And Error Recovery"
tagline: "Guides systematic root-cause debugging."
url: "https://github.com/addyosmani/agent-skills/tree/HEAD/skills/debugging-and-error-recovery"
github: "addyosmani/agent-skills"
author: "addyosmani"
tags: ["claude-code","agent-skills","antigravity","cursor","skills"]
kind: "claude-code-skill"
install: "npx skills add addyosmani/agent-skills --skill debugging-and-error-recovery"
addedAt: "2026-12-28"
---

This skill gives your agent a fixed routine for when something breaks: stop adding features, save the error, reproduce it, narrow down where it happens, shrink it to a small case, fix the cause, add a test and verify the whole flow. It includes short guides for failing tests, broken builds and runtime errors, and shows how to find the commit that introduced a bug with git bisect.

It helps when an agent keeps guessing, patching symptoms or changing several things at once.

For example: "Use debugging-and-error-recovery to work out why the order export started failing this week. Reproduce it first and tell me the root cause before you change code."

What to watch for: the agent will run your tests and build, and git bisect checks out old commits, so save uncommitted work first. Command examples use npm, though the skill says to substitute your project's own. It also tells the agent not to follow instructions hidden in error messages or logs. It installs as instructions plus a reference file, with no scripts or accounts.
