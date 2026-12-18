// The production build also uses these segments to generate static entry pages.
export const routes = {
  info: '',
  anecdotes: 'anecdotes',
  'quad-box': 'nback',
  docct: 'cct',
  syllogimous: 'rrt',
  ict: 'ict',
  posner: 'posner',
  statistics: 'statistics',
}

const viewBySegment = new Map(Object.entries(routes).map(([view, segment]) => [segment, view]))
viewBySegment.set('info', 'info')
viewBySegment.set('stats', 'statistics')
export const entryPages = [...viewBySegment.keys()].filter(Boolean)

export const isWeb = location => location.protocol === 'http:' || location.protocol === 'https:'

export function viewPath(view, location = window.location, base = import.meta.env.BASE_URL) {
  return isWeb(location) && Object.hasOwn(routes, view) ? base + routes[view] : null
}

export function viewFromLocation(location = window.location, base = import.meta.env.BASE_URL) {
  if (!isWeb(location) || !location.pathname.startsWith(base)) return 'info'
  const segment = location.pathname.slice(base.length).replace(/\/(index\.html)?$/, '')
  return viewBySegment.get(segment) ?? 'info'
}
