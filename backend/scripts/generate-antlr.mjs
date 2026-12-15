/** Regenerate the approved TaskLang JavaScript artifacts (docs/DSL_SPEC.md). */
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const grammarDirectory = fileURLToPath(new URL('../src/dsl/grammar/', import.meta.url));
const outputDirectory = fileURLToPath(new URL('../src/dsl/generated/', import.meta.url));
const toolVersion = '4.9.2';
const artifactNames = [
  'TaskDSL.interp',
  'TaskDSL.tokens',
  'TaskDSLLexer.interp',
  'TaskDSLLexer.js',
  'TaskDSLLexer.tokens',
  'TaskDSLParser.js',
  'TaskDSLVisitor.js',
];

function runAntlr(jar, args = []) {
  const run = spawnSync('java', ['-jar', jar, ...args], {
    cwd: grammarDirectory,
    encoding: 'utf8',
  });
  if (run.error) throw run.error;
  if (run.status !== 0) {
    throw new Error('ANTLR exited with ' + (run.status ?? run.signal) + '\n' + run.stdout + run.stderr);
  }
  if (run.stderr) process.stderr.write(run.stderr);
  return run.stdout;
}

const jarPath = process.env.ANTLR_JAR;
if (!jarPath) throw new Error('Set ANTLR_JAR to the path of the ANTLR 4.9.2 complete JAR');
const jar = resolve(jarPath);
const banner = runAntlr(jar);
const version = /^ANTLR Parser Generator\s+Version (\S+)$/m.exec(banner)?.[1];
if (version !== toolVersion) {
  throw new Error('Expected ANTLR ' + toolVersion + ', found ' + (version ?? 'an unknown version'));
}
console.log(banner.split(/\r?\n/, 1)[0]);

const scratchRoot = realpathSync(tmpdir());
const scratchDirectory = mkdtempSync(join(scratchRoot, 'todopp-antlr-'));
try {
  // Using the grammar's basename keeps machine-specific paths out of headers.
  const output = runAntlr(jar, [
    '-Dlanguage=JavaScript', '-visitor', '-no-listener', '-o', scratchDirectory, 'TaskDSL.g4',
  ]);
  if (output) process.stdout.write(output);

  const actualNames = readdirSync(scratchDirectory).sort();
  if (actualNames.join('\n') !== artifactNames.join('\n')) {
    throw new Error('Unexpected ANTLR artifacts: ' + actualNames.join(', '));
  }
  mkdirSync(outputDirectory, { recursive: true });
  for (const name of artifactNames) {
    // Canonicalize text line endings so Windows and Linux produce the same bytes.
    const content = readFileSync(join(scratchDirectory, name), 'utf8').replace(/\r\n/g, '\n');
    writeFileSync(join(outputDirectory, name), content, 'utf8');
  }
  console.log('Generated ' + artifactNames.length + ' TaskLang artifacts');
} finally {
  if (dirname(realpathSync(scratchDirectory)) === scratchRoot) {
    rmSync(scratchDirectory, { recursive: true });
  }
}
