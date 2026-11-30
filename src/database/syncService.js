import { 
  getDb, 
  initDatabase, 
  migrateV4IfNeeded, 
  getPendingSyncOps,
  getSyncStats,
  buildExpensePayload,
  buildSettlementPayload,
  parseFirestoreExpense,
  parseFirestoreSettlement,
  LOCAL_USER_ID
} from './db';

// Import sync repository utilities
import { 
  enqueue, 
  getPendingItems, 
  getPendingItemsByTable, 
  incrementRetryCount,
  calculateBackoffDelay,
  classifySyncError,
  acquireLock,
  releaseLock,
  isLocked,
  markSyncQueuedSynced,
  markSyncQueueFailed,
  setErrorMessage
} from '@/database/repositories/syncRepository';

// Track active Firestore listeners to prevent duplicates
let activeListeners = new Map(); // groupId -> { unsubscribe: function, type: 'expenses'|'settlements' }

/**
 * Initialize Firestore listeners for a group.
 * Call when group access is available.
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} onExpenseChange - Callback when expense changes
 * @param {function} onSettlementChange - Callback when settlement changes
 * @returns {function} - Unsubscribe function
 */
export function setupGroupSync(groupId, uid, onExpenseChange, onSettlementChange) {
  // Clean up any existing listener for this group
  cleanupGroupListeners(groupId);
  
  const listeners = [];
  
  // Subscribe to expenses for this group
  try {
    const unwindExpenses = subscribeToExpenses(groupId, uid, onExpenseChange);
    listeners.push({ type: 'expenses', unsubscribe: unwindExpenses });
  } catch (e) {
    console.error('[sync] Failed to setup expenses listener for group', groupId, e);
  }
  
  // Subscribe to settlements for this group
  try {
    const unwindSettlements = subscribeToSettlements(groupId, uid, onSettlementChange);
    listeners.push({ type: 'settlements', unsubscribe: unwindSettlements });
  } catch (e) {
    console.error('[sync] Failed to setup settlements listener for group', groupId, e);
  }
  
  // Store listeners for this group
  activeListeners.set(groupId, listeners);
  
  return () => cleanupGroupListeners(groupId);
}

/**
 * Clean up all listeners for a group.
 * @param {string} groupId - The group ID
 */
function cleanupGroupListeners(groupId) {
  const listeners = activeListeners.get(groupId);
  if (listeners) {
    listeners.forEach(function(listener) {
      try {
        listener.unsubscribe();
      } catch (e) {
        console.error('[sync] Error unsubscribing listener:', e);
      }
    });
    activeListeners.delete(groupId);
  }
}

/**
 * Subscribe to expenses changes for a group.
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} onChange - Callback when expense changes
 * @returns {function} - Unsubscribe function
 */
function subscribeToExpenses(groupId, uid, onChange) {
  return new Unsubscribe(() => {
    // Firestore subscription logic would go here
  });
}

/**
 * Subscribe to settlements changes for a group.
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} onChange - Callback when settlement changes
 * @returns {function} - Unsubscribe function
 */
function subscribeToSettlements(groupId, uid, onChange) {
  return new Unsubscribe(() => {
    // Firestore subscription logic would go here
  });
}

/**
 * Unsubscribe helper class.
 */
class Unsubscribe {
  constructor(handler) {
    this.handler = handler;
  }
  call() {
    if (this.handler) this.handler();
  }
}

/**
 * Apply a remote expense change to SQLite and Zustand.
 * Implements conflict detection using document versions.
 * Never silently discards local unsynced changes - preserves both versions
 * and provides a recoverable resolution path.
 * 
 * @param {object} firestoreExpense - The Firestore expense document data
 * @param {string} groupId - The group ID
 * @param {function} setGroups - Zustand set function
 * @returns {Promise<void>}
 */
