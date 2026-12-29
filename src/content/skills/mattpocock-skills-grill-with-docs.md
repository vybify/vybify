---
name: Grill With Docs
tagline: "Have your agent question you about a plan before building, and record the terms and decisions you settle."
url: "https://skills.sh/mattpocock/skills/grill-with-docs"
github: mattpocock/skills
author: mattpocock
tags:
  - "claude-code"
  - mattpocock
kind: "claude-code-skill"
install: "npx skills add mattpocock/skills --skill grill-with-docs"
addedAt: "2026-05-05"
---

Grill With Docs has your agent interview you about a plan or design before anything gets built, and write down what you settle as you go. The questions come in numbered rounds, each with a recommended answer. Agreed terms go into a GLOSSARY.md file, and decisions that are hard to reverse can be recorded as short decision records (ADRs).

It helps when you have a rough idea for a feature and suspect there are choices you have not made yet, or when you and the agent keep using the same word to mean different things.

For example, type: "/grill-with-docs I want customers to be able to pause a subscription."

What to watch for: this skill is only a pointer. Its whole instruction is to run two other skills, grilling and domain-modeling, so install those from the same repository or it has nothing to work with. It is set up to run when you call it by name, not on the agent's own initiative. Expect many questions before any code appears. It ships no scripts and asks for no account, but it does create and edit documentation files in your project.
