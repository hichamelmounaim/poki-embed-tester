import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const gameUri = searchParams.get('game_uri');

    if (!gameUri) {
      return new NextResponse(
        JSON.stringify({ error: 'Missing game_uri query parameter' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }

    // Parse the game URI
    const targetUrl = new URL(gameUri);
    const hostname = targetUrl.hostname;
    const pathname = targetUrl.pathname;

    // Compute directory path for <base href> tag
    let directory = '/';
    const lastSlashIndex = pathname.lastIndexOf('/');
    if (lastSlashIndex !== -1) {
      directory = pathname.substring(0, lastSlashIndex + 1);
    }

    // Set headers to spoof Poki referer and Origin
    const headers = new Headers();
    headers.set('Referer', 'https://poki.com/');
    headers.set('Origin', 'https://poki.com');
    headers.set(
      'User-Agent',
      request.headers.get('user-agent') ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    // Fetch the HTML content
    const response = await fetch(gameUri, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      return new NextResponse(
        `Failed to fetch game entry HTML. Target returned status ${response.status}`,
        { status: response.status }
      );
    }

    let html = await response.text();

    // Inject base href pointing to our asset proxy
    const baseHref = `/api/poki-proxy/${hostname}${directory}`;
    const headMatch = html.match(/<head[^>]*>/i);
    if (headMatch && headMatch.index !== undefined) {
      const insertIndex = headMatch.index + headMatch[0].length;
      html =
        html.slice(0, insertIndex) +
        `\n<base href="${baseHref}">\n` +
        html.slice(insertIndex);
    } else {
      html = `<base href="${baseHref}">\n` + html;
    }

    return new NextResponse(html, {
      status: response.status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      },
    });
  } catch (error: any) {
    console.error(`[ProxyGame] Error proxying game entry:`, error);
    return new NextResponse(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    );
  }
}
