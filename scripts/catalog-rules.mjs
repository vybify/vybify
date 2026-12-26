// What a new skill entry may look like. The check script uses this to skip one bad skill,
// the save script to refuse a report that breaks the rules anyway.
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEYS = ['slug', 'repo', 'skill', 'path', 'tagline', 'stars', 'topics'];

export const is = (value, pattern, max = 200) => typeof value === 'string' && value.length <= max && pattern.test(value);

/** The name of the first field that is out of shape, or null. */
export function problemWith(a) {
  if (Object.keys(a).some((k) => !KEYS.includes(k))) return 'shape';
  if (!is(a.slug, SLUG, 150)) return 'slug';
  if (!is(a.repo, /^[a-z\d][\w-]*\/\w[\w.-]*$/i)) return 'repo';
  // Ends up in a command people paste into a terminal.
  if (!is(a.skill, /^\w[\w.-]*$/, 100)) return 'skill';
  if (!is(a.path, /^[^\p{C}?#%\\]*$/u, 300) || a.path.split('/').includes('..')) return 'path';
  if (!is(a.tagline, /^[^\p{C}<>`\\]{20,160}$/u)) return 'tagline';
  if (!Number.isSafeInteger(a.stars) || a.stars < 0 || a.stars > 2_000_000) return 'stars';
  if (!Array.isArray(a.topics) || a.topics.length > 5 || !a.topics.every((t) => is(t, SLUG, 50))) return 'topics';
  return null;
}
