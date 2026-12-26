---
name: "Google Agents CLI Publish"
tagline: "Registers deployed agents in Gemini Enterprise and Agent Registry."
url: "https://github.com/google/agents-cli/tree/HEAD/skills/google-agents-cli-publish"
github: "google/agents-cli"
author: "google"
tags: ["claude-code","adk","agent-development-kit","agents","coding-agent","gemini"]
kind: "claude-code-skill"
install: "npx skills add google/agents-cli --skill google-agents-cli-publish"
addedAt: "2026-12-26"
---

This Google skill walks a coding agent through the step after deployment: registering your agent so people can find it in a Gemini Enterprise app (called a Gemini app in the Google Cloud Console) or in Agent Registry, a project-wide catalog of agents and MCP servers. It covers agents hosted on Agent Runtime, Cloud Run and GKE, running the command in CI, and fixes for common errors.

It helps when your agent is deployed and you are unsure which registration type, address or permission it needs.

For example: "Use google-agents-cli-publish to register our deployed Cloud Run agent in our Gemini Enterprise app, and tell me which roles are missing before you change anything."

What to watch for: you need the agents-cli tool, a Google Cloud project, an existing Gemini Enterprise app and the right IAM roles. Publishing changes live cloud settings, and on Cloud Run includes granting a service account permission to call your service. Voice and live agents cannot be published to the app. Agent Registry is in preview. Removing an automatically registered agent means deleting the deployment itself along with its sessions, so approve that step carefully.
