import { apiClient } from 'api-client-js';
import { assert } from 'chai';

const api = apiClient({ baseURL: 'https://jsonplaceholder.typicode.com' });

describe('GET /users/2', function () {
    this.timeout(35000);

    it('returns the requested user', async function () {
        const response = await api.get('/users/2');
        assert.strictEqual(response.status, 200);
        assert.strictEqual(response.data.id, 2);
        assert.isString(response.data.name);
        assert.isNotEmpty(response.data.name);
    });
});
