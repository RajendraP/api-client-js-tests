import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });

describe('DELETE /posts/1', function () {
    this.timeout(35000);

    it('returns a successful deletion response', async function () {
        const response = await api.delete('/posts/1');
        assert.strictEqual(response.status, 200);
        assert.deepEqual(response.data, {});
    });
});
