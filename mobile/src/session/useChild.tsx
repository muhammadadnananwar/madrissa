import React, { useState } from 'react';
import { Tabs } from '../ui/basics';
import { useUser } from './Session';

/** Which student a "my…" screen shows: the student, or the child a parent picks (`picker` goes above the page). */
export function useChild(initial?: number) {
  const user = useUser();
  const kids = user.role === 'parent' ? user.children || [] : [];
  const [student, setStudent] = useState<number | undefined>(initial ?? kids[0]?.id);
  const picker =
    kids.length > 1 ? (
      <Tabs
        items={kids.map(k => ({ key: String(k.id), label: k.name }))}
        value={String(student)}
        onChange={k => setStudent(Number(k))}
      />
    ) : null;
  return {
    student: student ?? user.student?.id,
    params: student ? { student } : {},
    picker,
    child: kids.find(k => k.id === student),
  };
}
