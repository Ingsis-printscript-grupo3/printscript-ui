import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  apiClient,
  HttpError,
  setBaseUrl,
  setTokenProvider,
} from './apiClient.ts';
import { HttpSnippetOperations, normalizeCompliance } from './snippetOperations.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  setBaseUrl(null);
  setTokenProvider(null);
});

test('apiClient sends default headers and handles JSON responses', async () => {
  setBaseUrl('http://test-server:8080/');
  setTokenProvider(async () => 'token-123');

  let interceptedUrl = '';
  let interceptedInit: RequestInit | undefined;

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    interceptedUrl = String(input);
    interceptedInit = init;
    return new Response(JSON.stringify({ result: 'ok' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const data = await apiClient.get<{ result: string }>('/snippets');
  assert.equal(interceptedUrl, 'http://test-server:8080/snippets');
  assert.equal(
    (interceptedInit?.headers as Record<string, string>)['Authorization'],
    'Bearer token-123'
  );
  assert.equal(
    (interceptedInit?.headers as Record<string, string>)['Content-Type'],
    'application/json'
  );
  assert.deepEqual(data, { result: 'ok' });
});

test('apiClient handles Headers instance and case-insensitive headers without duplicates', async () => {
  setBaseUrl('http://test-server:8080');

  let interceptedHeaders: Record<string, string> = {};
  globalThis.fetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    interceptedHeaders = init?.headers as Record<string, string>;
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const headers = new Headers();
  headers.set('authorization', 'Bearer custom-override');
  setTokenProvider(async () => 'ignored');
  headers.set('content-type', 'application/json');
  headers.set('Custom-Header', 'custom-val');

  await apiClient.get('/test', { headers });

  assert.equal(interceptedHeaders['authorization'], 'Bearer custom-override');
  assert.equal(interceptedHeaders['Authorization'], undefined);
  assert.equal(interceptedHeaders['custom-header'], 'custom-val');
});

test('apiClient handles status 204 No Content returning undefined', async () => {
  setBaseUrl('http://test-server:8080');
  globalThis.fetch = async (): Promise<Response> => {
    return new Response(null, { status: 204 });
  };

  const res = await apiClient.delete('/snippets/abc');
  assert.equal(res, undefined);
});

test('apiClient extracts structured compiler errors without [object Object]', async () => {
  setBaseUrl('http://test-server:8080');
  globalThis.fetch = async (): Promise<Response> => {
    const errorPayload = {
      error: 'Snippet inválido',
      errors: [
        {
          message: "Expected ';'",
          line: 3,
          column: 12,
          endLine: 3,
          endColumn: 13,
        },
      ],
    };
    return new Response(JSON.stringify(errorPayload), {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/json' },
    });
  };

  await assert.rejects(
    async () => {
      await apiClient.post('/snippets', { name: 'bad snippet' });
    },
    (err: unknown) => {
      assert(err instanceof HttpError);
      assert.equal(err.status, 422);
      assert(!err.message.includes('[object Object]'));
      assert.match(err.message, /Snippet inválido: Expected ';'/);
      assert.match(err.message, /line 3/);
      assert.match(err.message, /col 12/);
      return true;
    }
  );
});

test('apiClient handles plain text / non-JSON error responses', async () => {
  setBaseUrl('http://test-server:8080');
  globalThis.fetch = async (): Promise<Response> => {
    return new Response('502 Bad Gateway from reverse proxy', {
      status: 502,
      statusText: 'Bad Gateway',
      headers: { 'Content-Type': 'text/plain' },
    });
  };

  await assert.rejects(
    async () => {
      await apiClient.get('/snippets');
    },
    (err: unknown) => {
      assert(err instanceof HttpError);
      assert.equal(err.status, 502);
      assert.equal(err.message, '502 Bad Gateway from reverse proxy');
      return true;
    }
  );
});

test('without a session no Authorization header is sent', async () => {
  let headers: Record<string, string> = {};
  globalThis.fetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    headers = init?.headers as Record<string, string>;
    return new Response(null, { status: 204 });
  };

  await apiClient.get('/file-types');

  assert.equal(headers['Authorization'], undefined);
});

test('normalizeCompliance normalizes backend status values to UI ComplianceEnum', () => {
  assert.equal(normalizeCompliance('COMPLIANT'), 'compliant');
  assert.equal(normalizeCompliance('NON_COMPLIANT'), 'not-compliant');
  assert.equal(normalizeCompliance('not-compliant'), 'not-compliant');
  assert.equal(normalizeCompliance('FAILED'), 'failed');
  assert.equal(normalizeCompliance('PENDING'), 'pending');
  assert.equal(normalizeCompliance(undefined), 'pending');
});

test('HttpSnippetOperations.listSnippetDescriptors maps array of summaries and normalizes compliance', async () => {
  setBaseUrl('http://localhost:8080');

  const mockSummaries = [
    {
      id: 'uuid-1',
      name: 'Snippet One',
      description: 'First snippet',
      language: 'printscript',
      version: '1.1',
      ownerId: 'author-1',
      lintStatus: 'NOT_COMPLIANT',
    },
    {
      id: 'uuid-2',
      name: 'Snippet Two',
      description: 'Second snippet',
      language: 'python',
      version: '3',
      ownerId: 'author-2',
      lintStatus: 'COMPLIANT',
    },
  ];

  let requestUrl = '';
  globalThis.fetch = async (input: RequestInfo | URL): Promise<Response> => {
    requestUrl = String(input);
    return new Response(JSON.stringify(mockSummaries), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const ops = new HttpSnippetOperations();
  const result = await ops.listSnippetDescriptors(0, 10, 'One');

  assert.equal(requestUrl, 'http://localhost:8080/snippets?name=One');
  assert.equal(result.count, 2);
  assert.equal(result.snippets.length, 2);

  const first = result.snippets[0];
  assert.equal(first.id, 'uuid-1');
  assert.equal(first.name, 'Snippet One');
  assert.equal(first.language, 'printscript');
  // el listado no trae la extension: la UI ya no la inventa segun el lenguaje
  assert.equal(first.extension, '');
  assert.equal(first.author, 'author-1');
  assert.equal(first.compliance, 'not-compliant');

  const second = result.snippets[1];
  assert.equal(second.id, 'uuid-2');
  assert.equal(second.extension, '');
  assert.equal(second.author, 'author-2');
  assert.equal(second.compliance, 'compliant');
});

test('HttpSnippetOperations.listSnippetDescriptors supports Spring Data Page format', async () => {
  setBaseUrl('http://localhost:8080');

  globalThis.fetch = async (): Promise<Response> => {
    return new Response(
      JSON.stringify({
        content: [
          {
            id: 'uuid-page',
            name: 'Page Snippet',
            language: 'printscript',
            ownerId: 'owner-page',
            lintStatus: 'COMPLIANT',
          },
        ],
        totalElements: 42,
        size: 10,
        number: 0,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const ops = new HttpSnippetOperations();
  const result = await ops.listSnippetDescriptors(0, 10);
  assert.equal(result.count, 42);
  assert.equal(result.snippets.length, 1);
  assert.equal(result.snippets[0].name, 'Page Snippet');
  assert.equal(result.snippets[0].compliance, 'compliant');
});

test('HttpSnippetOperations.createSnippet maps request and response', async () => {
  setBaseUrl('http://localhost:8080');

  let sentBody: string | undefined;
  globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    sentBody = String(init?.body);
    return new Response(
      JSON.stringify({
        id: 'new-uuid',
        name: 'My New Snippet',
        description: '',
        language: 'printscript',
        version: '1.1',
        ownerId: 'user-owner',
        content: 'println(42);',
        lintStatus: 'PENDING',
      }),
      {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const ops = new HttpSnippetOperations();
  const created = await ops.createSnippet({
    name: 'My New Snippet',
    content: 'println(42);',
    language: 'printscript',
    extension: 'prs',
  });

  const parsedBody = JSON.parse(sentBody!);
  assert.equal(parsedBody.name, 'My New Snippet');
  assert.equal(parsedBody.version, '1.1');
  assert.equal(parsedBody.language, 'printscript');
  assert.equal(parsedBody.content, 'println(42);');

  assert.equal(created.id, 'new-uuid');
  assert.equal(created.name, 'My New Snippet');
  assert.equal(created.content, 'println(42);');
  assert.equal(created.author, 'user-owner');
  assert.equal(created.extension, 'prs');
  assert.equal(created.compliance, 'pending');
});

test('HttpSnippetOperations.getSnippetById returns snippet or undefined on 404', async () => {
  setBaseUrl('http://localhost:8080');

  // Found case
  globalThis.fetch = async (): Promise<Response> => {
    return new Response(
      JSON.stringify({
        id: 'found-id',
        name: 'Found Snippet',
        description: 'desc',
        language: 'printscript',
        version: '1.1',
        ownerId: 'owner-id',
        content: 'let a = 1;',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const ops = new HttpSnippetOperations();
  const found = await ops.getSnippetById('found-id');
  assert(found);
  assert.equal(found.id, 'found-id');
  assert.equal(found.content, 'let a = 1;');

  // Not found (404) case
  globalThis.fetch = async (): Promise<Response> => {
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      statusText: 'Not Found',
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const notFound = await ops.getSnippetById('missing-id');
  assert.equal(notFound, undefined);
});

test('HttpSnippetOperations.updateSnippetById sends PATCH and returns updated snippet', async () => {
  setBaseUrl('http://localhost:8080');

  let method = '';
  let sentBody = '';
  globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    method = init?.method ?? '';
    sentBody = String(init?.body);
    return new Response(
      JSON.stringify({
        id: 'upd-id',
        name: 'Existing Snippet',
        description: '',
        language: 'printscript',
        version: '1.1',
        ownerId: 'owner-id',
        content: 'updated content',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const ops = new HttpSnippetOperations();
  const updated = await ops.updateSnippetById('upd-id', {
    content: 'updated content',
  });

  assert.equal(method, 'PATCH');
  assert.deepEqual(JSON.parse(sentBody), { content: 'updated content' });
  assert.equal(updated.content, 'updated content');
});

test('HttpSnippetOperations.deleteSnippet calls DELETE and returns id', async () => {
  setBaseUrl('http://localhost:8080');

  let method = '';
  let urlCalled = '';
  globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    method = init?.method ?? '';
    urlCalled = String(url);
    return new Response(null, { status: 204 });
  };

  const ops = new HttpSnippetOperations();
  const deletedId = await ops.deleteSnippet('snippet-to-delete');

  assert.equal(method, 'DELETE');
  assert.equal(urlCalled, 'http://localhost:8080/snippets/snippet-to-delete');
  assert.equal(deletedId, 'snippet-to-delete');
});

const ruleKinds = [
  { kind: 'formatting', get: 'getFormatRules', put: 'modifyFormatRule' },
  { kind: 'linting', get: 'getLintingRules', put: 'modifyLintingRule' },
] as const;

for (const { kind, get, put } of ruleKinds) {
  test(`${kind} rules come from the backend`, async () => {
    const saved = [{ id: 'a', name: 'a', isActive: true, value: null }];
    const requests = recordRequests(200, saved);

    assert.deepEqual(await new HttpSnippetOperations()[get](), saved);
    assert.deepEqual(requests, [{ method: 'GET', url: `/rules/${kind}`, body: undefined }]);
  });

  test(`saving ${kind} rules returns what the backend saved, not what was sent`, async () => {
    const saved = [{ id: 'a', name: 'a', isActive: false, value: null }];
    const sent = [{ id: 'a', name: 'a', isActive: true, value: null }];
    const requests = recordRequests(200, saved);

    assert.deepEqual(await new HttpSnippetOperations()[put](sent), saved);
    assert.equal(requests[0].method, 'PUT');
    assert.equal(requests[0].url, `/rules/${kind}`);
    assert.deepEqual(requests[0].body, sent);
  });

  test(`${kind} rules the backend rejects fail with its reason instead of looking saved`, async () => {
    recordRequests(400, { error: "Las reglas 'if-brace-same-line' y 'if-brace-below-line' son incompatibles" });

    await assert.rejects(
      () => new HttpSnippetOperations()[put]([{ id: 'x', name: 'x', isActive: true }]),
      (err: unknown) => {
        assert(err instanceof HttpError);
        assert.equal(err.status, 400);
        assert.equal(err.message, "Las reglas 'if-brace-same-line' y 'if-brace-below-line' son incompatibles");
        return true;
      }
    );
  });

  test(`${kind} rules that cannot be loaded fail instead of showing an invented list`, async () => {
    recordRequests(502, { error: 'printscript-service no responde' });
    await assert.rejects(() => new HttpSnippetOperations()[get](), /printscript-service no responde/);

    recordRequests(200, { unexpected: true });
    await assert.rejects(() => new HttpSnippetOperations()[get](), /Unexpected response/);
    await assert.rejects(() => new HttpSnippetOperations()[put]([]), /Unexpected response/);
  });
}

test('formatting sends the code and returns what the backend formatted', async () => {
  const requests = recordRequests(200, { content: 'let a = 1;\n' });
  const ops = new HttpSnippetOperations();

  assert.equal(await ops.formatSnippet('let a=1;'), 'let a = 1;\n');
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, '/snippets/format');
  assert.deepEqual(requests[0].body, { language: 'printscript', version: '1.1', content: 'let a=1;' });
});

test('formatting invalid code fails with the line and column instead of a fake result', async () => {
  recordRequests(422, {
    error: 'Snippet inválido',
    errors: [{ message: "Expected ';'", line: 3, column: 12 }],
  });
  const ops = new HttpSnippetOperations();

  await assert.rejects(
    () => ops.formatSnippet('let a = 1'),
    (err: unknown) => {
      assert(err instanceof HttpError);
      assert.equal(err.status, 422);
      assert.match(err.message, /Expected ';' \(line 3, col 12\)/);
      return true;
    }
  );
});

test('formatting fails when the backend answers without content', async () => {
  recordRequests(200, {});
  const ops = new HttpSnippetOperations();

  await assert.rejects(() => ops.formatSnippet('let a = 1;'), /The formatter returned no content/);
});

test('apiClient does not set application/json content-type on FormData', async () => {
  setBaseUrl('http://test-server:8080');

  let interceptedHeaders: Record<string, string> | undefined;
  globalThis.fetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    interceptedHeaders = init?.headers as Record<string, string>;
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const formData = new FormData();
  formData.append('key', 'value');
  setTokenProvider(async () => 'form-token');
  await apiClient.post('/upload', formData);

  assert.equal(interceptedHeaders?.['Content-Type'], undefined);
  assert.equal(interceptedHeaders?.['Authorization'], 'Bearer form-token');
});

test('getFileTypes returns only what the backend lists', async () => {
  setBaseUrl('http://test-server:8080');
  let requestUrl = '';
  globalThis.fetch = async (input: RequestInfo | URL): Promise<Response> => {
    requestUrl = String(input);
    return new Response(JSON.stringify([{ language: 'printscript', extension: 'ps' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const fileTypes = await new HttpSnippetOperations().getFileTypes();

  assert.equal(requestUrl, 'http://test-server:8080/file-types');
  assert.deepEqual(fileTypes, [{ language: 'printscript', extension: 'ps' }]);
});

test('getFileTypes fails instead of inventing languages when the backend fails', async () => {
  setBaseUrl('http://test-server:8080');
  globalThis.fetch = async (): Promise<Response> => new Response('boom', { status: 500 });

  await assert.rejects(() => new HttpSnippetOperations().getFileTypes());
});

test('apiClient uses relative paths when no base url is configured', async () => {
  let requestUrl = '';
  globalThis.fetch = async (input: RequestInfo | URL): Promise<Response> => {
    requestUrl = String(input);
    return new Response(null, { status: 204 });
  };

  await apiClient.delete('/snippets/abc');

  assert.equal(requestUrl, '/snippets/abc');
});

// responde lo que se le pida y anota cada pedido
function recordRequests(status: number, body?: unknown) {
  const requests: { method: string; url: string; body?: unknown }[] = [];
  globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    requests.push({
      method: init?.method ?? '',
      url: String(url),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return requests;
}

test('tests are listed and removed under their snippet', async () => {
  const listRequests = recordRequests(200, [{ id: 't1', name: 'one', input: [], output: [] }]);
  const ops = new HttpSnippetOperations();

  assert.equal((await ops.getTestCases('s1')).length, 1);
  assert.deepEqual(listRequests, [{ method: 'GET', url: '/snippets/s1/tests', body: undefined }]);

  const removeRequests = recordRequests(204);
  await ops.removeTestCase('s1', 't1');

  assert.deepEqual(removeRequests, [{ method: 'DELETE', url: '/snippets/s1/tests/t1', body: undefined }]);
});

test('saving a test creates it without id and replaces it with id', async () => {
  const requests = recordRequests(201, { id: 't1', name: 'one', input: ['a'], output: [] });
  const ops = new HttpSnippetOperations();

  await ops.postTestCase('s1', { name: 'one', input: ['a'] });
  await ops.postTestCase('s1', { id: 't1', name: 'one', input: ['a'], status: 'PASSED' });

  const body = { name: 'one', input: ['a'], output: [] };
  assert.deepEqual(requests, [
    { method: 'POST', url: '/snippets/s1/tests', body },
    { method: 'PUT', url: '/snippets/s1/tests/t1', body },
  ]);
});

test('running a test sends inputs and expected outputs and returns what happened', async () => {
  const result = { status: 'ERROR', outputs: ['a'], errors: [{ message: 'boom', line: 1, column: 2 }] };
  const requests = recordRequests(200, result);

  const actual = await new HttpSnippetOperations().testSnippet('s1', { name: 'x', input: ['a'], output: ['b'] });

  assert.deepEqual(actual, result);
  assert.deepEqual(requests, [
    { method: 'POST', url: '/snippets/s1/tests/run', body: { input: ['a'], output: ['b'] } },
  ]);
});

test('running a snippet sends every input so far and says when it waits for another', async () => {
  const result = { outputs: ['Hola'], errors: [], waitingForInput: true, inputPrompt: '' };
  const requests = recordRequests(200, result);

  const actual = await new HttpSnippetOperations().runSnippet('s1', ['a', 'b']);

  assert.deepEqual(actual, result);
  assert.deepEqual(requests, [
    { method: 'POST', url: '/snippets/s1/executions', body: { inputs: ['a', 'b'] } },
  ]);
});

test('a snippet that cannot be run fails instead of showing an empty output', async () => {
  recordRequests(404, { error: 'Snippet not found' });
  await assert.rejects(() => new HttpSnippetOperations().runSnippet('s1', []), HttpError);

  recordRequests(200, { unexpected: true });
  await assert.rejects(() => new HttpSnippetOperations().runSnippet('s1', []), /Unexpected response/);

  recordRequests(200, { outputs: [], waitingForInput: false });
  await assert.rejects(() => new HttpSnippetOperations().runSnippet('s1', []), /Unexpected response/);
});

test('a test that cannot be listed, saved, removed or run fails instead of pretending', async () => {
  recordRequests(403, { error: 'Solo el owner puede modificar los tests del snippet' });
  const ops = new HttpSnippetOperations();

  await assert.rejects(() => ops.getTestCases('s1'), HttpError);
  await assert.rejects(() => ops.postTestCase('s1', { name: 'one' }), /Solo el owner/);
  await assert.rejects(() => ops.removeTestCase('s1', 't1'), HttpError);
  await assert.rejects(() => ops.testSnippet('s1', {}), HttpError);
});

test('downloading asks for the chosen version with the token and keeps the server file name', async () => {
  setTokenProvider(async () => 'reader-token');
  let requestUrl = '';
  let userHeader = '';
  globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    requestUrl = String(url);
    userHeader = (init?.headers as Record<string, string>)['Authorization'];
    return new Response('println(1);', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain;charset=UTF-8',
        'Content-Disposition': 'attachment; filename="ano.formatted.ps"; filename*=UTF-8\'\'a%C3%B1o.formatted.ps',
      },
    });
  };

  const file = await new HttpSnippetOperations().downloadSnippet('s1', 'FORMATTED');

  assert.equal(requestUrl, '/snippets/s1/download?version=FORMATTED');
  assert.equal(userHeader, 'Bearer reader-token');
  assert.equal(file.fileName, 'año.formatted.ps');
  assert.equal(await file.content.text(), 'println(1);');
});

test('a download the backend rejects fails with its reason', async () => {
  recordRequests(422, { error: 'El snippet no es valido', errors: [{ message: 'Expected ;', line: 2, column: 11 }] });

  await assert.rejects(
    () => new HttpSnippetOperations().downloadSnippet('s1', 'FORMATTED'),
    /Expected ; \(line 2, col 11\)/
  );
});

test('sharing posts the other user and the shared ids come from the shared list', async () => {
  const shareRequests = recordRequests(200, { id: 's1', name: 'one', language: 'printscript', content: '' });
  const ops = new HttpSnippetOperations();

  await ops.shareSnippet('s1', 'auth0|friend');

  assert.deepEqual(shareRequests, [
    { method: 'POST', url: '/snippets/s1/share', body: { userId: 'auth0|friend' } },
  ]);

  const listRequests = recordRequests(200, [{ id: 's2', name: 'two', language: 'printscript' }]);

  assert.deepEqual(await ops.getSharedSnippetIds(), ['s2']);
  assert.equal(listRequests[0].url, '/snippets?relation=SHARED');
});

test('a rejected share or user search fails instead of pretending', async () => {
  recordRequests(400, { error: "El usuario 'x' no existe" });
  const ops = new HttpSnippetOperations();

  await assert.rejects(() => ops.shareSnippet('s1', 'x'), /no existe/);
  await assert.rejects(() => ops.getUserFriends(), HttpError);
});
