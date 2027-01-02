---
name: "Safe Refactor"
tagline: "Restructure code while preserving behavior."
url: "https://github.com/juliusbrussee/caveman/tree/HEAD/skills/safe-refactor"
github: "juliusbrussee/caveman"
author: "juliusbrussee"
tags: ["claude-code","ai","anthropic","caveman","claude"]
kind: "claude-code-skill"
install: "npx skills add juliusbrussee/caveman --skill safe-refactor"
addedAt: "2026-12-26"
---

Safe Refactor is a short set of rules for reorganising code without changing what it does. The agent first decides what behaviour must stay the same and how to prove it, then moves one piece of responsibility at a time. New features stay out, the code should build and test between steps, and the same proof is run again at the end.

It helps when you want a large function split up or repeated code merged, and you are worried the agent will quietly change behaviour or add things you did not ask for.

For example: "Use safe-refactor to move the payment logic out of the checkout page into its own module. The public interface and error handling must stay the same."

What to watch for: it is only a few lines long, so it sets discipline but does not teach refactoring techniques or know your framework. The proof is only as good as your tests. If the code has none, ask the agent to write some that capture current behaviour first. It includes a small display file for OpenAI agents, and no scripts or accounts.
