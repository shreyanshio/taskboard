import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/Input';
import type { Routine } from '@/types';

export interface ManageHabitDialogProps {
  habit: Routine | null;
  renameValue: string;
  renameError: string | null;
  confirmingDelete: boolean;
  mutating: boolean;
  renameInputRef: React.RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onRenameChange: (next: string) => void;
  onSubmitRename: (e: React.FormEvent) => void;
  onStartDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

export function ManageHabitDialog({
  habit,
  renameValue,
  renameError,
  confirmingDelete,
  mutating,
  renameInputRef,
  onClose,
  onRenameChange,
  onSubmitRename,
  onStartDelete,
  onCancelDelete,
  onConfirmDelete,
}: ManageHabitDialogProps) {
  return (
    <Dialog
      open={Boolean(habit)}
      onClose={onClose}
      title="Manage habit"
      description={
        confirmingDelete
          ? 'This permanently removes the habit and its saved completion history.'
          : 'Rename this habit without affecting its saved completion dates.'
      }
      initialFocusRef={renameInputRef}
    >
      {habit &&
        (!confirmingDelete ? (
          <form onSubmit={onSubmitRename} noValidate className="space-y-4">
            <FormField
              label="Habit name"
              htmlFor="rename-habit-input"
              error={renameError ?? undefined}
            >
              <Input
                ref={renameInputRef}
                id="rename-habit-input"
                name="rename-habit-name"
                type="text"
                autoComplete="off"
                value={renameValue}
                onChange={(e) => onRenameChange(e.target.value)}
                maxLength={80}
                hasError={Boolean(renameError)}
                disabled={mutating}
              />
            </FormField>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={onStartDelete}
                disabled={mutating}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onClose} disabled={mutating}>
                  Cancel
                </Button>
                <Button type="submit" loading={mutating} disabled={mutating}>
                  Save
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[var(--radius-control)] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--ink)]">
              Permanently delete <strong className="font-semibold">{habit.name}</strong>? This
              cannot be undone.
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={onCancelDelete}
                disabled={mutating}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={mutating}
                disabled={mutating}
                onClick={onConfirmDelete}
              >
                Delete permanently
              </Button>
            </div>
          </div>
        ))}
    </Dialog>
  );
}
