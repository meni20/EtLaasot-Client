import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/features/parent-admission/password-flow.ts', import.meta.url), 'utf8');
async function enabled(url, flags) {
  const { outputText: code } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const isolated = `const admissionUrl=()=>${JSON.stringify(url)}; const createApplicantClient=()=>{throw Error('No API calls expected')};\n` +
    code.replace(/import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?/g, '').replaceAll('import.meta.env', JSON.stringify(flags));
  const module = await import('data:text/javascript;base64,' + Buffer.from(isolated).toString('base64'));
  return module.passwordFlowEnabled();
}
const production = {
  VITE_APPLICANT_PASSWORD_AUTH_ENABLED: 'true', VITE_APPLICANT_REGISTRATION_ENABLED: 'true', VITE_ID_FIRST_LOGIN_ENABLED: 'true',
  VITE_PARENT_REGISTRATION_ENVIRONMENT: 'production', VITE_BRAND_THEME: 'production',
};
test('Production password flow remains enabled with its Production API and flags', async () => {
  assert.equal(await enabled('https://etlaasot-server-main-main.up.railway.app', production), true);
});
test('disabled password feature and missing API remain closed', async () => {
  assert.equal(await enabled('https://etlaasot-server-main-main.up.railway.app', { ...production, VITE_APPLICANT_PASSWORD_AUTH_ENABLED: 'false' }), false);
  assert.equal(await enabled('', production), false);
});
