import { useGroupsStore, getGroupSummary } from '@/services/groupsStore';
import {
  getGroupBadge,
  validateGroupInput,
  validateMemberName,
} from '@/utils/groupValidation';

describe('groupValidation', () => {
  test('validateGroupInput rejects empty or too-short group names', () => {
    expect(validateGroupInput({ name: '   ' }).valid).toBe(false);
    expect(validateGroupInput({ name: 'A' }).valid).toBe(false);
  });

  test('validateGroupInput trims valid name and optional description', () => {
    const result = validateGroupInput({
      name: '  Road Trip  ',
      description: '  Fuel and tolls  ',
    });
    expect(result.valid).toBe(true);
    expect(result.values).toEqual({
      name: 'Road Trip',
      description: 'Fuel and tolls',
    });
  });

  test('validateMemberName rejects empty and duplicate names case-insensitively', () => {
    const members = [{ id: 'm1', name: 'You' }, { id: 'm2', name: 'Aarav' }];

    expect(validateMemberName('  ', members).valid).toBe(false);
    expect(validateMemberName('aarav', members).valid).toBe(false);
    expect(validateMemberName('Aarav', members, 'm2').valid).toBe(true);
    expect(validateMemberName('Maya', members).valid).toBe(true);
  });

  test('getGroupBadge generates 2-letter uppercase initials', () => {
    expect(getGroupBadge('Goa Weekend Trip')).toBe('GW');
    expect(getGroupBadge('Roommates')).toBe('RO');
    expect(getGroupBadge('')).toBe('GR');
  });
});

describe('useGroupsStore', () => {
  beforeEach(() => {
    useGroupsStore.getState().resetGroups();
  });

  test('creates a group with name, optional description, and initial members', () => {
    const initialCount = useGroupsStore.getState().groups.length;
    const result = useGroupsStore.getState().createGroup({
      name: 'Ski Trip',
      description: 'Cabin & lift passes',
      initialMembers: ['Aarav', 'Maya'],
    });

    expect(result.ok).toBe(true);
    expect(result.group.name).toBe('Ski Trip');
    expect(result.group.description).toBe('Cabin & lift passes');
    expect(result.group.members.map((m) => m.name)).toEqual([
      'You',
      'Aarav',
      'Maya',
    ]);
    expect(useGroupsStore.getState().groups).toHaveLength(initialCount + 1);
  });

  test('rejects creating a group with an invalid name', () => {
    const result = useGroupsStore.getState().createGroup({ name: ' ' });
    expect(result.ok).toBe(false);
    expect(result.errors.name).toBeTruthy();
  });

  test('updates group name, description, and badge', () => {
    const targetId = useGroupsStore.getState().groups[0].id;
    const result = useGroupsStore.getState().updateGroup(targetId, {
      name: 'Mountain Retreat',
      description: 'Updated description',
    });

    expect(result.ok).toBe(true);
    const updated = useGroupsStore
      .getState()
      .groups.find((g) => g.id === targetId);
    expect(updated.name).toBe('Mountain Retreat');
    expect(updated.description).toBe('Updated description');
    expect(updated.badge).toBe('MR');
  });

  test('deletes a group by id', () => {
    const targetId = useGroupsStore.getState().groups[0].id;
    const initialCount = useGroupsStore.getState().groups.length;

    const deleted = useGroupsStore.getState().deleteGroup(targetId);
    expect(deleted).toBe(true);
    expect(useGroupsStore.getState().groups).toHaveLength(initialCount - 1);
    expect(
      useGroupsStore.getState().groups.find((g) => g.id === targetId)
    ).toBeUndefined();
  });

  test('adds, edits, and removes members with validation', () => {
    const groupId = useGroupsStore.getState().groups[0].id;

    const addResult = useGroupsStore.getState().addMember(groupId, 'Vikram');
    expect(addResult.ok).toBe(true);
    expect(addResult.member.name).toBe('Vikram');
    expect(addResult.member.balance).toBe(0);

    const dupResult = useGroupsStore.getState().addMember(groupId, 'vikram');
    expect(dupResult.ok).toBe(false);

    const editResult = useGroupsStore
      .getState()
      .updateMember(groupId, addResult.member.id, 'Vikram S.');
    expect(editResult.ok).toBe(true);

    const updatedGroup = useGroupsStore
      .getState()
      .groups.find((g) => g.id === groupId);
    expect(
      updatedGroup.members.find((m) => m.id === addResult.member.id).name
    ).toBe('Vikram S.');

    const removeResult = useGroupsStore
      .getState()
      .removeMember(groupId, addResult.member.id);
    expect(removeResult.ok).toBe(true);

    const afterRemove = useGroupsStore
      .getState()
      .groups.find((g) => g.id === groupId);
    expect(
      afterRemove.members.find((m) => m.id === addResult.member.id)
    ).toBeUndefined();
  });

  test('getGroupSummary computes memberCount and totalExpenses', () => {
    const group = useGroupsStore.getState().groups[0];
    const summary = getGroupSummary(group);
    expect(summary.memberCount).toBe(group.members.length);
    expect(summary.totalExpenses).toBe(18600);
  });
});
