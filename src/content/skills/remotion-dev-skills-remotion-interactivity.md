---
name: "Remotion Interactivity"
tagline: "Structure markup so it becomes editable in Remotion Studio."
url: "https://github.com/remotion-dev/skills/tree/HEAD/skills/remotion-interactivity"
github: "remotion-dev/skills"
author: "remotion-dev"
tags: ["claude-code"]
kind: "claude-code-skill"
install: "npx skills add remotion-dev/skills --skill remotion-interactivity"
addedAt: "2026-12-26"
---

Remotion makes videos from React code. This skill, from the Remotion team's skills repository, teaches an agent to write that code so you can still adjust it by hand in Remotion Studio, its visual editor. It covers using interactive elements, naming layers, keeping styles and animations written directly on each element, and exposing settings such as text and color as editable fields.

It helps when an agent builds the first draft of a video and you want to drag, retime or reword parts yourself instead of prompting for every change. It also helps when Studio says editing is disabled for a composition.

For example: "Refactor this title card with the remotion-interactivity skill so I can change the headline, color and entrance timing in Studio."

What to watch for: editable code is often more repetitive, because shared style objects, constants and arithmetic inside animations can switch editing off. Anything computed from outside data or calculated frame by frame stays code-only. Morphing SVG paths needs the extra @remotion/paths package. The skill refers to other Remotion skills for video editing and connected compositions, and you need an existing Remotion project.
