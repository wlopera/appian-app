const SUCCESS = {
  spokenSummary: 'Se crea una interfaz con variables locales.',
  codeOutput: 'a!localVariables(local!x: 1, a!textField(value: local!x))',
};

function buildForm({ prompt, autoTxtManual, autoTxtFile, imageFile }) {
  const form = new FormData();
  if (prompt !== undefined) form.set('prompt', prompt);
  if (autoTxtManual !== undefined) form.set('autoTxtManual', String(autoTxtManual));
  if (autoTxtFile) {
    form.set('autoTxtFile', new Blob([autoTxtFile.content], { type: autoTxtFile.mimetype }), autoTxtFile.filename);
  }
  if (imageFile) {
    form.set('imageFile', new Blob([imageFile.content], { type: imageFile.mimetype }), imageFile.filename);
  }
  return form;
}

function postProcess(baseUrl, payload) {
  return fetch(`${baseUrl}/api/process`, { method: 'POST', body: buildForm(payload) });
}

function makeAiService(result) {
  let calls = 0;
  return {
    generate: async () => {
      calls += 1;
      if (result instanceof Error) throw result;
      return result;
    },
    getCalls: () => calls,
  };
}

module.exports = { SUCCESS, buildForm, postProcess, makeAiService };
