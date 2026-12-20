import type { AccessGrant } from '../../models/access';
import type { LoginModel } from '../../models/model';

import { AccessService } from './AccessService';
import { GooglePlayAccessService } from './GooglePlayAccessService';
import { ProviderAccessService } from './ProviderAccessService';
import { loadStandaloneGrant } from './standaloneEntitlements';
import { loadTestingGrant } from '../testingManagement';

export async function loadVerifiedGooglePlayGrant(): Promise<AccessGrant | null> {
  return loadStandaloneGrant('google_play');
}

export async function evaluateAccess(
  provider: LoginModel | null,
  checkedAt: number,
) {
  const offlineUntil = checkedAt + 24 * 60 * 60 * 1000;

  const providerSource = new ProviderAccessService(async () =>
    Date.now() < offlineUntil ? provider : null,
  );

  const providerGrant = await providerSource.getCurrentGrant();

  if (providerGrant) {
    return {
      hasAccess: true,
      grants: [
        {
          ...providerGrant,
          verifiedAt: checkedAt,
          expiresAt: Math.min(
            providerGrant.expiresAt ?? offlineUntil,
            offlineUntil,
          ),
        },
      ],
      checkedAt: Date.now(),
    };
  }

  const service = new AccessService([
    new GooglePlayAccessService(loadVerifiedGooglePlayGrant),
    { source: 'testing', getCurrentGrant: loadTestingGrant },
    {
      source: 'trial',
      getCurrentGrant: () => loadStandaloneGrant('trial'),
    },
  ]);

  return service.getAccessSnapshot();
}