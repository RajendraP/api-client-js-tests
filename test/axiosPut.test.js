import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });
const payload = {
    id: 1,
    title: 'Updated post',
    body: 'Updated with PUT',
    userId: 1
};

describe('PUT /posts/1', function () {
    this.timeout(35000);

    it('returns the updated post', async function () {
        const response = await api.put('/posts/1', payload);
        assert.strictEqual(response.status, 200);
        assert.include(response.data, payload);
    });
});
