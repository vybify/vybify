import type { APIRoute } from 'astro';
import { BEST_LISTS, loadCatalog, pageUrl, SITE } from '../lib/catalog';

export const prerender = true;

// Listings are third-party text, so keep each on one line and stop it forming links.
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/[\\[\]<>`]/g, '\\$&').trim();

export const GET: APIRoute = async () => {
  const entries = await loadCatalog();
  const projects = entries.filter((e) => e.type === 'project');
  const skills = entries.length - projects.length;
  const checked = entries.filter((e) => e.type === 'skill' && e.checked_on).length;
  const text = `# Vybify

> A directory of ${projects.length} vibe-coded projects and ${skills} skills and resources for AI coding agents.

Listings are third-party work. Review a skill's source before installing it.

${checked} skills currently carry a "Checked by Vybify" badge: their source is public, they are still installable, and an NVIDIA SkillSpector scan came back low risk. Checks repeat about once a week. [How we check](${SITE}/checked/)

Guide: [Are agent skills safe to install?](${pageUrl('agent-skill-safety')}): what a skill can do on your computer and how to check one before installing it.

## For agents

- [MCP server](${SITE}/mcp): Streamable HTTP, no sign-in. Tools: search_vybify (checked_only limits it to checked listings), get_entry
- [Full catalog](${SITE}/api/v1/catalog.json): every listing as JSON, including install commands

## Picked for a need

${BEST_LISTS.map((l) => `- [Best skills for ${l.need}](${pageUrl(`best/${l.slug}`)}): ${l.description}`).join('\n')}

## Browse

- [Fastest-growing skills this week](${pageUrl('trending')}): GitHub stars gained over the last 7 days
- [New launches](${SITE}/launches): things people built with AI, posted by their makers
- [Skills](${SITE}/skills/): skills, MCP servers and rule packs
- [Projects](${SITE}/projects/): apps, agents and frameworks
- [Submit](${SITE}/submit): add a project or skill (sign-in required)

## Projects

${projects.map((p) => `- [${clean(p.name)}](${p.vybify_url}): ${clean(p.tagline)}`).join('\n')}
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
