import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { checkedOn, formatDay } from '../../lib/checks';

// The badge authors put in their README. It is drawn again on every deploy, so a skill that
// stops passing goes back to "Listed on Vybify" wherever its badge is shown.
export const prerender = true;

export async function getStaticPaths() {
  return (await getCollection('skills')).map((e) => ({ params: { slug: e.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const day = checkedOn('skill', params.slug!);
  const label = day ? 'Checked by Vybify' : 'Listed on Vybify';
  const icon = day
    ? '<circle cx="16" cy="14" r="8" fill="#18a558"/><path d="m12.4 14.2 2.4 2.4 4.8-5" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<rect x="8" y="6" width="16" height="16" rx="4" fill="#1f6fff"/><text x="16" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">v</text>';
  // Fixed text widths keep the layout the same whichever font the reader has.
  const date = day ? `<text x="140" y="18" font-size="11" fill="#5b6472" textLength="66" lengthAdjust="spacingAndGlyphs">${formatDay(day)}</text>` : '';
  const width = day ? 215 : 134;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img" aria-label="${label}${day ? `, ${formatDay(day)}` : ''}" font-family="system-ui,-apple-system,Segoe UI,sans-serif"><rect x=".5" y=".5" width="${width - 1}" height="27" rx="6.5" fill="#fff" stroke="#cdd2da"/>${icon}<text x="30" y="18" font-size="12" font-weight="600" fill="#1a1d23" textLength="${day ? 104 : 95}" lengthAdjust="spacingAndGlyphs">${label}</text>${date}</svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
};
