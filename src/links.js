// A link set to '#' in data.js is a placeholder, so it is never shown.
export const isRealLink = (url) => !!url && url !== '#'

// A project's links as [kind, url] pairs.
export const projectLinks = (project) => Object.entries(project.links || {}).filter(([, url]) => isRealLink(url))
