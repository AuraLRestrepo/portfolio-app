// Ejecuta la verificación completa varias veces seguidas: build + pruebas de la API + pruebas de navegador.
//   npm run verify            (5 rondas)
//   VERIFY_ROUNDS=3 npm run verify
import { spawnSync } from 'node:child_process';

const rounds = Number(process.env.VERIFY_ROUNDS) || 5;
const run = (label, command, args) => {
  const result = spawnSync(command, args, { encoding: 'utf8', env: process.env, shell: process.platform === 'win32' });
  const output = (result.stdout || '') + (result.stderr || '');
  const summary = output.split('\n').filter((l) => /^# (tests|pass|fail)|pruebas de navegador|FALLÓ|built in/.test(l)).join(' | ');
  console.log(`  ${result.status === 0 ? 'ok   ' : 'FALLÓ'} ${label}${summary ? ' — ' + summary : ''}`);
  if (result.status !== 0) console.log(output.split('\n').slice(-30).join('\n'));
  return result.status === 0;
};

let allGood = true;
for (let round = 1; round <= rounds; round++) {
  console.log(`\nRonda ${round} de ${rounds}`);
  const ok = [
    run('compilar sitio', 'npx', ['vite', 'build']),
    run('pruebas de la API', 'node', ['--test', 'tests/api.test.js']),
    run('pruebas de navegador', 'node', ['tests/e2e.js']),
  ].every(Boolean);
  allGood &&= ok;
}
console.log(allGood ? `\nLas ${rounds} rondas pasaron sin fallos.` : '\nHubo fallos: revisa arriba.');
process.exit(allGood ? 0 : 1);
