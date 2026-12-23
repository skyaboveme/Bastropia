/**
 * Homepage Daily player order. Videos advance in row order. After every
 * second finished video, a commercial plays before the next item. A manual
 * click jumps to that video and starts the count over.
 */

export const AD_EVERY = 2;
export const AD_SKIP_AFTER_MS = 5000;

export type PlayerQueue = {
  ids: string[];
  currentId: string | null;
  finishedCount: number;
  chainActive: boolean;
  playingAd: boolean;
  pendingId: string | null;
};

export type QueueStep = {
  action: 'next' | 'ad' | 'stop';
  videoId: string | null;
  queue: PlayerQueue;
};

export function createPlayerQueue(ids: string[], currentId = ids[0] ?? null): PlayerQueue {
  return {
    ids: [...ids],
    currentId,
    finishedCount: 0,
    chainActive: false,
    playingAd: false,
    pendingId: null,
  };
}

export function nextQueueId(queue: PlayerQueue, fromId = queue.currentId) {
  const index = fromId ? queue.ids.indexOf(fromId) : -1;
  if (index < 0) return queue.ids[0] ?? null;
  return queue.ids[index + 1] ?? null;
}

export function onVideoStarted(queue: PlayerQueue): PlayerQueue {
  return { ...queue, chainActive: true };
}

export function onManualPick(queue: PlayerQueue, videoId: string): QueueStep {
  if (!queue.ids.includes(videoId)) {
    return { action: 'stop', videoId: null, queue };
  }
  return {
    action: 'next',
    videoId,
    queue: {
      ...queue,
      currentId: videoId,
      finishedCount: 0,
      chainActive: true,
      playingAd: false,
      pendingId: null,
    },
  };
}

export function onVideoEnded(queue: PlayerQueue): QueueStep {
  if (!queue.chainActive || queue.playingAd) {
    return { action: 'stop', videoId: null, queue };
  }
  const finishedCount = queue.finishedCount + 1;
  const nextId = nextQueueId(queue);
  const counted = { ...queue, finishedCount };
  if (!nextId) {
    return { action: 'stop', videoId: null, queue: { ...counted, pendingId: null } };
  }
  if (finishedCount % AD_EVERY === 0) {
    return {
      action: 'ad',
      videoId: nextId,
      queue: { ...counted, playingAd: true, pendingId: nextId },
    };
  }
  return {
    action: 'next',
    videoId: nextId,
    queue: { ...counted, currentId: nextId, pendingId: null },
  };
}

export function onAdFinished(queue: PlayerQueue): QueueStep {
  const nextId = queue.pendingId ?? nextQueueId(queue);
  if (!nextId) {
    return {
      action: 'stop',
      videoId: null,
      queue: { ...queue, playingAd: false, pendingId: null },
    };
  }
  return {
    action: 'next',
    videoId: nextId,
    queue: {
      ...queue,
      currentId: nextId,
      playingAd: false,
      pendingId: null,
      chainActive: true,
    },
  };
}
