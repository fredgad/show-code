export interface BrowserCaptureDraft {
  ownerId: string;
  recordingChainId: string;
  startedAt: number;
  title: string;
  endedAt: number | null;
  lastSequence: number;
  lastHash: string | null;
  lastSegmentEndedAt: number | null;
}

export interface BrowserCapturePart {
  recordingChainId: string;
  segmentId: string;
  sequence: number;
  blob: Blob;
  startedAt: number;
  endedAt: number;
  sha256: string;
  previousHash: string | null;
}

const draftsStore = 'drafts';
const partsStore = 'parts';

function resultOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function partsOf(recordingChainId: string): IDBKeyRange {
  return IDBKeyRange.bound([recordingChainId, 0], [recordingChainId, Number.MAX_SAFE_INTEGER]);
}

export class BrowserCaptureJournal {
  private constructor(private readonly database: IDBDatabase) {}

  static async open(): Promise<BrowserCaptureJournal> {
    const request = indexedDB.open('e-stream-browser-captures', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(draftsStore, { keyPath: 'ownerId' });
      request.result.createObjectStore(partsStore, { keyPath: ['recordingChainId', 'sequence'] });
    };
    const database = await resultOf(request);
    database.onversionchange = () => database.close();
    return new BrowserCaptureJournal(database);
  }

  load(ownerId: string): Promise<BrowserCaptureDraft | undefined> {
    return resultOf(this.database.transaction(draftsStore).objectStore(draftsStore).get(ownerId));
  }

  save(draft: BrowserCaptureDraft): Promise<void> {
    return this.write([draftsStore], transaction => {
      transaction.objectStore(draftsStore).put(draft);
    });
  }

  append(draft: BrowserCaptureDraft, part: BrowserCapturePart): Promise<void> {
    return this.write([draftsStore, partsStore], transaction => {
      transaction.objectStore(partsStore).add(part);
      transaction.objectStore(draftsStore).put(draft);
    });
  }

  nextPart(recordingChainId: string, after = -1): Promise<BrowserCapturePart | undefined> {
    const range = IDBKeyRange.bound([recordingChainId, after], [recordingChainId, Number.MAX_SAFE_INTEGER], true);
    return resultOf(this.database.transaction(partsStore).objectStore(partsStore).get(range));
  }

  countParts(recordingChainId: string): Promise<number> {
    return resultOf(this.database.transaction(partsStore).objectStore(partsStore).count(partsOf(recordingChainId)));
  }

  acknowledge(part: BrowserCapturePart): Promise<void> {
    return this.write([partsStore], transaction => {
      transaction.objectStore(partsStore).delete([part.recordingChainId, part.sequence]);
    });
  }

  discard(draft: BrowserCaptureDraft): Promise<void> {
    return this.write([draftsStore, partsStore], transaction => {
      transaction.objectStore(draftsStore).delete(draft.ownerId);
      transaction.objectStore(partsStore).delete(partsOf(draft.recordingChainId));
    });
  }

  close(): void {
    this.database.close();
  }

  private async write(stores: string[], apply: (transaction: IDBTransaction) => void): Promise<void> {
    const transaction = this.database.transaction(stores, 'readwrite');
    try {
      apply(transaction);
    } catch (error) {
      transaction.abort();
      throw error;
    }
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Browser recording storage transaction aborted'));
    });
  }
}
