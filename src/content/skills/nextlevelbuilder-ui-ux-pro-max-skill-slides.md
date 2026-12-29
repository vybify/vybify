---
name: "Slides"
tagline: "Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies."
url: "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/HEAD/.claude/skills/slides"
github: "nextlevelbuilder/ui-ux-pro-max-skill"
author: "nextlevelbuilder"
tags: ["claude-code","ai-skills","antigravity","claude","command-line"]
kind: "claude-code-skill"
install: "npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill slides"
addedAt: "2026-12-26"
---

Slides has an agent build a presentation as an HTML page instead of a PowerPoint file, with charts drawn by the Chart.js library. It brings reference notes on how to order a pitch, sales or update deck, how to lay out each slide and how to word headlines.

It helps when you have the content for a talk or investor pitch but no structure, or you want a deck you can keep in your code repository and open in a browser.

For example: "Use slides to create a 10 slide seed pitch for our booking app, with a chart of monthly sign-ups from data.csv."

What to watch for: the output is HTML, so it will not suit anyone who needs an editable PowerPoint. The template loads Chart.js from the web. Some reference notes run Python search scripts that live in a separate design-system skill from the same repository, and the template expects design tokens from it too. Installing slides alone may leave those steps failing. Check every number and claim on the slides yourself, especially market figures. No account is needed.