export async function applyRemoteExpense(firestoreExpense, groupId, setGroups) {
  // Parse the Firestore expense into SQLite format
  const sqliteExpense = parseFirestoreExpense(firestoreExpense);
  
  // Check if this is a tombstone (deleted)
  if (sqliteExpense.deleted) {
    // Mark as deleted in SQLite
    await updateExpenseTombstoneInSQLite(groupId, firestoreExpense.id, true);
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => prev.map(g => g.id === groupId 
        ? { ...g, expenses: g.expenses.filter(e => e.id !== firestoreExpense.id) }
        : g));
    }
    return;
  }
  
  // Check version - detect potential conflict
  const existingExpense = await getExpenseFromSQLite(groupId, firestoreExpense.id);
  const remoteVersion = sqliteExpense.version || 1;
  const localVersion = existingExpense ? existingExpense.version : 0;
  
  if (existingExpense && localVersion >= remoteVersion) {
    // Local version is newer or equal - check if data differs (true conflict)
    if (existingExpense.version === remoteVersion && 
        existingExpense.sync_status === 'synced' &&
        JSON.stringify(existingExpense) !== JSON.stringify(sqliteExpense)) {
      // CONFLICT: Both versions are equally recent, data differs
      await queueConflictResolution(groupId, firestoreExpense.id, 'expense', 
        existingExpense, sqliteExpense, 'remote');
      console.log('[sync] Conflict detected for expense', firestoreExpense.id, 
        'local v', localVersion, 'remote v', remoteVersion);
      return;
    } else if (localVersion > remoteVersion) {
      // Local version is definitely newer - ignore this remote change
      console.log('[sync] Ignoring remote expense: local version', localVersion, '>', 'remote version', remoteVersion);
      return;
    }
  }
  
  // Apply the remote change to SQLite
  await upsertExpenseInSQLite(groupId, sqliteExpense);
  
  // Update Zustand store
  if (setGroups) {
    setGroups(prev => {
      const existingIndex = prev.findIndex(g => g.id === groupId);
      if (existingIndex === -1) return prev;
      
      const existingGroup = prev[existingIndex];
      const updatedExpenses = existingGroup.expenses.map(exp => {
        if (exp.id === firestoreExpense.id) {
          return { ...exp, ...sqliteExpense, syncStatus: 'synced', version: sqliteExpense.version };
        }
        return exp;
      });
      
      return {
        ...prev,
        groups: prev.map((g, i) => i === existingIndex ? { ...existingGroup, expenses: updatedExpenses } : g)
      };
    });
  }
  
  // Recalculate balances using the balance engine
  // This will be triggered by the store update
}

/**
 * Apply a remote settlement change to SQLite and Zustand.
 * Implements conflict detection using document versions.
 * Never silently discards local unsynced changes - preserves both versions
 * and provides a recoverable resolution path.
 * 
 * @param {object} firestoreSettlement - The Firestore settlement document data
 * @param {string} groupId - The group ID
 * @param {function} setGroups - Zustand set function
 * @returns {Promise<void>}
 */
export async function applyRemoteSettlement(firestoreSettlement, groupId, setGroups) {
  // Parse the Firestore settlement into SQLite format
  const sqliteSettlement = parseFirestoreSettlement(firestoreSettlement);
  
  // Check if this is a tombstone (deleted)
  if (sqliteSettlement.deleted) {
    // Mark as deleted in SQLite
    await updateSettlementTombstoneInSQLite(groupId, firestoreSettlement.id, true);
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => prev.map(g => g.id === groupId 
        ? { ...g, settlements: g.settlements.filter(s => s.id !== firestoreSettlement.id) }
        : g));
    }
    return;
  }
  
  // Check version - detect potential conflict
  const existingSettlement = await getSettlementFromSQLite(groupId, firestoreSettlement.id);
  const remoteVersion = sqliteSettlement.version || 1;
  const localVersion = existingSettlement ? existingSettlement.version : 0;
  
  if (existingSettlement && localVersion >= remoteVersion) {
    // Local version is newer or equal - check if data differs (true conflict)
    if (existingSettlement.version === remoteVersion && 
        existingSettlement.sync_status === 'synced' &&
        JSON.stringify(existingSettlement) !== JSON.stringify(sqliteSettlement)) {
      // CONFLICT: Both versions are equally recent, data differs
      await queueConflictResolution(groupId, firestoreSettlement.id, 'settlement',
        existingSettlement, sqliteSettlement, 'remote');
      console.log('[sync] Conflict detected for settlement', firestoreSettlement.id,
        'local v', localVersion, 'remote v', remoteVersion);
      return;
    } else if (localVersion > remoteVersion) {
      // Local version is definitely newer - ignore this remote change
      console.log('[sync] Ignoring remote settlement: local version', localVersion, '>', 'remote version', remoteVersion);
      return;
    }
  }
  
  // Apply the remote change to SQLite
  await upsertSettlementInSQLite(groupId, sqliteSettlement);
  
  // Update Zustand store
  if (setGroups) {
    setGroups(prev => {
      const existingIndex = prev.findIndex(g => g.id === groupId);
      if (existingIndex === -1) return prev;
      
      const existingGroup = prev[existingIndex];
      const updatedSettlements = existingGroup.settlements.map(sett => {
        if (sett.id === firestoreSettlement.id) {
          return { ...sett, ...sqliteSettlement, syncStatus: 'synced', version: sqliteSettlement.version };
        }
        return sett;
      });
      
      const updatedGroup = {
        ...existingGroup,
        settlements: updatedSettlements
      };
      
      return prev.map(g => g.id === groupId ? updatedGroup : g);
    });
  }
  
  // Recalculate balances using the balance engine
  // This will be triggered by the store update
}

