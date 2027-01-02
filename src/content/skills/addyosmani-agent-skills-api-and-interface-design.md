---
name: "API And Interface Design"
tagline: "Guides stable API and interface design."
url: "https://github.com/addyosmani/agent-skills/tree/HEAD/skills/api-and-interface-design"
github: "addyosmani/agent-skills"
author: "addyosmani"
tags: ["claude-code","agent-skills","antigravity","cursor","skills"]
kind: "claude-code-skill"
install: "npx skills add addyosmani/agent-skills --skill api-and-interface-design"
addedAt: "2026-12-27"
---

This skill guides your agent when it designs an API or any boundary between parts of a program. It covers writing the contract before the code, one consistent error format, checking input where it enters, adding fields instead of changing them, naming, pagination and TypeScript type patterns. A detailed section explains idempotency keys, which stop a retried request from charging a customer twice.

It helps before you build new endpoints, or when you need to change an interface that other code already relies on.

For example: "Use api-and-interface-design to draft the contract for our bookings API, including errors, pagination and safe retries on payment. Do not write the handlers yet."

What to watch for: the examples are TypeScript and REST style, with fixed preferences such as plural resource names and no verbs in URLs. If your project already follows other conventions, say that those win. It also mentions a companion skill for deprecating features, which is installed separately. It is a single instruction file, with no scripts or accounts.
