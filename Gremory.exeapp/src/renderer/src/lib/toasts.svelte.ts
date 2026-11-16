export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

let nextId = 1;

class ToastStore {
  items = $state<Toast[]>([]);

  show(message: string, kind: ToastKind = 'info', ms = kind === 'error' ? 7000 : 3500): void {
    const id = nextId++;
    this.items.push({ id, kind, message });
    setTimeout(() => this.dismiss(id), ms);
  }
  success(message: string): void {
    this.show(message, 'success');
  }
  error(message: string): void {
    this.show(message, 'error');
  }
  dismiss(id: number): void {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toasts = new ToastStore();
