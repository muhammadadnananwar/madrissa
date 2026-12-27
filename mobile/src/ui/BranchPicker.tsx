import React from 'react';
import { useSession, useUser } from '../session/Session';
import { SelectField } from './fields';

/** Super admin: the branch every screen works on. */
export function BranchPicker() {
  const user = useUser();
  const { branch, changeBranch } = useSession();
  return (
    <SelectField
      value={branch}
      options={(user.branches || []).map(b => ({ value: String(b.id), label: b.name, note: b.city }))}
      none="All branches"
      placeholder="All branches"
      onChange={v => changeBranch(v ? Number(v) : null)}
    />
  );
}
