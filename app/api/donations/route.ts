import {
  createDonationStore,
  createRateLimiter,
  validateDonation,
} from '@/lib/donations';

export const runtime = 'nodejs';

const store = createDonationStore();
const limiter = createRateLimiter();

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0].trim();
  return forwarded || request.headers.get('x-real-ip') || 'unknown';
}

function fail(errors: string[], status: number) {
  return Response.json({ success: false, errors }, { status });
}

export async function GET() {
  return Response.json(store.list(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: Request) {
  if (!limiter.allow(clientKey(request))) {
    return fail(['Too many requests. Please try again in 1 minute.'], 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(['Invalid request body'], 400);
  }
  const input =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const result = validateDonation({
    name: input.name,
    message: input.message,
    amount: input.amount,
  });
  if (!result.ok) return fail(result.errors, 400);

  const donation = store.add(result.value);
  return Response.json({ success: true, donation }, { status: 201 });
}
