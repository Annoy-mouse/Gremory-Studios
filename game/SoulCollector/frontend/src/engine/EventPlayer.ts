import type { Book, BookEvent } from '../math/types';

type Handler<E extends BookEvent = BookEvent> = (event: E) => Promise<void>;

/** Plays a book's events in order, awaiting each animation. */
export class EventPlayer {
  private handlers = new Map<BookEvent['type'], Handler<any>>();

  on<T extends BookEvent['type']>(type: T, handler: Handler<Extract<BookEvent, { type: T }>>) {
    this.handlers.set(type, handler);
  }

  async play(book: Book) {
    for (const event of book.events) {
      const handler = this.handlers.get(event.type);
      if (!handler) {
        console.warn('Unhandled event', event.type);
        continue;
      }
      await handler(event);
    }
  }
}
