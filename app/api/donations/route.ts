import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for donations (in production, use a database)
const donations: Array<{
  id: string;
  name: string;
  message: string;
  amount: number;
  timestamp: number;
}> = [];

// Rate limiting: track IP addresses and request times
const ipRequestTimes: Map<string, number[]> = new Map();
const RATE_LIMIT_REQUESTS = 5; // Max 5 requests
const RATE_LIMIT_WINDOW = 60000; // Per 60 seconds

// Type for SSE sender functions
type SSESender = (data: string) => void;

// Store client response writers for SSE
const clients: Set<SSESender> = new Set();

// Rate limiting function
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const requests = ipRequestTimes.get(ip) || [];
  
  // Remove old requests outside the time window
  const recentRequests = requests.filter(time => now - time < RATE_LIMIT_WINDOW);
  
  if (recentRequests.length >= RATE_LIMIT_REQUESTS) {
    return false; // Rate limit exceeded
  }
  
  recentRequests.push(now);
  ipRequestTimes.set(ip, recentRequests);
  return true;
}

// Validation function
function validateDonation(name: string, message: string, amount: number) {
  const errors: string[] = [];

  if (!name || name.trim().length === 0) {
    errors.push('Name cannot be empty');
  } else if (name.length > 50) {
    errors.push('Name must not exceed 50 characters');
  }

  // Message is optional - only validate length if provided
  if (message && message.length > 500) {
    errors.push('Message must not exceed 500 characters');
  }

  // Amount is required and must be > 0
  if (typeof amount !== 'number' || amount <= 0 || amount > 1000000) {
    errors.push('Amount must be between 1 and 1,000,000');
  }

  return errors;
}

// POST - Submit a new donation
export async function POST(request: NextRequest) {
  try {
    // Get client IP for rate limiting
    const ip = request.headers.get('x-forwarded-for') || 
               request.headers.get('x-real-ip') || 
               'unknown';
    
    // Check rate limit
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again in 1 minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, message, amount } = body;

    // Validate input
    const errors = validateDonation(name, message, Number(amount));
    if (errors.length > 0) {
      return NextResponse.json(
        { success: false, errors },
        { status: 400 }
      );
    }

    // Create donation object
    const donation = {
      id: Date.now().toString(),
      name: name.trim(),
      message: message.trim(),
      amount: Number(amount),
      timestamp: Date.now(),
    };

    // Add to storage
    donations.push(donation);
    
    // Keep only last 100 donations in memory
    if (donations.length > 100) {
      donations.shift();
    }

    // Broadcast to all connected clients
    const message_data = `data: ${JSON.stringify(donation)}\n\n`;
    const disconnectedClients: SSESender[] = [];
    
    clients.forEach((send) => {
      try {
        send(message_data);
      } catch (error) {
        disconnectedClients.push(send);
      }
    });

    // Remove disconnected clients
    disconnectedClients.forEach((send) => clients.delete(send));

    return NextResponse.json(
      { success: true, donation },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'An error occurred' },
      { status: 500 }
    );
  }
}

// GET - Retrieve donations (JSON polling or SSE)
export async function GET(request: NextRequest) {
  // Support both JSON polling and SSE
  const acceptHeader = request.headers.get('accept') || '';
  const wantStream = acceptHeader.includes('text/event-stream');

  if (wantStream) {
    // SSE mode
    return getSSEResponse();
  } else {
    // JSON mode (default for polling)
    return NextResponse.json(donations, {
      headers: {
        'Cache-Control': 'no-cache',
      },
    });
  }
}

// Helper function for SSE response
function getSSEResponse() {
  const textEncoder = new TextEncoder();
  let connected = true;

  const stream = new ReadableStream({
    start(controller) {
      // Send existing donations first
      donations.forEach((donation) => {
        if (connected) {
          controller.enqueue(
            textEncoder.encode(`data: ${JSON.stringify(donation)}\n\n`)
          );
        }
      });

      // Create a sender function for this connection
      const sendDonation: SSESender = (data: string) => {
        if (connected) {
          try {
            controller.enqueue(textEncoder.encode(data));
          } catch (error) {
            connected = false;
            clients.delete(sendDonation);
          }
        }
      };

      clients.add(sendDonation);

      // Heartbeat to keep connection alive
      const heartbeat = setInterval(() => {
        if (connected) {
          try {
            controller.enqueue(textEncoder.encode(': heartbeat\n\n'));
          } catch (error) {
            connected = false;
            clearInterval(heartbeat);
            clients.delete(sendDonation);
          }
        } else {
          clearInterval(heartbeat);
          clients.delete(sendDonation);
        }
      }, 30000);

      // Handle connection close
      return () => {
        connected = false;
        clearInterval(heartbeat);
        clients.delete(sendDonation);
      };
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
