/// <reference lib="webworker" />
// Runs the path searches off the main thread (round 11): a whole season can take a second or
// more, so the ring keeps animating while it works.
import {
  answer,
  answerAway,
  type AwayReply,
  type AwayRequest,
  type PathReply,
  type PathRequest,
} from './fastest';

const scope = self as unknown as { postMessage(reply: PathReply | AwayReply): void };

self.addEventListener('message', (e: MessageEvent<PathRequest | AwayRequest>) => {
  if (e.data.kind === 'away') answerAway(e.data, (reply) => scope.postMessage(reply));
  else answer(e.data, (reply) => scope.postMessage(reply));
});
