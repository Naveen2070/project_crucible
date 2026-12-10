// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { handleToggleKeydown, isPressed, toggleValue } from '../../../templates/shared/utils/toggle-group';

describe('toggleValue', () => {
  it('single: selects, switches and clears', () => {
    expect(toggleValue('single', '', 'a')).toBe('a');
    expect(toggleValue('single', 'a', 'b')).toBe('b');
    expect(toggleValue('single', 'a', 'a')).toBe('');
  });

  it('multiple: adds and removes in order', () => {
    expect(toggleValue('multiple', [], 'a')).toEqual(['a']);
    expect(toggleValue('multiple', ['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleValue('multiple', ['a', 'b'], 'a')).toEqual(['b']);
  });

  it('tolerates a string where an array is expected and undefined', () => {
    expect(toggleValue('multiple', 'a', 'b')).toEqual(['a', 'b']);
    expect(toggleValue('single', undefined, 'a')).toBe('a');
  });
});

describe('isPressed', () => {
  it('works for strings and arrays', () => {
    expect(isPressed('a', 'a')).toBe(true);
    expect(isPressed(['a', 'b'], 'b')).toBe(true);
    expect(isPressed('', 'a')).toBe(false);
    expect(isPressed(undefined, 'a')).toBe(false);
  });
});

describe('handleToggleKeydown', () => {
  const setup = () => {
    document.body.innerHTML =
      '<div id="g"><button id="a">a</button><button id="b" disabled>b</button><button id="c">c</button></div>';
    return document.getElementById('g')!;
  };
  const press = (key: string, group: HTMLElement) => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
    handleToggleKeydown(event, group);
    return event;
  };

  it('moves between enabled buttons and wraps', () => {
    const group = setup();
    document.getElementById('a')!.focus();
    press('ArrowRight', group);
    expect(document.activeElement?.id).toBe('c');
    press('ArrowRight', group);
    expect(document.activeElement?.id).toBe('a');
    press('ArrowLeft', group);
    expect(document.activeElement?.id).toBe('c');
  });

  it('Home / End jump to the ends and other keys are ignored', () => {
    const group = setup();
    document.getElementById('c')!.focus();
    press('Home', group);
    expect(document.activeElement?.id).toBe('a');
    press('End', group);
    expect(document.activeElement?.id).toBe('c');
    expect(press('x', group).defaultPrevented).toBe(false);
  });
});
