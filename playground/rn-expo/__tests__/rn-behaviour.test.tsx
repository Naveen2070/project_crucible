import React from 'react';
import fs from 'node:fs';
import path from 'path';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

const STYLES = ['nativewind', 'stylesheet'] as const;
const load = (style: string, name: string) =>
  require(path.join(__dirname, '..', 'components', style, name, `${name}.tsx`));

describe.each(STYLES)('RN behaviour (%s)', (style) => {
  describe('Stepper', () => {
    const { Stepper } = load(style, 'Stepper');
    const steps = [
      { value: 'a', label: 'Cart' },
      { value: 'b', label: 'Shipping' },
      { value: 'c', label: 'Payment', disabled: true },
      { value: 'd', label: 'Done' },
    ];

    it('describes each step with its position and status', async () => {
      await render(<Stepper steps={steps} defaultCurrent={1} />);
      expect(screen.getByLabelText('1, Cart, completed')).toBeTruthy();
      expect(screen.getByLabelText('2, Shipping, current step')).toBeTruthy();
      expect(screen.getByLabelText('4, Done')).toBeTruthy();
    });

    it('is read-only unless interactive', async () => {
      await render(<Stepper steps={steps} defaultCurrent={1} />);
      expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('lets you go back to a completed step, but not ahead', async () => {
      const onCurrentChange = jest.fn();
      await render(<Stepper steps={steps} defaultCurrent={1} interactive onCurrentChange={onCurrentChange} />);
      await fireEvent.press(screen.getByLabelText('1, Cart, completed'));
      expect(onCurrentChange).toHaveBeenCalledWith(0);
      expect(screen.queryByLabelText('4, Done', { exact: true })?.props.accessibilityRole).not.toBe('button');
    });

    it('free navigation jumps ahead but never into a disabled step', async () => {
      const onCurrentChange = jest.fn();
      await render(<Stepper steps={steps} defaultCurrent={0} interactive freeNavigation onCurrentChange={onCurrentChange} />);
      await fireEvent.press(screen.getByLabelText('4, Done'));
      expect(onCurrentChange).toHaveBeenCalledWith(3);
    });

    it('never navigates into a disabled step', async () => {
      const onCurrentChange = jest.fn();
      await render(<Stepper steps={steps} current={0} interactive freeNavigation onCurrentChange={onCurrentChange} />);
      expect(screen.getByLabelText('3, Payment').props.accessibilityRole).not.toBe('button');
      await fireEvent.press(screen.getByLabelText('3, Payment'));
      expect(onCurrentChange).not.toHaveBeenCalled();
    });

    it('stays controlled until the parent changes current', async () => {
      const { rerender } = await render(<Stepper steps={steps} current={0} interactive freeNavigation />);
      await fireEvent.press(screen.getByLabelText('2, Shipping'));
      expect(screen.getByLabelText('1, Cart, current step')).toBeTruthy();
      await rerender(<Stepper steps={steps} current={1} interactive freeNavigation />);
      expect(screen.getByLabelText('2, Shipping, current step')).toBeTruthy();
    });
  });

  describe('ToggleGroup', () => {
    const { ToggleGroup } = load(style, 'ToggleGroup');
    const options = [
      { value: 'l', label: 'Left' },
      { value: 'c', label: 'Center' },
      { value: 'r', label: 'Right', disabled: true },
    ];

    it('single: acts like a radio group and can be cleared', async () => {
      const onValueChange = jest.fn();
      await render(<ToggleGroup options={options} defaultValue="l" onValueChange={onValueChange} label="Align" />);
      expect(screen.getByLabelText('Align').props.accessibilityRole).toBe('radiogroup');
      expect(screen.getByLabelText('Left').props.accessibilityState).toMatchObject({ checked: true });
      await fireEvent.press(screen.getByLabelText('Center'));
      expect(onValueChange).toHaveBeenLastCalledWith('c');
      await fireEvent.press(screen.getByLabelText('Center'));
      expect(onValueChange).toHaveBeenLastCalledWith('');
    });

    it('multiple: toggles values independently', async () => {
      const onValueChange = jest.fn();
      await render(<ToggleGroup type="multiple" options={options} defaultValue={['l']} onValueChange={onValueChange} />);
      await fireEvent.press(screen.getByLabelText('Center'));
      expect(onValueChange).toHaveBeenLastCalledWith(['l', 'c']);
      await fireEvent.press(screen.getByLabelText('Left'));
      expect(onValueChange).toHaveBeenLastCalledWith(['c']);
      expect(screen.getByLabelText('Left').props.accessibilityRole).toBe('togglebutton');
    });

    it('ignores presses on disabled items and when the group is disabled', async () => {
      const onValueChange = jest.fn();
      const { rerender } = await render(<ToggleGroup options={options} onValueChange={onValueChange} />);
      await fireEvent.press(screen.getByLabelText('Right'));
      expect(onValueChange).not.toHaveBeenCalled();
      await rerender(<ToggleGroup options={options} onValueChange={onValueChange} disabled />);
      await fireEvent.press(screen.getByLabelText('Left'));
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describe('Select', () => {
    const { Select } = load(style, 'Select');
    const options = [
      { value: 'a', label: 'Apple' },
      { value: 'b', label: 'Banana' },
      { value: 'c', label: 'Cherry', disabled: true },
    ];

    it('shows the placeholder, then the chosen option', async () => {
      const onValueChange = jest.fn();
      await render(<Select options={options} label="Fruit" placeholder="Pick one" onValueChange={onValueChange} />);
      const trigger = screen.getByRole('combobox');
      expect(screen.getByText('Pick one')).toBeTruthy();
      expect(trigger.props.accessibilityState).toMatchObject({ expanded: false });
      await fireEvent.press(trigger);
      await fireEvent.press(screen.getByLabelText('Banana'));
      expect(onValueChange).toHaveBeenCalledWith('b');
      expect(screen.getByRole('combobox').props.accessibilityValue).toEqual({ text: 'Banana' });
    });

    it('does not pick disabled options', async () => {
      const onValueChange = jest.fn();
      await render(<Select options={options} label="Fruit" onValueChange={onValueChange} />);
      await fireEvent.press(screen.getByRole('combobox'));
      await fireEvent.press(screen.getByLabelText('Cherry'));
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('reads the error out and ignores presses when disabled', async () => {
      const { rerender } = await render(<Select options={options} label="Fruit" error="Required" />);
      expect(screen.getByText('Required')).toBeTruthy();
      await rerender(<Select options={options} label="Fruit" disabled />);
      await fireEvent.press(screen.getByRole('combobox'));
      expect(screen.queryByLabelText('Apple')).toBeNull();
    });
  });

  describe('Sheet', () => {
    const { Sheet } = load(style, 'Sheet');

    it('renders its content and closes from the close button', async () => {
      const onClose = jest.fn();
      await render(
        <Sheet isOpen onClose={onClose} title="Filters" description="Narrow it down">
          <Text>Sheet body</Text>
        </Sheet>,
      );
      expect(screen.getByText('Sheet body')).toBeTruthy();
      expect(screen.getByRole('header')).toHaveTextContent('Filters');
      const closers = screen.getAllByLabelText('Close');
      await fireEvent.press(closers[closers.length - 1]);
      expect(onClose).toHaveBeenCalled();
    });

    it('renders nothing while closed', async () => {
      await render(
        <Sheet isOpen={false} onClose={() => {}} title="Hidden">
          <Text>Sheet body</Text>
        </Sheet>,
      );
      expect(screen.queryByText('Sheet body')).toBeNull();
    });
  });

  describe('Toast', () => {
    const { Toaster, toast } = load(style, 'Toast');

    afterEach(async () => {
      await act(async () => toast.dismiss());
    });

    it('shows a toast, runs its action and dismisses it', async () => {
      const onPress = jest.fn();
      await render(<Toaster />);
      await act(async () => {
        toast('Message archived', { duration: 0, action: { label: 'Undo', onPress } });
      });
      expect(screen.getByText('Message archived')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Undo'));
      expect(onPress).toHaveBeenCalled();
      expect(screen.queryByText('Message archived')).toBeNull();
    });

    it('closes itself after its duration', async () => {
      jest.useFakeTimers();
      try {
        await render(<Toaster duration={1000} />);
        await act(async () => {
          toast.success('Saved');
        });
        expect(screen.getByText('Saved')).toBeTruthy();
        await act(async () => {
          jest.advanceTimersByTime(1100);
        });
        expect(screen.queryByText('Saved')).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });

    it('keeps loading toasts until dismissed, and caps how many show', async () => {
      await render(<Toaster maxToasts={2} duration={50} />);
      let id: string | number = '';
      await act(async () => {
        id = toast.loading('Uploading');
        toast('One', { duration: 0 });
        toast('Two', { duration: 0 });
      });
      expect(screen.queryByText('Uploading')).toBeNull();
      expect(screen.getByText('One')).toBeTruthy();
      expect(screen.getByText('Two')).toBeTruthy();
      await act(async () => toast.dismiss(id));
    });

    it('shows a dismiss button when asked', async () => {
      await render(<Toaster closeButton />);
      await act(async () => {
        toast('Hello', { duration: 0 });
      });
      await fireEvent.press(screen.getByLabelText('Dismiss notification'));
      expect(screen.queryByText('Hello')).toBeNull();
    });
  });
});
