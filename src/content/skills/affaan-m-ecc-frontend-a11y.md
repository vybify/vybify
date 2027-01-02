---
name: "Frontend A11y"
tagline: "Accessibility patterns for React and Next.js — semantic HTML, ARIA attributes, form labeling, keyboard navigation, focus management, and screen reader support."
url: "https://github.com/affaan-m/ecc/tree/HEAD/skills/frontend-a11y"
github: "affaan-m/ecc"
author: "affaan-m"
tags: ["claude-code","ai-agents","anthropic","claude","developer-tools"]
kind: "claude-code-skill"
install: "npx skills add affaan-m/ecc --skill frontend-a11y"
addedAt: "2026-12-31"
---

Frontend A11y is a set of accessibility patterns for React and Next.js. It shows weak and corrected code side by side for form labels and error messages, buttons and links, ARIA attributes, keyboard controls, focus in pop-up windows, image descriptions and reduced motion, and ends with a review checklist.

It helps when your forms or menus work with a mouse but not with a keyboard or screen reader, or when a code review or lint tool keeps flagging the same accessibility problems.

For example: "Use frontend-a11y to review my signup form. Link every error message to its field and tell me what else a screen reader would miss."

What to watch for: these are patterns to copy from, not a test that measures your site, so check the result with a keyboard and a screen reader. The modal example moves focus in and out but does not trap it, and the skill points to a separate library for that. Its custom dropdown example marks the highlighted option as selected but does not use aria-activedescendant, so a screen reader may not announce it as you arrow through. Ask your agent to add that or use a native select. It is a single instruction file, with no scripts or accounts.
