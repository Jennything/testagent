import { getStore } from '@netlify/blobs';
import { handle } from '../../server/api.mjs';

export default req => {
  const blobs = getStore({ name: 'blackjack', consistency: 'strong' });
  return handle(req, {
    async read(code) { const r = await blobs.getWithMetadata(code, { type: 'json' }); return r && { state: r.data, tag: r.etag }; },
    async write(code, state, tag) { return (await blobs.setJSON(code, state, tag ? { onlyIfMatch: tag } : { onlyIfNew: true })).modified; },
    put: (key, value) => blobs.setJSON(key, value), get: key => blobs.get(key, { type: 'json' }), drop: key => blobs.delete(key),
  });
};
export const config = { path: '/api' };
