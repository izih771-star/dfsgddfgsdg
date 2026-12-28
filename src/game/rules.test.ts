import test from 'node:test';
import assert from 'node:assert/strict';
import { autocompleteInput, executeCommand } from './commands';
import { listDirEntries, normalizePath, resolvePath } from './fs';
import { buyStoreItem, claimContractReward, stepSimulationTick } from './progression';
import { createInitialGameState } from './world';

test('path resolution handles relative, parent, and home paths', () => {
  assert.equal(normalizePath('/home/sletar/../sletar/./loot'), '/home/sletar/loot');
  assert.equal(resolvePath('/home/sletar', '~/tools'), '/home/sletar/tools');
  assert.equal(resolvePath('/srv/reports', '../etc'), '/srv/etc');
  assert.equal(resolvePath('/var/log', '/'), '/');
});

test('full Tier 1 contract flow: nmap -> scan -> exploit -> ssh -> scp -> rmlog -> claim', () => {
  let state = createInitialGameState('playing');
  const startCredits = state.credits;

  state = executeCommand(state, 'nmap 192.168.10.24').nextState;
  assert.equal(state.hosts['192.168.10.24'].scanned, true);
  // Revealing neighbor discovers medika-bio
  assert.equal(state.hosts['10.90.8.15'].discovered, true);

  state = executeCommand(state, 'scan 192.168.10.24').nextState;
  assert.equal(state.hosts['192.168.10.24'].vulnScanned, true);

  state = executeCommand(state, 'exploit 192.168.10.24 21').nextState;
  assert.equal(
    state.discoveredCreds.some(
      (c) => c.hostIp === '192.168.10.24' && c.username === 'operator'
    ),
    true
  );

  state = executeCommand(state, 'ssh operator@192.168.10.24').nextState;
  assert.equal(state.currentHostIp, '192.168.10.24');
  assert.equal(state.currentUser, 'operator');

  state = executeCommand(state, 'cd /srv/reports').nextState;
  assert.equal(state.cwd, '/srv/reports');

  state = executeCommand(state, 'scp payroll_q4.csv').nextState;
  assert.equal(state.lootCollected.includes('payroll_q4.csv'), true);

  // Confirm loot exists in local filesystem
  const localLoot = listDirEntries(
    state.hosts['10.42.0.1'].fs,
    '/home/sletar/loot',
    'root'
  );
  assert.equal(localLoot.ok, true);
  if (localLoot.ok) {
    assert.equal(localLoot.entries.some((e) => e.name === 'payroll_q4.csv'), true);
  }

  state = executeCommand(state, 'rmlog').nextState;
  assert.equal(state.hosts['192.168.10.24'].logsWiped, true);

  const severContract = state.contracts.find((c) => c.id === 'c-sever');
  assert.equal(severContract?.status, 'completed');

  const claimRes = claimContractReward(state, 'c-sever');
  assert.equal(claimRes.ok, true);
  if (claimRes.ok) {
    assert.equal(claimRes.nextState.credits, startCredits + 650);
    // Unlocking MedikaBio contract after claiming/completing Sever
    const medika = claimRes.nextState.contracts.find((c) => c.id === 'c-medika');
    assert.equal(medika?.status, 'available');
  }
});

test('decipher cracks low-tier hash and blocks high-tier hash without upgrade', () => {
  let state = createInitialGameState('playing');
  state = executeCommand(state, 'decipher sha1:7e3c91').nextState;
  assert.equal(state.crackedHashes.includes('sha1:7e3c91'), true);
  assert.equal(
    state.discoveredCreds.some((c) => c.username === 'auditor' && c.password === 'ledger2026'),
    true
  );

  // High-tier hash requires CipherBreaker Pro
  const blocked = executeCommand(state, 'decipher sha256:4c8d1f').nextState;
  assert.equal(blocked.crackedHashes.includes('sha256:4c8d1f'), false);
});

test('store upgrades unlock Tier 4 exploit and victory triggers on dossier_sletar.pdf', () => {
  let state = createInitialGameState('playing');
  state = { ...state, credits: 5000 };

  const buy1 = buyStoreItem(state, 'exploit-v1');
  assert.equal(buy1.ok, true);
  if (!buy1.ok) return;
  state = buy1.nextState;

  // Trying exploit-v2 directly works now that v1 is purchased
  const buy2 = buyStoreItem(state, 'exploit-v2');
  assert.equal(buy2.ok, true);
  if (!buy2.ok) return;
  state = buy2.nextState;
  assert.equal(state.exploitLevel, 2);

  state = executeCommand(state, 'exploit 203.0.113.77 443').nextState;
  state = executeCommand(state, 'ssh secroot@203.0.113.77').nextState;
  assert.equal(state.currentAccess, 'root');

  state = executeCommand(state, 'scp /core/dossier_sletar.pdf').nextState;
  assert.equal(state.mode, 'gameover');
  assert.equal(state.endReason, 'victory');
});

test('active IDS trace escalates on monitored host and triggers traced defeat at 100%', () => {
  let state = createInitialGameState('playing');
  state = executeCommand(state, 'decipher sha1:7e3c91').nextState;
  state = executeCommand(state, 'ssh auditor@172.16.44.10').nextState;
  assert.equal(state.traceActive, true);

  for (let i = 0; i < 300; i++) {
    state = stepSimulationTick(state, 0.5);
    if (state.mode === 'gameover') break;
  }
  assert.equal(state.mode, 'gameover');
  assert.equal(state.endReason, 'traced');
  assert.equal(state.timesCaught, 1);
  assert.equal(state.currentHostIp, '10.42.0.1');
});

test('autocomplete completes commands and discovered host IPs', () => {
  const state = createInitialGameState('playing');
  assert.equal(autocompleteInput(state, 'nm'), 'nmap ');
  assert.equal(autocompleteInput(state, 'nmap 192.'), 'nmap 192.168.10.24');
});
