---
name: "Migrate Radix To Base"
tagline: "Migrates React projects and components from Radix UI to Base UI."
url: "https://github.com/shadcn-ui/ui/tree/HEAD/skills/migrate-radix-to-base"
github: "shadcn-ui/ui"
author: "shadcn-ui"
tags: ["claude-code","components","nextjs","radix-ui","react","tailwindcss"]
kind: "claude-code-skill"
install: "npx skills add shadcn-ui/ui --skill migrate-radix-to-base"
addedAt: "2026-12-28"
---

Migrate Radix to Base comes from the shadcn/ui repository and guides an agent through moving a React project from Radix UI components to Base UI. By default it moves one component at a time, keeping both libraries installed until the last one is done, and it tries to carry your own style changes across. It writes a report for each component with behaviour differences and things to click through by hand.

It helps when your shadcn project uses Radix and you want to switch without rewriting every component yourself.

For example: "Use migrate-radix-to-base to migrate the accordion. Keep my custom classes and list anything that now behaves differently."

What to watch for: it needs a clean git working tree and commits as it goes. It runs the shadcn command line tool through npx, installs packages and, once a component is fully moved, replaces the old file. Some differences compile without errors but act differently, such as how tabs and menus respond, so test by hand. Libraries such as cmdk, vaul and sonner are left alone. No account is needed.
