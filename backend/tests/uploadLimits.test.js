const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess, makeAiService } = require('./helpers/processForm');

async function expectInvalidRequest(options) {
  const aiService = makeAiService(SUCCESS);
  const fixture = createFixture({ aiService });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, options);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'invalid_request');
    assert.equal(aiService.getCalls(), 0);
  } finally {
    await server.close();
    fixture.cleanup();
  }
}

test('Multer rechaza archivos que superan maxFileBytes antes de invocar IA', async () => {
  const fixture = createFixture();
  const { maxFileBytes } = fixture.configModule.getUploadsConfig();
  fixture.cleanup();
  await expectInvalidRequest({
    prompt: 'Diagnostica la imagen',
    imageFile: {
      content: 'x'.repeat(maxFileBytes + 1),
      mimetype: 'image/png',
      filename: 'grande.png',
    },
  });
});

test('Multer rechaza prompts que superan maxTextBytes', async () => {
  const fixture = createFixture();
  const { maxTextBytes } = fixture.configModule.getUploadsConfig();
  fixture.cleanup();
  await expectInvalidRequest({ prompt: 'a'.repeat(maxTextBytes + 1) });
});

test('Multer rechaza campos de archivo inesperados', async () => {
  const fixture = createFixture();
  const { maxFiles } = fixture.configModule.getUploadsConfig();
  fixture.cleanup();
  const form = new FormData();
  form.set('prompt', 'Revisa');
  for (let i = 0; i <= maxFiles; i += 1) {
    form.append('extraFile', new Blob(['x'], { type: 'text/plain' }), `extra${i}.txt`);
  }
  const aiService = makeAiService(SUCCESS);
  const created = createFixture({ aiService });
  const server = await startServer(created.app);
  try {
    const response = await fetch(`${server.baseUrl}/api/process`, { method: 'POST', body: form });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'invalid_request');
    assert.equal(aiService.getCalls(), 0);
  } finally {
    await server.close();
    created.cleanup();
  }
});

test('rechaza adjunto de texto con MIME no permitido', async () => {
  await expectInvalidRequest({
    prompt: 'Revisa',
    autoTxtFile: { content: 'x', mimetype: 'application/pdf', filename: 'doc.pdf' },
  });
});
