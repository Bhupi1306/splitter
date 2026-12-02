import { DatabaseSync } from 'node:sqlite';
import { ensureRequiredColumns } from '@/database/db';
import migrations from '@/database/migrations';
import {
  loadPersistedAppData,
  persistAddExpense,
  persistCreateGroup,
  persistDeleteExpense,
  persistDeleteGroup,
  persistDeleteSettlement,
  persistRecordSettlement,
  persistUpdateExpense,
  persistUpdateMember,
} from '@/database/storageService';

function createSqliteAdapter() {
  const rawDb = new DatabaseSync(':memory:');
  rawDb.exec('PRAGMA foreign_keys = ON;');

  return {
    rawDb,
    async execAsync(sql) {
      rawDb.exec(sql);
    },
    async runAsync(sql, params = []) {
      const stmt = rawDb.prepare(sql);
      return stmt.run(...params);
    },
    async getAllAsync(sql, params = []) {
      const stmt = rawDb.prepare(sql);
      return stmt.all(...params);
    },
    async getFirstAsync(sql, params = []) {
      const stmt = rawDb.prepare(sql);
      return stmt.get(...params) ?? null;
    },
    async withTransactionAsync(fn) {
      rawDb.exec('BEGIN');
      try {
        await fn();
        rawDb.exec('COMMIT');
      } catch (err) {
        rawDb.exec('ROLLBACK');
        throw err;
      }
    },
    close() {
      rawDb.close();
    },
  };
}

async function applyMigrations(db, maxVersion = Infinity) {
  for (const migration of migrations) {
    if (migration.version > maxVersion) continue;
    const statements = migration.sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await db.execAsync(`${statement};`);
    }
  }
}

describe('SQLite persistence and hydration', () => {
  let db;

  beforeEach(async () => {
    db = createSqliteAdapter();
    await applyMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  test('persists groups, expenses, and settlements across reopen (rehydration)', async () => {
    const group = {
      id: 'grp-test-1',
      name: 'Trip',
      description: 'Weekend trip',
      members: [
        { id: 'mem-1', name: 'You', balance: 0, isCurrentUser: true },
        { id: 'mem-2', name: 'Aarav', balance: 0 },
      ],
    };

    await persistCreateGroup(db, group);

    const expense = {
      id: 'exp-test-1',
      groupId: 'grp-test-1',
      title: 'Hotel',
      description: '2 nights',
      amount: 10000,
      paidByMemberId: 'mem-1',
      splitType: 'equal',
      date: '2026-12-01',
      splits: [
        { memberId: 'mem-1', amount: 5000 },
        { memberId: 'mem-2', amount: 5000 },
      ],
    };

    await persistAddExpense(db, expense);

    // Reopen app: hydrate from SQLite
    const firstLoad = await loadPersistedAppData(db);
    expect(firstLoad.groups).toHaveLength(1);
    const loadedGroup = firstLoad.groups[0];
    expect(loadedGroup.expenses).toHaveLength(1);
    expect(loadedGroup.expenses[0].amount).toBe(10000);
    expect(loadedGroup.expenses[0].direction).toBe('owed');

    const you = loadedGroup.members.find((m) => m.id === 'mem-1');
    const aarav = loadedGroup.members.find((m) => m.id === 'mem-2');
    expect(you.balance).toBe(5000);
    expect(aarav.balance).toBe(-5000);

    // Partial settlement
    await persistRecordSettlement(db, {
      id: 'stl-test-1',
      groupId: 'grp-test-1',
      fromMemberId: 'mem-2',
      toMemberId: 'mem-1',
      amount: 2000,
      date: '2026-12-02',
      notes: 'Partial',
    });

    const secondLoad = await loadPersistedAppData(db);
    const groupAfterSettle = secondLoad.groups[0];
    expect(groupAfterSettle.settlements).toHaveLength(1);
    expect(groupAfterSettle.members.find((m) => m.id === 'mem-1').balance).toBe(3000);
    expect(groupAfterSettle.members.find((m) => m.id === 'mem-2').balance).toBe(-3000);

    // Update expense, member, and delete settlement/expense/group
    await persistUpdateExpense(db, {
      ...expense,
      amount: 12000,
      splits: [
        { memberId: 'mem-1', amount: 6000 },
        { memberId: 'mem-2', amount: 6000 },
      ],
    });
    await persistUpdateMember(db, 'mem-2', 'Aarav K');
    await persistDeleteSettlement(db, 'stl-test-1');

    const thirdLoad = await loadPersistedAppData(db);
    expect(thirdLoad.groups[0].settlements).toHaveLength(0);
    expect(thirdLoad.groups[0].members.find((m) => m.id === 'mem-2').name).toBe('Aarav K');
    expect(thirdLoad.groups[0].members.find((m) => m.id === 'mem-1').balance).toBe(6000);

    await persistDeleteExpense(db, 'exp-test-1');
    await persistDeleteGroup(db, 'grp-test-1');

    const fourthLoad = await loadPersistedAppData(db);
    expect(fourthLoad.groups).toHaveLength(0);
  });

  test('upgrades existing v3 database to v4 cleanly', async () => {
    const v3Db = createSqliteAdapter();
    try {
      await applyMigrations(v3Db, 3);
      // Now apply v4
      const v4 = migrations.find((m) => m.version === 4);
      const statements = v4.sql
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const statement of statements) {
        await v3Db.execAsync(`${statement};`);
      }

      await persistCreateGroup(v3Db, {
        id: 'grp-v3',
        name: 'Migrated',
        description: '',
        members: [{ id: 'm1', name: 'You', isCurrentUser: true }],
      });
      await persistAddExpense(v3Db, {
        id: 'exp-v3',
        groupId: 'grp-v3',
        title: 'Coffee',
        amount: 500,
        paidByMemberId: 'm1',
        splitType: 'equal',
        date: '2026-12-02',
        splits: [{ memberId: 'm1', amount: 500 }],
      });

      const loaded = await loadPersistedAppData(v3Db);
      expect(loaded.groups[0].expenses).toHaveLength(1);
    } finally {
      v3Db.close();
    }
  });

  test('ensureRequiredColumns repairs missing columns even if v4 migration was skipped', async () => {
    const staleDb = createSqliteAdapter();
    try {
      await applyMigrations(staleDb, 3);
      await ensureRequiredColumns(staleDb);
      // Calling a second time should be a no-op
      await ensureRequiredColumns(staleDb);

      await persistCreateGroup(staleDb, {
        id: 'grp-stale',
        name: 'Stale',
        description: '',
        members: [{ id: 'm1', name: 'You', isCurrentUser: true }],
      });
      await persistAddExpense(staleDb, {
        id: 'exp-stale',
        groupId: 'grp-stale',
        title: 'Lunch',
        amount: 800,
        paidByMemberId: 'm1',
        splitType: 'equal',
        date: '2026-12-02',
        splits: [{ memberId: 'm1', amount: 800 }],
      });

      const loaded = await loadPersistedAppData(staleDb);
      expect(loaded.groups[0].expenses).toHaveLength(1);
    } finally {
      staleDb.close();
    }
  });
});
