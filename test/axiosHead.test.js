import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });

describe('HEAD /posts/1', function () {
    this.timeout(35000);

    it('returns headers without a response body', async function () {
        const response = await api.request({ method: 'head', url: '/posts/1' });
        assert.strictEqual(response.status, 200);
        assert.match(response.headers['content-type'], /^application\/json\b/i);
        assert.strictEqual(response.data, '');
    });
});
