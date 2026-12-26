---
name: "Emil Design Eng"
tagline: "Emil Kowalski's design-engineering philosophy for UI polish, component design, animation decisions, and the invisible details that make software feel great."
url: "https://github.com/emilkowalski/skills/tree/HEAD/skills/emil-design-eng"
github: "emilkowalski/skills"
author: "emilkowalski"
tags: ["claude-code","agent-skills","animation","codex","cursor"]
kind: "claude-code-skill"
install: "npx skills add emilkowalski/skills --skill emil-design-eng"
addedAt: "2026-12-26"
---

Emil Design Eng gives a coding agent one designer's rulebook for the small details of an interface. It covers whether something should animate at all, which easing and duration to use, how buttons, popovers, tooltips and drag gestures should behave, and how to keep motion smooth and respectful of reduced-motion settings.

It helps when a screen works but feels sluggish or slightly off, or when you want a second pass on front-end code before shipping. Reviews come back as a table of current code, suggested change and reason.

For example: "Use emil-design-eng to review the dropdown and toast components in this folder. Flag anything that animates too slowly or from the wrong point."

What to watch for: these are firm opinions, such as no animation on keyboard-driven actions and no ease-in on interface elements, so check them against your own design system. Many examples assume CSS, React or the Motion library. The instructions also point to a companion skill called choreograph for grouped entrances, which installing this skill alone may not include. It ships no scripts and asks for no account.
