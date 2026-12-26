---
name: "Remotion Render"
tagline: "Export as video, audio or still."
url: "https://github.com/remotion-dev/skills/tree/HEAD/skills/remotion-render"
github: "remotion-dev/skills"
author: "remotion-dev"
tags: ["claude-code"]
kind: "claude-code-skill"
install: "npx skills add remotion-dev/skills --skill remotion-render"
addedAt: "2026-12-26"
---

Remotion Render tells an agent how to turn a Remotion project into finished files: a video, a single still or a set of chosen frames. It also covers passing in your own values as JSON, making transparent video, and exporting an editable timeline for editors such as DaVinci Resolve or Adobe Premiere when you ask for one.

It helps when your composition already exists and you want the agent to pick the right command instead of guessing flags, especially in a terminal where Remotion cannot prompt you to choose a composition.

For example: "Use remotion-render to export the intro composition as an MP4 with the title set to Spring launch, then save frames 0, 30 and 90 as PNGs."

What to watch for: the commands run on your machine through npx, and Remotion may download or update its own browser to render. Check Remotion's license terms before using it at a company, since some companies need a paid license and pass a license key with each render. The instructions say to mark test renders as non-production so they are not billed. Keep any real key out of your repository.
