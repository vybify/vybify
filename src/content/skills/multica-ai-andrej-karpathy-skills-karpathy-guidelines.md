---
name: "Karpathy Guidelines"
tagline: "Behavioral guidelines to reduce common LLM coding mistakes."
url: "https://github.com/multica-ai/andrej-karpathy-skills/tree/HEAD/skills/karpathy-guidelines"
github: "multica-ai/andrej-karpathy-skills"
author: "multica-ai"
tags: ["claude-code"]
kind: "claude-code-skill"
install: "npx skills add multica-ai/andrej-karpathy-skills --skill karpathy-guidelines"
addedAt: "2026-12-28"
---

Karpathy Guidelines is a short set of habits for a coding agent, based on Andrej Karpathy's public remarks about the mistakes language models make when they code. It is maintained in the multica-ai repository, not by Karpathy. There are four rules: state assumptions and ask when unsure, write the simplest code that does the job, change only what the request needs, and define how success will be checked before starting.

It helps when your agent rewrites files you did not ask about, adds options nobody wanted, or guesses at an unclear request instead of asking.

For example: "Follow karpathy-guidelines while you add CSV export to the reports page. Tell me your assumptions first and keep the change small."

What to watch for: the rules favour caution over speed, and the skill itself says to use judgment on trivial tasks. You may get more questions before work starts. These are written instructions only, so they guide the agent but cannot stop it from doing something. There are no scripts and no account is needed.
