import Pusher from 'pusher';
let client;
export function getPusherServer() {
  const { PUSHER_APP_ID: appId, PUSHER_KEY: key, PUSHER_SECRET: secret, PUSHER_CLUSTER: cluster } = process.env;
  if (!appId || !key || !secret || !cluster) return null;
  client ??= new Pusher({ appId, key, secret, cluster, useTLS: true, timeout: 10000 });
  return client;
}
