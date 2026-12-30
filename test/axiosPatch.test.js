import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });
const payload = { title: 'Patched post' };

describe('PATCH /posts/1', function () {
    this.timeout(35000);

    it('returns the post with the updated title', async function () {
        const response = await api.patch('/posts/1', payload);
        assert.strictEqual(response.status, 200);
        assert.strictEqual(response.data.id, 1);
        assert.include(response.data, payload);
    });
});
