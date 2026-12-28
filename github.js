// يحفظ المحتوى والصور في مستودع الموقع نفسه، في إيداع واحد لكل نشر.
const API = 'https://api.github.com';

export class RepoError extends Error {
  constructor(code, detail = '') { super(detail || code); this.code = code; }
}

const toBase64 = async (blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};
const fromBase64 = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

export function createRepo({ token, owner, repo, branch, fetch = globalThis.fetch.bind(globalThis) }) {
  const base = `/repos/${owner}/${repo}`;

  async function call(method, path, body) {
    let res;
    try {
      res = await fetch(API + base + path, {
        method, cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
        body: body && JSON.stringify(body),
      });
    } catch { throw new RepoError('offline'); }
    if (res.ok) return res.json();
    const { message = '' } = await res.json().catch(() => ({}));
    const limited = res.status === 429 || (res.status === 403 && /rate limit/i.test(message));
    throw new RepoError(limited ? 'limit' : { 401: 'token', 403: 'access', 404: 'access', 409: 'conflict' }[res.status] || 'server', `${res.status} ${message}`);
  }

  return {
    /** يتأكد أن المفتاح يستطيع الكتابة. ينشئ قطعة نص معلّقة لا تغيّر شيئاً في المستودع. */
    check: () => call('POST', '/git/blobs', { content: 'ok', encoding: 'utf-8' }),

    async load() {
      const file = await call('GET', `/contents/content.json?ref=${encodeURIComponent(branch)}`);
      return { content: JSON.parse(fromBase64(file.content)), sha: file.sha };
    },

    /**
     * ينشر content.json مع الصور الجديدة، ويحذف الصور التي لم يعد يستعملها شيء.
     * base هو إصدار content.json الذي بدأ منه التعديل: إن تغيّر في جهاز آخر نتوقف بدل أن نمحوه.
     */
    async publish({ json, base: known, files = [], unused = [], message }) {
      const ref = await call('GET', `/git/ref/heads/${branch}`);
      const head = ref.object.sha;
      const { tree } = await call('GET', `/git/commits/${head}`);
      const now = await call('GET', `/git/trees/${tree.sha}?recursive=1`);
      const paths = new Map(now.tree.map((f) => [f.path, f.sha]));
      if (known && paths.get('content.json') !== known) throw new RepoError('conflict');

      const entries = [];
      for (const { path, blob } of files) {
        const { sha } = await call('POST', '/git/blobs', { content: await toBase64(blob), encoding: 'base64' });
        entries.push({ path, mode: '100644', type: 'blob', sha });
      }
      for (const path of unused) if (path.startsWith('media/') && paths.has(path)) entries.push({ path, mode: '100644', type: 'blob', sha: null });
      const { sha: contentSha } = await call('POST', '/git/blobs', { content: json, encoding: 'utf-8' });
      entries.push({ path: 'content.json', mode: '100644', type: 'blob', sha: contentSha });

      const next = await call('POST', '/git/trees', { base_tree: tree.sha, tree: entries });
      const commit = await call('POST', '/git/commits', { message, tree: next.sha, parents: [head] });
      await call('PATCH', `/git/refs/heads/${branch}`, { sha: commit.sha, force: false }).catch((e) => {
        throw e.code === 'server' ? new RepoError('conflict', e.message) : e; // تحرّك الفرع أثناء النشر
      });
      return { sha: contentSha, commit: commit.sha };
    },
  };
}
