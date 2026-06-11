import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ hostname: string; path: string[] }> }
) {
  try {
    const resolvedParams = await params;
    const { hostname, path } = resolvedParams;

    if (!hostname || !path || path.length === 0) {
      return new NextResponse(JSON.stringify({ error: 'Missing hostname or path' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Reconstruct the original path
    const filePath = path.join('/');

    // Reconstruct search parameters
    const { searchParams } = new URL(request.url);
    const queryString = searchParams.toString();
    const targetUrl = `https://${hostname}/${filePath}${queryString ? `?${queryString}` : ''}`;

    // Set headers to spoof Poki referer and Origin
    const headers = new Headers();
    headers.set('Referer', 'https://poki.com/');
    headers.set('Origin', 'https://poki.com');
    headers.set(
      'User-Agent',
      request.headers.get('user-agent') ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    // Fetch from target
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers,
    });

    // Copy response headers
    const responseHeaders = new Headers();
    const contentType = response.headers.get('content-type');
    if (contentType) {
      responseHeaders.set('content-type', contentType);
    }
    const cacheControl = response.headers.get('cache-control');
    if (cacheControl) {
      responseHeaders.set('cache-control', cacheControl);
    }

    // Return the response data as an arrayBuffer
    const data = await response.arrayBuffer();

    return new NextResponse(data, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error(`[PokiProxy] Error proxying request:`, error);
    return new NextResponse(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
}
