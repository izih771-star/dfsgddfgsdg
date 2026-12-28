import { Contract, GameState } from './types';
import { LOCAL_IP } from './world';

export function syncContracts(state: GameState): GameState {
  let changed = false;
  const completedIds = new Set(
    state.contracts
      .filter((c) => c.status === 'completed' || c.status === 'claimed')
      .map((c) => c.id)
  );

  const nextContracts: Contract[] = state.contracts.map((contract) => {
    let status = contract.status;
    if (
      status === 'locked' &&
      contract.unlockAfterContractId &&
      completedIds.has(contract.unlockAfterContractId)
    ) {
      status = 'available';
      changed = true;
    }

    const nextObjectives = contract.objectives.map((obj) => {
      if (obj.completed) return obj;
      const host = state.hosts[obj.targetHostIp];
      let done = false;
      if (obj.type === 'scan' && host?.scanned) done = true;
      if (obj.type === 'compromise' && host?.compromised) {
        if (contract.id === 'c-akvilia') {
          done = host.accessObtained === 'root';
        } else {
          done = true;
        }
      }
      if (obj.type === 'loot' && obj.lootId && state.lootCollected.includes(obj.lootId)) {
        done = true;
      }
      if (obj.type === 'wipe_logs' && host?.logsWiped) {
        done = true;
      }
      if (obj.type === 'decipher' && obj.hash && state.crackedHashes.includes(obj.hash)) {
        done = true;
      }
      if (done) {
        changed = true;
        return { ...obj, completed: true };
      }
      return obj;
    });

    const allDone = nextObjectives.every((o) => o.completed);
    if (allDone && (status === 'active' || status === 'available')) {
      status = 'completed';
      changed = true;
    }

    if (status !== contract.status || nextObjectives !== contract.objectives) {
      return { ...contract, status, objectives: nextObjectives };
    }
    return contract;
  });

  if (!changed) return state;

  let nextState: GameState = { ...state, contracts: nextContracts };

  // Also check victory condition: dossier_sletar.pdf collected!
  if (
    nextState.lootCollected.includes('dossier_sletar.pdf') &&
    nextState.mode === 'playing'
  ) {
    const best =
      nextState.bestTimeSec === null
        ? Math.round(nextState.elapsedSec)
        : Math.min(nextState.bestTimeSec, Math.round(nextState.elapsedSec));
    nextState = {
      ...nextState,
      mode: 'gameover',
      endReason: 'victory',
      bestTimeSec: best,
      traceActive: false,
      tracePercent: 0,
    };
  }

  return nextState;
}

export function claimContractReward(
  state: GameState,
  contractId: string
): { ok: true; nextState: GameState; credits: number; rep: number } | { ok: false; error: string } {
  const contract = state.contracts.find((c) => c.id === contractId);
  if (!contract) return { ok: false, error: 'Контракт не найден' };
  if (contract.status === 'claimed') {
    return { ok: false, error: 'Награда уже получена' };
  }
  if (contract.status !== 'completed') {
    return { ok: false, error: 'Выполните все цели контракта' };
  }

  const nextContracts = state.contracts.map((c) =>
    c.id === contractId ? { ...c, status: 'claimed' as const } : c
  );

  let nextState: GameState = {
    ...state,
    credits: state.credits + contract.rewardCredits,
    reputation: state.reputation + contract.rewardRep,
    contracts: nextContracts,
  };

  nextState = syncContracts(nextState);
  return {
    ok: true,
    nextState,
    credits: contract.rewardCredits,
    rep: contract.rewardRep,
  };
}

export function activateContract(state: GameState, contractId: string): GameState {
  const contract = state.contracts.find((c) => c.id === contractId);
  if (!contract || contract.status !== 'available') return state;

  const targetHost = state.hosts[contract.targetIp];
  const nextHosts = targetHost
    ? {
        ...state.hosts,
        [contract.targetIp]: { ...targetHost, discovered: true },
      }
    : state.hosts;

  return {
    ...state,
    hosts: nextHosts,
    contracts: state.contracts.map((c) =>
      c.id === contractId ? { ...c, status: 'active' } : c
    ),
  };
}

export function buyStoreItem(
  state: GameState,
  itemId: string
): { ok: true; nextState: GameState; itemName: string } | { ok: false; error: string } {
  const item = state.store.find((s) => s.id === itemId);
  if (!item) return { ok: false, error: 'Товар не найден' };
  if (item.purchased) return { ok: false, error: 'Уже куплено' };
  if (item.requiresItemId) {
    const req = state.store.find((s) => s.id === item.requiresItemId);
    if (req && !req.purchased) {
      return { ok: false, error: `Сначала требуется: ${req.name}` };
    }
  }
  if (state.credits < item.cost) {
    return { ok: false, error: `Недостаточно кредитов (нужно ${item.cost} ₵)` };
  }

  let exploitLevel = state.exploitLevel;
  let cipherLevel = state.cipherLevel;
  let stealthFactor = state.stealthFactor;
  let autoWiperUnlocked = state.autoWiperUnlocked;

  if (item.category === 'exploit') exploitLevel = Math.max(exploitLevel, item.level);
  if (item.category === 'cipher') cipherLevel = Math.max(cipherLevel, item.level);
  if (item.category === 'stealth') {
    stealthFactor = item.level >= 2 ? 0.35 : 0.55;
  }
  if (item.category === 'wiper') autoWiperUnlocked = true;

  return {
    ok: true,
    itemName: item.name,
    nextState: {
      ...state,
      credits: state.credits - item.cost,
      exploitLevel,
      cipherLevel,
      stealthFactor,
      autoWiperUnlocked,
      store: state.store.map((s) =>
        s.id === itemId ? { ...s, purchased: true } : s
      ),
    },
  };
}

export function stepSimulationTick(state: GameState, dtSec: number): GameState {
  if (state.mode !== 'playing') return state;
  const clamped = Math.min(Math.max(dtSec, 0), 0.5);
  const nextElapsed = state.elapsedSec + clamped;

  const host = state.hosts[state.currentHostIp];
  const isRemoteMonitored =
    host && !host.isLocal && host.traceRatePerSec > 0;

  if (!isRemoteMonitored) {
    const cooled = Math.max(0, state.tracePercent - clamped * 14);
    if (cooled === state.tracePercent && !state.traceActive) {
      return { ...state, elapsedSec: nextElapsed };
    }
    return {
      ...state,
      elapsedSec: nextElapsed,
      tracePercent: cooled,
      traceActive: false,
    };
  }

  const rate = host.traceRatePerSec * state.stealthFactor;
  const nextTrace = Math.min(100, state.tracePercent + rate * clamped);

  if (nextTrace >= 100) {
    return {
      ...state,
      elapsedSec: nextElapsed,
      tracePercent: 100,
      traceActive: false,
      currentHostIp: LOCAL_IP,
      currentUser: 'sletar',
      currentAccess: 'root',
      cwd: '/home/sletar',
      mode: 'gameover',
      endReason: 'traced',
      timesCaught: state.timesCaught + 1,
    };
  }

  return {
    ...state,
    elapsedSec: nextElapsed,
    tracePercent: nextTrace,
    traceActive: true,
  };
}

export function getRankLabel(reputation: number): string {
  if (reputation >= 160) return 'Призрак сети';
  if (reputation >= 90) return 'Старший исследователь';
  if (reputation >= 45) return 'Независимый аудитор';
  if (reputation >= 15) return 'Полевой оператор';
  return 'Новичок в тени';
}
