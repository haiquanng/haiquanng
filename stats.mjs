// Real numbers only: no estimates. Forks are excluded because most forks here are course labs.
const headers = {'User-Agent': 'profile-card', Accept: 'application/vnd.github+json'}
if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN

async function api(path) {
  const res = await fetch('https://api.github.com' + path, {headers})
  if (!res.ok) throw Error('GitHub HTTP ' + res.status + ' for ' + path)
  return res.json()
}

export async function fetchStats(username) {
  const user = await api('/users/' + username)
  const repos = []
  for (let page = 1; ; page++) {
    const list = await api('/users/' + username + '/repos?per_page=100&page=' + page)
    repos.push(...list)
    if (list.length < 100) break
  }
  return summarize({user, repos})
}

const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')

export function summarize({user, repos}, now = new Date()) {
  const own = repos.filter(r => !r.fork)

  // language share by number of own repos (not bytes of code)
  const counts = new Map()
  for (const r of own) if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1)
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  const langs = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([name, n]) => ({name, pct: Math.round((n * 100) / total)}))
  const other = total ? Math.max(0, 100 - langs.reduce((s, l) => s + l.pct, 0)) : 0

  // account age
  const start = new Date(user.created_at)
  let months = (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + now.getUTCMonth() - start.getUTCMonth()
  if (now.getUTCDate() < start.getUTCDate()) months--
  const mark = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, start.getUTCDate()))
  const days = Math.floor((now - mark) / 864e5)
  const uptime = [plural(Math.floor(months / 12), 'year'), plural(months % 12, 'month'), plural(days, 'day')].join(', ')

  return {
    repos: own.length,
    stars: own.reduce((s, r) => s + r.stargazers_count, 0),
    followers: user.followers,
    uptime,
    langs,
    other,
  }
}
