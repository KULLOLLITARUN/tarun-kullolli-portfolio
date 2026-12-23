// URL-friendly id for a project, used in its address, /work/<slug>.
export const projectSlug = (e) =>
  e.slug ||
  e.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
