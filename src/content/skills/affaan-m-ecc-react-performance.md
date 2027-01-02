---
name: "React Performance"
tagline: "React and Next.js performance optimization patterns adapted from Vercel Engineering's React Best Practices (https://github.com/vercel-labs/agent-skills)."
url: "https://github.com/affaan-m/ecc/tree/HEAD/skills/react-performance"
github: "affaan-m/ecc"
author: "affaan-m"
tags: ["claude-code","ai-agents","anthropic","claude","developer-tools"]
kind: "claude-code-skill"
install: "npx skills add affaan-m/ecc --skill react-performance"
addedAt: "2026-12-31"
---

React Performance is a reference your agent uses when writing or reviewing React and Next.js code for speed. It ranks its advice into eight groups. Requests that wait on each other for no reason and oversized JavaScript bundles come first, followed by server work, data fetching, re-renders, rendering and smaller JavaScript fixes. It is adapted from Vercel's React best practices.

It helps when a page loads slowly, typing or clicking feels laggy, or you want a performance pass on a pull request.

For example: "Use react-performance to review the dashboard page. Find awaits that could run in parallel and imports that bloat the first load, and list them in order of impact."

What to watch for: ask for measurements before and after, because not every rule pays off in every app. Some tooling notes may be dated, for instance it still describes React Compiler as being in canary. It refers to related skills, agents and commands from the same collection that a single-skill install does not add. There are no scripts or accounts; it ships as instructions plus one reference file about re-renders.
