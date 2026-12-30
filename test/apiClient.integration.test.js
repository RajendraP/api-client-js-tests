import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    apiClient,
    assertResponse,
    bearerAuth,
    createTestDataFactory,
    pollUntil,
    withFixtureScope
} from 'api-client-js';

describe('api-client-js integration', function () {
    let server;
    let api;
    let attempts;
    let resources;

    before(async function () {
        server = createServer(async (req, res) => {
            const url = new URL(req.url, 'http://localhost');
            res.setHeader('Content-Type', 'application/json');

            if (url.pathname === '/echo') {
                const chunks = [];
                for await (const chunk of req) chunks.push(chunk);
                res.end(JSON.stringify({
                    query: Object.fromEntries(url.searchParams),
                    authorization: req.headers.authorization,
                    body: JSON.parse(Buffer.concat(chunks).toString())
                }));
                return;
            }
            if (url.pathname === '/retry') {
                attempts += 1;
                res.statusCode = attempts === 1 ? 503 : 200;
                res.end(JSON.stringify({ attempts }));
                return;
            }
            if (url.pathname === '/missing') {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: 'not found' }));
                return;
            }
            if (url.pathname === '/resources' && req.method === 'POST') {
                const chunks = [];
                for await (const chunk of req) chunks.push(chunk);
                const resource = JSON.parse(Buffer.concat(chunks).toString());
                resources.set(resource.id, resource);
                res.statusCode = 201;
                res.end(JSON.stringify(resource));
                return;
            }
            if (url.pathname.startsWith('/resources/')) {
                const id = decodeURIComponent(url.pathname.slice('/resources/'.length));
                if (req.method === 'DELETE') {
                    resources.delete(id);
                    res.end(JSON.stringify({ deleted: id }));
                    return;
                }
                if (resources.has(id)) {
                    res.end(JSON.stringify(resources.get(id)));
                    return;
                }
                res.statusCode = 404;
                res.end(JSON.stringify({ error: 'not found' }));
                return;
            }
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'unknown route' }));
        });
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        api = apiClient({ baseURL: `http://127.0.0.1:${server.address().port}`, retries: 0 });
    });

    beforeEach(function () {
        attempts = 0;
        resources = new Map();
    });

    after(async function () {
        if (server?.listening) {
            await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        }
    });

    it('sends query parameters, bearer authentication, and JSON through the client', async function () {
        const response = await api.post('/echo', { name: 'example' }, {
            ...bearerAuth('test-token'),
            params: { include: 'details' },
            proxy: false
        });

        assertResponse(response, {
            status: 200,
            bodyContains: {
                query: { include: 'details' },
                authorization: 'Bearer test-token',
                body: { name: 'example' }
            },
            jsonPath: { '$.body.name': 'example' },
            schema: {
                type: 'object',
                required: ['query', 'authorization', 'body'],
                properties: {
                    query: { type: 'object' },
                    authorization: { type: 'string' },
                    body: { type: 'object' }
                }
            }
        });
    });

    it('retries transient responses and returns an expected non-success status', async function () {
        const retry = await api.get('/retry', {
            retries: 1,
            retry_interval: [0],
            proxy: false
        });
        assertResponse(retry, { status: 200, body: { attempts: 2 } });

        const missing = await api.get('/missing', { expectedStatus: 404, proxy: false });
        assertResponse(missing, { status: 404, bodyContains: { error: 'not found' } });
        await assert.rejects(api.get('/missing', { proxy: false }), error => error.response?.status === 404);
    });

    it('redacts sensitive values from verbose file logs and records timings', async function () {
        const directory = await mkdtemp(join(tmpdir(), 'api-client-js-tests-'));
        const logFile = join(directory, 'requests.jsonl');
        const loggedApi = apiClient({
            baseURL: `http://127.0.0.1:${server.address().port}`,
            retries: 0,
            logging: { file: logFile, redactKeys: ['customerReference'] },
            verbose: true,
            record_timings: true
        });

        try {
            await loggedApi.post('/echo', { password: 'body-secret', customerReference: 'customer-secret' }, {
                params: { token: 'query-secret' },
                proxy: false
            });
            const logs = await readFile(logFile, 'utf8');
            const records = logs.trim().split('\n').map(line => JSON.parse(line));
            assert.deepEqual(records.map(record => record.event), ['request', 'response', 'timing']);
            assert.equal(records[0].data.password, '[REDACTED]');
            assert.equal(records[0].data.customerReference, '[REDACTED]');
            assert.equal(new URL(records[0].url).searchParams.get('token'), '[REDACTED]');
            assert.doesNotMatch(logs, /body-secret|customer-secret|query-secret/);
            assert.equal(Object.values(loggedApi.timingInformation).flat().length, 1);
        } finally {
            await rm(logFile, { force: true });
            await rmdir(directory);
        }
    });

    it('cleans up a generated resource after a test failure', async function () {
        const makeResource = createTestDataFactory(id => ({ name: `resource-${id}` }));
        const resource = makeResource({ id: 'resource with / slash' });
        const failure = new Error('test failure');

        await assert.rejects(withFixtureScope(async scope => {
            const created = await api.post('/resources', resource, { proxy: false });
            scope.track(created.data, item => api.delete('/resources/{id}', {
                pathParams: { id: item.id },
                proxy: false
            }));
            assertResponse(created, { status: 201, body: resource });
            const fetched = await api.get('/resources/{id}', {
                pathParams: { id: resource.id },
                proxy: false
            });
            assertResponse(fetched, { status: 200, body: resource });
            throw failure;
        }), error => error === failure);

        assert.equal(resources.has(resource.id), false);
        const response = await api.get('/resources/{id}', {
            pathParams: { id: resource.id },
            expectedStatus: 404,
            proxy: false
        });
        assertResponse(response, { status: 404 });
    });

    it('polls until an API response meets the requested condition', async function () {
        const result = await pollUntil(
            signal => api.get('/retry', {
                validateStatus: status => status === 200 || status === 503,
                signal,
                proxy: false
            }),
            { until: response => response.status === 200, intervalMs: 5, timeoutMs: 1000 }
        );
        assertResponse(result, { status: 200, body: { attempts: 2 } });
    });
});
