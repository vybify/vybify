---
name: "Caveman Optimize"
tagline: "Turn a Caveman optimization observation into an operator-chosen candidate with a paired baseline evaluation."
url: "https://github.com/juliusbrussee/caveman/tree/HEAD/skills/caveman-optimize"
github: "juliusbrussee/caveman"
author: "juliusbrussee"
tags: ["claude-code","ai","anthropic","caveman","claude"]
kind: "claude-code-skill"
install: "npx skills add juliusbrussee/caveman --skill caveman-optimize"
addedAt: "2026-12-26"
---

Caveman Optimize takes an observation from Caveman's reports, for example about context size or large tool outputs, and tests a fix for it properly. Your agent shows the observations, waits for you to pick one, finds the code that could be causing it, proposes one small change, and compares the old and new versions on identical inputs. If quality drops or the result is unclear, it undoes the change.

It helps when you run a project that calls AI models and want evidence before keeping a cost-saving change.

For example: "Use caveman-optimize to list my current observations. I will choose one before you touch any code."

What to watch for: it needs the Caveman command line tool and a logged-in Caveman session, and stops if either is missing. You also need a fixed test input and a way to judge output quality, or there is nothing fair to compare. Running both versions may cost model usage. It is deliberately cautious and will not promise a dollar saving. It is a single instruction file.
