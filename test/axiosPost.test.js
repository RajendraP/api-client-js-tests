import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });

const payload = {
    title: 'API Automation',
    body: 'Testing with Axios',
    userId: 1
};

describe('POST /posts', function () {
    this.timeout(35000);

    it('returns the created post', async function () {
        const response = await api.post('/posts', payload);
        assert.strictEqual(response.status, 201);
        assert.isNumber(response.data.id);
        assert.include(response.data, payload);
    });
});