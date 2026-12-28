// مستودع GitHub وهمي في الذاكرة، بالقدر الذي تستعمله اللوحة.
export function fakeGitHub(files, { token = 'good' } = {}) {
  let n = 0;
  const id = () => (++n).toString(16).padStart(40, '0');
  const blobs = new Map(), trees = new Map(), commits = new Map();
  const put = (text) => { const sha = id(); blobs.set(sha, text); return sha; };
  const root = id(), first = id();
  trees.set(root, new Map(Object.entries(files).map(([p, t]) => [p, put(Buffer.from(t))])));
  commits.set(first, { tree: root, parents: [] });
  const repo = { head: first, commits, blobs, log: [], files: () => trees.get(commits.get(repo.head).tree), read: (p) => blobs.get(repo.files().get(p)) };

  repo.handle = (method, url, headers, body) => {
    const path = new URL(url).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    repo.log.push(`${method} ${path}`);
    const auth = headers.authorization || headers.Authorization;
    if (auth === 'Bearer readonly' && method !== 'GET') return [403, { message: 'Resource not accessible by personal access token' }];
    if (auth !== `Bearer ${token}` && auth !== 'Bearer readonly') return [401, { message: 'Bad credentials' }];
    const last = path.split('/').pop();
    if (method === 'GET' && path === '/contents/content.json') return [200, { sha: repo.files().get('content.json'), content: repo.read('content.json').toString('base64').replace(/(.{60})/g, '$1\n') }];
    if (method === 'GET' && path.startsWith('/git/ref/heads/')) return [200, { object: { sha: repo.head } }];
    if (method === 'GET' && path.startsWith('/git/commits/')) return [200, { tree: { sha: commits.get(last).tree } }];
    if (method === 'GET' && path.startsWith('/git/trees/')) return [200, { tree: [...trees.get(last)].map(([p, sha]) => ({ path: p, sha })) }];
    if (method === 'POST' && path === '/git/blobs') return [201, { sha: put(Buffer.from(body.content, body.encoding === 'base64' ? 'base64' : 'utf8')) }];
    if (method === 'POST' && path === '/git/trees') {
      const next = new Map(trees.get(body.base_tree));
      for (const e of body.tree) {
        if (e.sha) next.set(e.path, e.sha); else if (!next.delete(e.path)) return [422, { message: 'GitRPC::BadObjectState' }];
      }
      const sha = id(); trees.set(sha, next); return [201, { sha }];
    }
    if (method === 'POST' && path === '/git/commits') { const sha = id(); commits.set(sha, body); return [201, { sha }]; }
    if (method === 'PATCH' && path.startsWith('/git/refs/heads/')) {
      if (commits.get(body.sha).parents[0] !== repo.head) return [422, { message: 'Update is not a fast forward' }];
      repo.head = body.sha; return [200, {}];
    }
    return [404, { message: 'Not Found' }];
  };
  repo.fetch = async (url, { method, headers, body }) => {
    const [status, json] = repo.handle(method, url, headers, body && JSON.parse(body));
    return new Response(JSON.stringify(json), { status });
  };
  return repo;
}
