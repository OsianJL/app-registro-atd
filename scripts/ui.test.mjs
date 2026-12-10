import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const dialogNames = new Set(['alert', 'confirm', 'prompt']);
const browserGlobals = new Set(['window', 'globalThis']);

function nativeDialogName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (!ts.isPropertyAccessExpression(expression) && !ts.isElementAccessExpression(expression)) return;
  if (!ts.isIdentifier(expression.expression) || !browserGlobals.has(expression.expression.text)) return;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  if (ts.isStringLiteral(expression.argumentExpression)) return expression.argumentExpression.text;
}

test('la interfaz usa componentes de confirmación en lugar de las ventanas del navegador', () => {
  const calls = [];
  for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
    const filename = join(entry.parentPath, entry.name);
    const file = ts.createSourceFile(filename, readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true);

    function visit(node) {
      if (ts.isCallExpression(node) && dialogNames.has(nativeDialogName(node.expression))) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        calls.push(`${filename}:${line + 1}`);
      }
      ts.forEachChild(node, visit);
    }

    visit(file);
  }

  assert.deepEqual(calls, []);
});
