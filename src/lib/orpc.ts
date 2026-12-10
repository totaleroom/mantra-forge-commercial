import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { RouterClient } from '@orpc/server';
import type { AppRouter } from '../../server/orpc.ts';

export function createMantraRpcClient(): RouterClient<AppRouter> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://mantraroom.my.id';
  const link = new RPCLink({
    url: `${origin}/rpc`,
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        credentials: 'include',
      }),
  });
  return createORPCClient(link);
}

export const orpc = createMantraRpcClient();
