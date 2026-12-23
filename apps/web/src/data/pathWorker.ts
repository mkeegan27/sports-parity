/// <reference lib="webworker" />
// Runs the path searches off the main thread (round 11): a whole season can take a second or
// more, so the ring keeps animating while it works.
import {
  answer,
  answerAway,
  answerOdds,
  type AwayReply,
  type AwayRequest,
  type OddsReply,
  type OddsRequest,
  type PathReply,
  type PathRequest,
} from './fastest';

const scope = self as unknown as { postMessage(reply: PathReply | AwayReply | OddsReply): void };

self.addEventListener('message', (e: MessageEvent<PathRequest | AwayRequest | OddsRequest>) => {
  if (e.data.kind === 'away') answerAway(e.data, (reply) => scope.postMessage(reply));
  else if (e.data.kind === 'odds') answerOdds(e.data, (reply) => scope.postMessage(reply));
  else answer(e.data, (reply) => scope.postMessage(reply));
});