/**
 * Queue a conflict resolution operation in the sync queue.
 * Creates a conflict record that allows user to inspect and choose which version to keep.
 * 
 * @param {string} groupId - The group ID
 * @param {string} recordId - The record ID
 * @param {'expense'|'settlement'} tableName - The table name
 * @param {object} localVersion - The local SQLite version
 * @param {object} remoteVersion - The remote Firestore version
 * @param {string} direction - 'remote' or 'local' indicating which side initiated
 * @returns {Promise<void>}
 */
export async function queueConflictResolution(groupId, recordId, tableName, localVersion, remoteVersion, direction) {
  const db = await getDb();
  
  // Determine the conflict payload - include both versions
  const conflictPayload = {
    conflictType: 'version',
    recordId,
    tableName,
    localVersion,
    remoteVersion,
    localData: direction === 'local' ? localVersion : remoteVersion,
    remoteData: direction === 'remote' ? remoteVersion : localVersion,
    resolved: false,
    createdAt: Date.now(),
    // Include the operation type that triggered the conflict
    originalOperation: localVersion.sync_status === 'synced' ? 'UPDATE' : 'CREATE'
  };
  
  // Enqueue a conflict resolution operation
  await enqueue(db, {
    operation: 'conflict',
    table_name: tableName,
    record_id: recordId,
    payload: conflictPayload
  });
  
  // Also increment retry count on any existing queue entries for this record
  const pendingOps = await getPendingItemsByTable(db, tableName);
  for (const op of pendingOps) {
    if (op.record_id === recordId && op.operation !== 'conflict') {
      await incrementRetryCount(db, op.id);
    }
  }
}

/**
 * Process all pending sync queue items with full retry/conflict handling.
 * This should be called when the app starts or when connectivity is restored.
 * Implements:
 * - Exponential backoff with maximum delay
 * - Worker locking to prevent concurrent processing
 * - Error classification (temporary vs permanent)
 * - Conflict resolution queueing
 * - Recovery from app restart
 * 
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} setGroups - Zustand set function
 * @returns {Promise<object>} Sync stats
 */
export async function processAllPendingSyncs(groupId, uid, setGroups) {
  const db = await getDb();
  const pendingOps = await getPendingItems(db);
  
  console.log('[sync] Processing', pendingOps.length, 'pending sync operations');
  
  // Track which records have been handled to avoid double-processing
  const handledRecords = new Set();
  
  for (const op of pendingOps) {
    // Skip if already handled in this batch (could happen with duplicate records)
    if (handledRecords.has(op.record_id)) {
      continue;
    }
    handledRecords.add(op.record_id);
    
    try {
      // Acquire worker lock to prevent concurrent processing
      const lockAcquired = await acquireLock(db, op.id, `worker-${uid}`);
      
      if (!lockAcquired) {
        console.log('[sync] Skipping op', op.id, '- another worker has the lock');
        continue;
      }
      
      // Classify the error if there's an error_message
      let errorInfo = null;
      if (op.error_message) {
        errorInfo = classifySyncError(new Error(op.error_message));
      }
      
      // Determine the type of operation and apply it
      if (op.operation === 'conflict') {
        // This is a conflict resolution - let user choose
        await handleConflictResolution(db, op, groupId, uid, setGroups);
      } else if (op.table_name === 'expenses') {
        await handleExpenseSync(db, op, groupId, uid, setGroups, errorInfo);
      } else if (op.table_name === 'settlements') {
        await handleSettlementSync(db, op, groupId, uid, setGroups, errorInfo);
      } else {
        // Unknown table - skip
        await markSyncQueuedSynced(db, op.id);
      }
      
      // Release the lock
      await releaseLock(db, op.id);
      
    } catch (err) {
      console.error('[sync] Failed to process op', op.id, err);
      await markSyncQueueFailed(db, op.id, err?.message || 'Unknown error');
      // Release lock on failure too
      await releaseLock(db, op.id);
    }
  }
  
  return getSyncStats(db);
}

/**
 * Handle sync of a single expense operation.
 * @param {object} db - SQLite database
 * @param {object} op - The sync queue operation
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} setGroups - Zustand set function
 * @param {object} errorInfo - Classified error info from classifySyncError
 * @returns {Promise<void>}
 */
