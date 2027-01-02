---
name: "Browser Testing With Devtools"
tagline: "Tests in real browsers via Chrome DevTools MCP."
url: "https://github.com/addyosmani/agent-skills/tree/HEAD/skills/browser-testing-with-devtools"
github: "addyosmani/agent-skills"
author: "addyosmani"
tags: ["claude-code","agent-skills","antigravity","cursor","skills"]
kind: "claude-code-skill"
install: "npx skills add addyosmani/agent-skills --skill browser-testing-with-devtools"
addedAt: "2026-12-30"
---

This skill teaches your agent to check web work in a real browser through the Chrome DevTools MCP server. With it connected, the agent can take screenshots, read the page structure and console, watch network requests and record performance traces. The skill gives step-by-step routines for visual, network and speed bugs, plus security rules such as treating everything on a page as data, not instructions.

It helps when a change looks right in the code but wrong on screen.

For example: "Use browser-testing-with-devtools to open my local checkout page, reproduce the broken button on a narrow screen, fix it and show before and after screenshots."

What to watch for: it does nothing by itself until you add the chrome-devtools MCP server, which needs Node and Chrome. The suggested setup runs the latest server package through npx, so its version can change between runs. Keep the agent on a separate or temporary browser profile. Connecting it to your everyday Chrome can expose your signed-in accounts and open tabs, which the skill warns about at length.
