import { ownersOf, resolveLink, screenOf } from '../src/navigation/modules';
import type { AppModule } from '../src/session/types';

const module = (key: string, links: string[], resource?: string) =>
  ({ key, label: key, icon: 'grid', group: 'x', links, resource } as unknown as AppModule);
const on = [
  module('leaves', ['/leaves']),
  module('courses', ['/lms']),
  module('messages', ['/messages']),
  module('m/complaints', ['/m/complaints'], 'complaints'),
];

describe('portal links in the app', () => {
  test('open the screen of a module that is on', () => {
    expect(resolveLink('/leaves', on)).toEqual({ screen: 'Leaves' });
    expect(resolveLink('/lms/course?id=7', on)).toEqual({ screen: 'Course', params: { id: 7 } });
    expect(resolveLink('https://portal.example.org/messages?id=4', on)).toEqual({
      screen: 'Thread',
      params: { id: 4 },
    });
    expect(resolveLink('/m/complaints/3', on)).toEqual({
      screen: 'ResourceDetail',
      params: { resource: 'complaints', id: 3 },
    });
  });
  test('lead nowhere when the super admin switched the module off', () => {
    expect(resolveLink('/leaves', [])).toBeNull();
    expect(resolveLink('/lms/course?id=7', [])).toBeNull();
    expect(resolveLink('/m/complaints/3', [])).toBeNull();
    expect(resolveLink('/m/payslips', on)).toBeNull();
  });
  test('notifications and the profile are always there', () => {
    expect(resolveLink('/notifications', [])?.screen).toBe('Tabs');
    expect(resolveLink('/profile', [])?.screen).toBe('Tabs');
  });
  test('an empty link is ignored', () => expect(resolveLink(null, on)).toBeNull());
});

describe('which module a screen belongs to', () => {
  test('screens behind the first one follow their module', () => {
    expect(ownersOf('Quiz', { id: 1 })).toEqual(['courses']);
    expect(ownersOf('PayInvoice', {})).toEqual(['fees']);
  });
  test('records kept inside another module follow either of the two', () => {
    expect(ownersOf('ResourceForm', { resource: 'books' })).toEqual(['m/books', 'library']);
    expect(ownersOf('Resource', { resource: 'complaints' })).toEqual(['m/complaints']);
  });
  test('the tabs and the account have no owner', () => {
    expect(ownersOf('Tabs', undefined)).toBeNull();
    expect(ownersOf('EditProfile', undefined)).toBeNull();
  });
});

test('a module this version of the app does not know is left out', () => {
  expect(screenOf(module('something-new', ['/new']))).toBeNull();
  expect(screenOf(on[3])).toEqual({ screen: 'Resource', params: { resource: 'complaints', title: 'm/complaints' } });
});