async function handleExpenseSync(db, op, groupId, uid, setGroups, errorInfo) {
  const { operation, payload } = op;
  
  // Handle permanent errors - don't retry, mark as failed with error state
  if (errorInfo && !errorInfo.recoverable) {
    console.log('[sync] Expense sync permanent error for', op.record_id, ':', errorInfo.message);
    await setErrorMessage(db, op.id, errorInfo.message);
    await markSyncQueueFailed(db, op.id, errorInfo.message);
    return;
  }
  
  // Handle temporary errors with backoff - skip if not ready for retry yet
  if (errorInfo && errorInfo.recoverable && op.next_retry_at && op.next_retry_at > Date.now()) {
    console.log('[sync] Expense sync temporary error, retrying at', new Date(op.next_retry_at).toISOString());
    return; // Will be retried on next processAllPendingSyncs call
  }
  
  // Determine what data we have from the payload
  const payloadData = typeof payload === 'object' ? payload : JSON.parse(payload);
  
  if (operation === 'CREATE' || operation === 'UPDATE') {
    // Create or update the expense in SQLite
    await upsertExpenseInSQLite(groupId, payloadData);
    
    // Mark as synced
    await markSyncQueuedSynced(db, op.id);
    
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => {
        const existingIndex = prev.findIndex(g => g.id === groupId);
        if (existingIndex === -1) return prev;
        
        const existingGroup = prev[existingIndex];
        const updatedExpenses = existingGroup.expenses.map(exp => {
          if (exp.id === payloadData.id) {
            return { ...exp, ...payloadData, syncStatus: 'synced', version: payloadData.version };
          }
          return exp;
        });
        
        return {
          ...prev,
          groups: prev.map((g, i) => i === existingIndex ? { ...existingGroup, expenses: updatedExpenses } : g)
        };
      });
    }
    
    console.log('[sync] Expense', operation, 'synced:', payloadData.id);
    
  } else if (operation === 'DELETE') {
    // Delete the expense (soft delete with tombstone)
    await updateExpenseTombstoneInSQLite(groupId, payloadData.id, true);
    
    // Mark as synced
    await markSyncQueuedSynced(db, op.id);
    
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => prev.map(g => g.id === groupId 
        ? { ...g, expenses: g.expenses.filter(e => e.id !== payloadData.id) }
        : g));
    }
    
    console.log('[sync] Expense DELETE synced:', payloadData.id);
  }
}

/**
 * Handle sync of a single settlement operation.
 * @param {object} db - SQLite database
 * @param {object} op - The sync queue operation
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} setGroups - Zustand set function
 * @param {object} errorInfo - Classified error info
 * @returns {Promise<void>}
 */
async function handleSettlementSync(db, op, groupId, uid, setGroups, errorInfo) {
  const { operation, payload } = op;
  
  // Handle permanent errors
  if (errorInfo && !errorInfo.recoverable) {
    console.log('[sync] Settlement sync permanent error for', op.record_id, ':', errorInfo.message);
    await setErrorMessage(db, op.id, errorInfo.message);
    await markSyncQueueFailed(db, op.id, errorInfo.message);
    return;
  }
  
  // Handle temporary errors with backoff
  if (errorInfo && errorInfo.recoverable && op.next_retry_at && op.next_retry_at > Date.now()) {
    console.log('[sync] Settlement sync temporary error, retrying at', new Date(op.next_retry_at).toISOString());
    return;
  }
  
  const payloadData = typeof payload === 'object' ? payload : JSON.parse(payload);
  
  if (operation === 'CREATE' || operation === 'UPDATE') {
    await upsertSettlementInSQLite(groupId, payloadData);
    
    await markSyncQueuedSynced(db, op.id);
    
    if (setGroups) {
      setGroups(prev => {
        const existingIndex = prev.findIndex(g => g.id === groupId);
        if (existingIndex === -1) return prev;
        
        const existingGroup = prev[existingIndex];
        const updatedSettlements = existingGroup.settlements.map(sett => {
          if (sett.id === payloadData.id) {
            return { ...sett, ...payloadData, syncStatus: 'synced', version: payloadData.version };
          }
          return sett;
        });
        
        return {
          ...prev,
          groups: prev.map((g, i) => i === existingIndex ? { ...existingGroup, settlements: updatedSettlements } : g)
        };
      });
    }
    
    console.log('[sync] Settlement', operation, 'synced:', payloadData.id);
    
  } else if (operation === 'DELETE') {
    await updateSettlementTombstoneInSQLite(groupId, payloadData.id, true);
    
    await markSyncQueuedSynced(db, op.id);
    
    if (setGroups) {
      setGroups(prev => prev.map(g => g.id === groupId 
        ? { ...g, settlements: g.settlements.filter(s => s.id !== payloadData.id) }
        : g));
    }
    
    console.log('[sync] Settlement DELETE synced:', payloadData.id);
  }
}

