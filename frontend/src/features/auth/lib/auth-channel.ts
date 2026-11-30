// Tells the other tabs and windows of the same browser profile that the session changed.
// The session lives in cookies they already share, but each tab keeps its own Apollo cache
// and page, so without this a signed-out tab keeps showing the old user's data.
//
// A message reaches every BroadcastChannel object except the one that sent it, even objects in the
// same tab. So a tab sends and listens through one shared object: with two, it would get its own
// event, and AuthSync would take the user's own sign-up for one in another tab.

const CHANNEL_NAME = 'cv-builder-auth';

export type AuthEvent = 'login' | 'logout';

const isAuthEvent = (value: unknown): value is AuthEvent => value === 'login' || value === 'logout';

let sharedChannel: BroadcastChannel | undefined;

/** The channel of this tab; never closed, it lives as long as the page. */
function getChannel(): BroadcastChannel | undefined {
  if (typeof BroadcastChannel === 'undefined') return undefined;

  sharedChannel ??= new BroadcastChannel(CHANNEL_NAME);
  return sharedChannel;
}

/** Sends the event to the other tabs; this tab does not get it. */
export function broadcastAuthEvent(event: AuthEvent) {
  getChannel()?.postMessage(event);
}

/** Calls `onEvent` for each event another tab sends; returns the unsubscribe function. */
export function subscribeToAuthEvents(onEvent: (event: AuthEvent) => void): () => void {
  const channel = getChannel();
  if (!channel) return () => {};

  const handleMessage = ({ data }: MessageEvent<unknown>) => {
    if (isAuthEvent(data)) onEvent(data);
  };
  channel.addEventListener('message', handleMessage);

  return () => channel.removeEventListener('message', handleMessage);
}
