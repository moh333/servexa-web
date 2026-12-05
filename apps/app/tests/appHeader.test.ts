import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTopLevel, parentPath } from '../src/app/headerNav.ts';

test('the five screens of the bottom navigation show the logo; every other screen shows back', () => {
  for (const path of ['/', '/visits', '/devices', '/devices/', '/warranties', '/more']) {
    assert.equal(isTopLevel(path), true, path);
  }
  for (const path of ['/visits/12', '/visits/unscheduled', '/devices/4', '/devices/4/schedule', '/notifications', '/more/profile', '/more/notifications']) {
    assert.equal(isTopLevel(path), false, path);
  }
});

test('back from a screen opened directly goes one level up, never to a path that is not a screen', () => {
  assert.equal(parentPath('/devices/4/schedule'), '/devices/4');
  assert.equal(parentPath('/devices/4'), '/devices');
  assert.equal(parentPath('/more/password'), '/more');
  assert.equal(parentPath('/more/notifications/'), '/more');
  // Opened from a notification: up to the visits list
  assert.equal(parentPath('/visits/12'), '/visits');
  assert.equal(parentPath('/visits/unscheduled'), '/visits');
  assert.equal(parentPath('/notifications'), '/');
});
