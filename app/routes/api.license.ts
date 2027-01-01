import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

type LicensingMode = 'off' | 'keys' | 'stripe';

function getMode(): LicensingMode {
  const raw = (process.env.DOWNLOAD_LICENSING || 'off').toLowerCase().trim();

  if (raw === 'keys' || raw === 'stripe') {
    return raw;
  }

  return 'off';
}

function getUpgradeUrl(): string {
  return process.env.DOWNLOAD_UPGRADE_URL || '';
}

function getLicenseKeys(): string[] {
  return (process.env.DOWNLOAD_LICENSE_KEYS || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
}

async function checkStripeSubscription(email: string): Promise<{ active: boolean; error?: string }> {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    return { active: false, error: 'Stripe is not configured on this server (missing STRIPE_SECRET_KEY).' };
  }

  const headers = {
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };

  const customersRes = await fetch(`https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`, {
    headers,
  });

  if (!customersRes.ok) {
    return { active: false, error: 'Could not reach the payment provider. Try again shortly.' };
  }

  const customers = (await customersRes.json()) as { data?: Array<{ id: string }> };
  const customer = customers.data?.[0];

  if (!customer) {
    return { active: false, error: 'No paid subscription found for that email.' };
  }

  const subsRes = await fetch(
    `https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(customer.id)}&status=active&limit=1`,
    { headers },
  );

  if (!subsRes.ok) {
    return { active: false, error: 'Could not reach the payment provider. Try again shortly.' };
  }

  const subs = (await subsRes.json()) as { data?: unknown[] };

  return { active: (subs.data?.length ?? 0) > 0 };
}

export const loader = async ({ request: _request }: LoaderFunctionArgs) => {
  const mode = getMode();

  return Response.json({
    enabled: mode !== 'off',
    mode,
    upgradeUrl: getUpgradeUrl(),
  });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const mode = getMode();

  if (mode === 'off') {
    return Response.json({ active: true });
  }

  let body: { key?: string };

  try {
    body = (await request.json()) as { key?: string };
  } catch {
    return Response.json({ active: false, error: 'Invalid request.' }, { status: 400 });
  }

  const key = (body.key || '').trim();

  if (!key) {
    return Response.json({ active: false, error: 'Enter your license key.' }, { status: 400 });
  }

  if (mode === 'keys') {
    const active = getLicenseKeys().includes(key);
    return Response.json({ active, error: active ? undefined : 'That license key is not valid.' });
  }

  // stripe mode: the "key" is the email address the customer paid with
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) {
    return Response.json({ active: false, error: 'Enter the email you subscribed with.' }, { status: 400 });
  }

  const result = await checkStripeSubscription(key.toLowerCase());

  return Response.json(result);
};
