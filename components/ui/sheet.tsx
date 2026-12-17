'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetTitle = Dialog.Title;
export const SheetDescription = Dialog.Description;
export function SheetContent({ children, className, ...props }: ComponentProps<typeof Dialog.Content>) {
  return <Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
    <Dialog.Content className={cn('os-sheet fixed inset-y-0 left-0 z-50 flex w-[min(86vw,320px)] flex-col overflow-y-auto border-r border-border bg-card p-5 shadow-2xl outline-none', className)} {...props}>
      {children}
      <Dialog.Close className="absolute top-4 right-4 grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary" aria-label="Cerrar menú"><X size={20} /></Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal>;
}