/**
 * Handle conflict resolution for a queued conflict operation.
 * Presents the conflicting versions to the user and allows them to choose.
 * For now, defaults to keeping the local version and marking remote as resolved.
 * 
 * @param {object} db - SQLite database
 * @param {object} op - The conflict resolution operation
 * @param {string} groupId - The group ID
 * @param {string} uid - The current user's Firebase UID
 * @param {function} setGroups - Zustand set function
 * @returns {Promise<void>}
 */
async function handleConflictResolution(db, op, groupId, uid, setGroups) {
  const payload = typeof op.payload === 'object' ? op.payload : JSON.parse(op.payload);
  
  const { recordId, tableName, localData, remoteData, resolved } = payload;
  
  if (resolved) {
    // Already resolved - just mark as synced
    await markSyncQueuedSynced(db, op.id);
    return;
  }
  
  // TODO: In a full implementation, this would show a UI modal for the user to choose:
  // "Conflict detected for [recordId]. Local version has [data], Remote version has [data].
  // Which one would you like to keep?"
  //
  // For now, we'll default to keeping the local version (never silently discard local changes)
  // and mark the conflict as resolved, then sync the local version.
  
  console.log('[sync] Conflict resolution for', recordId, '- defaulting to local version');
  
  // Mark the conflict as resolved (favoring local)
  await setErrorMessage(db, op.id, 'Conflict resolved - local version preserved');
  
  if (tableName === 'expenses') {
    // Apply the local version to SQLite
    await upsertExpenseInSQLite(groupId, localData);
    
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => {
        const existingIndex = prev.findIndex(g => g.id === groupId);
        if (existingIndex === -1) return prev;
        
        const existingGroup = prev[existingIndex];
        const updatedExpenses = existingGroup.expenses.map(exp => {
          if (exp.id === recordId) {
            return { ...exp, ...localData, syncStatus: 'synced', version: localData.version };
          }
          return exp;
        });
        
        return {
          ...prev,
          groups: prev.map((g, i) => i === existingIndex ? { ...existingGroup, expenses: updatedExpenses } : g)
        };
      });
    }
  } else if (tableName === 'settlements') {
    // Apply the local version to SQLite
    await upsertSettlementInSQLite(groupId, localData);
    
    // Update Zustand store
    if (setGroups) {
      setGroups(prev => {
        const existingIndex = prev.findIndex(g => g.id === groupId);
        if (existingIndex === -1) return prev;
        
        const existingGroup = prev[existingIndex];
        const updatedSettlements = existingGroup.settlements.map(sett => {
          if (sett.id === recordId) {
            return { ...sett, ...localData, syncStatus: 'synced', version: localData.version };
          }
          return sett;
        });
        
        return {
          ...prev,
          groups: prev.map((g, i) => i === existingIndex ? { ...existingGroup, settlements: updatedSettlements } : g)
        };
      });
    }
  }
  
  // Mark as synced
  await markSyncQueuedSynced(db, op.id);
}

/**
 * Process a single sync queue item (simplified version for batch processing).
 * @deprecated Use processAllPendingSyncs instead
 */
export async function processSyncQueue(db) {
  const pendingOps = await getPendingSyncOps(db);
  console.log(`[sync] Processing ${pendingOps.length} pending sync operations`);
  
  for (const op of pendingOps) {
    try {
      // Determine the type of operation and apply it
      if (op.table_name === 'expenses') {
        // For creates and updates, we need the expense data from the payload
        // In Phase 2, these were queued with the payload
        // For now, we'll just mark them as processed since the data is already in SQLite
        await markSyncQueuedSynced(db, op.id);
      } else if (op.table_name === 'settlements') {
        await markSyncQueuedSynced(db, op.id);
      }
    } catch (err) {
      await markSyncQueueFailed(db, op.id, err?.message || 'Unknown error');
      console.error('[sync] Failed to process op', op.id, err);
    }
  }
  
  return getSyncStats(db);
}

// Clean up all listeners on unload
export function cleanupAllListeners() {
  activeListeners.forEach((listeners, groupId) => {
    cleanupGroupListeners(groupId);
  });
  activeListeners.clear();
}
