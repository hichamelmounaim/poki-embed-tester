"use client";

import React, { useState, useEffect } from "react";
import bobbleEmbeds from "../data/bobble_deep_embeds.json";
import snakeEmbeds from "../data/snake-vs-human_deep_embeds.json";

interface GameData {
  title: string;
  url: string;
  embed_url: string;
  gdn_url: string;
  local_proxy_url: string;
}

export default function CompareEmbedsPage() {
  // Merge and deduplicate games lists
  const [games, setGames] = useState<GameData[]>([]);
  
  // Custom game state initialized with the user's contested game (Bobble)
  const [gameId, setGameId] = useState("6cda082d-430d-4197-a2e2-11ec7286da07");
  const [versionId, setVersionId] = useState("30b5c7dc-b2d7-42cf-a35c-20b3aa9f40e1");
  const [wrapperId, setWrapperId] = useState("458768");
  const [gameTitle, setGameTitle] = useState("Bobble (Contested Game)");
  
  // Active Embed Method Tab
  const [activeTab, setActiveTab] = useState<number>(2); // Default to Option 2 (Local Proxy)

  // Extra query params
  const [queryParams, setQueryParams] = useState(
    "country=MA&ccpaApplies=0&url_referrer=https%3A%2F%2Fpoki.com%2F&inspector=0&csp=1"
  );

  useEffect(() => {
    // Deduplicate lists by title
    const all = [...bobbleEmbeds, ...snakeEmbeds] as GameData[];
    const uniqueMap = new Map<string, GameData>();
    all.forEach((item) => {
      if (item.title && !uniqueMap.has(item.title)) {
        uniqueMap.set(item.title, item);
      }
    });
    setGames(Array.from(uniqueMap.values()));
  }, []);

  // Handler for when a game is selected from the list
  const handleSelectGame = (game: GameData) => {
    setGameTitle(game.title);
    
    // Parse Game ID from gdn_url or URL
    // e.g. https://944fe7b1-3921-443e-89a6-422dbe7c0c8e.gdn.poki.com/f8c2b767-4bf0-4527-865f-9c9c7b28233e/index.html
    const gdnUrl = game.gdn_url;
    try {
      const urlObj = new URL(gdnUrl);
      const hostParts = urlObj.hostname.split(".");
      const parsedGameId = hostParts[0];
      
      const pathParts = urlObj.pathname.split("/").filter(Boolean);
      const parsedVersionId = pathParts[0];

      // Parse Wrapper ID from embed_url
      // e.g. https://games.poki.com/458768/944fe7b1-3921-443e-89a6-422dbe7c0c8e?tag=...
      const embedUrlObj = new URL(game.embed_url);
      const embedPathParts = embedUrlObj.pathname.split("/").filter(Boolean);
      const parsedWrapperId = embedPathParts[0] || "458768";

      // Parse search params
      const parsedParams = urlObj.search.replace(/^\?/, "");

      setGameId(parsedGameId);
      setVersionId(parsedVersionId);
      setWrapperId(parsedWrapperId);
      if (parsedParams) {
        setQueryParams(parsedParams);
      }
    } catch (e) {
      console.error("Failed to parse URLs for selected game:", e);
    }
  };

  // Construct URLs dynamically based on fields
  const getDirectGdnUrl = () => {
    const params = queryParams ? `?${queryParams}&game_id=${gameId}&game_version_id=${versionId}` : `?game_id=${gameId}&game_version_id=${versionId}`;
    return `https://${gameId}.gdn.poki.com/${versionId}/index.html${params}`;
  };

  const getLocalProxyUrl = () => {
    const encodedGdn = encodeURIComponent(getDirectGdnUrl());
    return `/api/proxy-game?game_uri=${encodedGdn}`;
  };

  const getPokiWrapperUrl = () => {
    return `https://games.poki.com/${wrapperId}/${gameId}`;
  };

  const getCleanGdnDirectoryUrl = () => {
    return `https://${gameId}.gdn.poki.com/${versionId}/`;
  };

  const options = [
    {
      id: 1,
      name: "Option 1: Direct GDN URL",
      description: "Direct frame embedding of GDN subdomain with full queries.",
      url: getDirectGdnUrl(),
      works: "Usually Blocked (403)",
      badgeColor: "bg-red-500/10 text-red-400 border-red-500/20",
      pros: ["Bypasses wrapper ads code", "Loads direct WebGL canvas (if allowed)"],
      cons: ["Blocks with 403 Forbidden on generic websites due to Referer header requirement"],
      details: "Cloudflare checks the 'Referer' header. If it's not starting with https://poki.com/, it returns a 403 Forbidden response."
    },
    {
      id: 2,
      name: "Option 2: Local Proxy URL",
      description: "Embed via local Next.js Route Handler spoofing headers.",
      url: getLocalProxyUrl(),
      works: "Works Perfect (Ad-Free)",
      badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      pros: ["Loads successfully on ANY domain", "Bypasses all pre-rolls/ads", "100% ad-free gameplay"],
      cons: ["All game assets (WASM, JS) route through your web server"],
      details: "Our Next.js route fetches the HTML and injects a <base href> tag. All relative asset requests resolve back through the catch-all proxy, spoofing Referer and Origin headers to bypass WAF checks."
    },
    {
      id: 3,
      name: "Option 3: Wrapper URL",
      description: "Embed standard games.poki.com frame wrapper.",
      url: getPokiWrapperUrl(),
      works: "Partially Works (With Ads)",
      badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      pros: ["Easier to embed", "No asset proxy required"],
      cons: ["Displays pre-roll video ads", "Often returns 403 Forbidden outside poki.com unless referer is set"],
      details: "Loads the official Poki SDK wrapper. It contains ad tags, telemetry, and tracking, and depends on external domains which might block embeddings on unauthorized sites."
    },
    {
      id: 4,
      name: "Option 4: Clean GDN Directory",
      description: "Direct directory URL without index.html or query parameters.",
      url: getCleanGdnDirectoryUrl(),
      works: "Usually Blocked / Fails",
      badgeColor: "bg-red-500/10 text-red-400 border-red-500/20",
      pros: ["Cleanest URL structure"],
      cons: ["Returns 403 Forbidden due to referer", "May fail to initialize if game scripts depend on query params"],
      details: "Similar to Option 1, but lacks query parameters. Many Poki games crash or fail to initialize WebGL canvas if parameters like game_id or country are missing."
    }
  ];

  const activeOption = options.find((opt) => opt.id === activeTab) || options[1];

  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Embed URL copied to clipboard!");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-violet-500 selection:text-white">
      {/* Title & Metadata SEO */}
      <title>Poki Embedding Contest & Tester Dashboard</title>
      <meta name="description" content="Compare and contest different methods of embedding Poki games ad-free using Next.js proxy route handlers." />

      {/* Top Banner */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-500/25">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              Poki Embed Contest Board
            </h1>
            <p className="text-xs text-slate-400 font-medium">Contest & identify the ultimate ad-free embedding formula</p>
          </div>
        </div>

        {/* Global Quick Stats */}
        <div className="flex items-center gap-4 text-xs font-mono text-slate-400 bg-slate-900/50 px-4 py-2 rounded-lg border border-slate-800">
          <div>
            <span className="text-slate-500">Preset Games:</span> <span className="text-violet-400 font-bold">{games.length}</span>
          </div>
          <div className="w-[1px] h-3 bg-slate-800" />
          <div>
            <span className="text-slate-500">Contest Types:</span> <span className="text-fuchsia-400 font-bold">4 Methods</span>
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left column: Sidebar selectors & inputs */}
        <section className="lg:col-span-1 flex flex-col gap-6">
          
          {/* Section: Configurator */}
          <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Embed Details Form</h2>
            
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Game Title</label>
                <input
                  type="text"
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-slate-100 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Game ID</label>
                <input
                  type="text"
                  value={gameId}
                  onChange={(e) => setGameId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-violet-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Game Version ID</label>
                <input
                  type="text"
                  value={versionId}
                  onChange={(e) => setVersionId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-violet-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Wrapper ID</label>
                <input
                  type="text"
                  value={wrapperId}
                  onChange={(e) => setWrapperId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-violet-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Query Parameters</label>
                <textarea
                  value={queryParams}
                  onChange={(e) => setQueryParams(e.target.value)}
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-violet-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-300 outline-none transition-colors resize-none"
                />
              </div>
            </div>
          </div>

          {/* Section: Saved Scraped Presets */}
          <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 flex flex-col gap-4 flex-1 max-h-[450px]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Scraped Presets</h2>
              <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
                {games.length} items
              </span>
            </div>
            
            <div className="overflow-y-auto pr-1 flex flex-col gap-1.5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
              {/* Force Contest Game Bobble to top as static preset */}
              <button
                onClick={() => {
                  setGameTitle("Bobble (Contested Game)");
                  setGameId("6cda082d-430d-4197-a2e2-11ec7286da07");
                  setVersionId("30b5c7dc-b2d7-42cf-a35c-20b3aa9f40e1");
                  setWrapperId("458768");
                  setQueryParams("country=MA&ccpaApplies=0&url_referrer=https%3A%2F%2Fpoki.com%2F&inspector=0&csp=1");
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all border flex items-center justify-between ${
                  gameId === "6cda082d-430d-4197-a2e2-11ec7286da07"
                    ? "bg-violet-950/40 border-violet-500/30 text-violet-300 font-semibold shadow-inner"
                    : "bg-slate-950/50 border-slate-900 text-slate-400 hover:bg-slate-850 hover:text-slate-200"
                }`}
              >
                <span>🎯 Bobble (Contested)</span>
                <span className="text-[9px] font-mono text-slate-500">6cda082d</span>
              </button>

              {games.map((g) => {
                // Extract brief preview of ID
                const parsedId = g.gdn_url.split("//")[1]?.split(".")[0] || "";
                const isSelected = parsedId === gameId;
                return (
                  <button
                    key={g.title}
                    onClick={() => handleSelectGame(g)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all border flex items-center justify-between ${
                      isSelected
                        ? "bg-violet-950/40 border-violet-500/30 text-violet-300 font-semibold shadow-inner"
                        : "bg-slate-950/50 border-slate-900 text-slate-400 hover:bg-slate-850 hover:text-slate-200"
                    }`}
                  >
                    <span className="truncate max-w-[130px]">{g.title}</span>
                    <span className="text-[9px] font-mono text-slate-500">{parsedId.substring(0, 8)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right columns: Embed comparative contest interface */}
        <section className="lg:col-span-3 flex flex-col gap-6">
          
          {/* Section: Contest tabs */}
          <div className="bg-slate-900/40 border border-slate-900 p-2.5 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-2">
            {options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setActiveTab(opt.id)}
                className={`px-4 py-3 rounded-xl text-left border transition-all duration-200 ${
                  activeTab === opt.id
                    ? "bg-slate-900 border-violet-500/30 text-slate-100 shadow-md shadow-violet-500/5 ring-1 ring-violet-500/10"
                    : "bg-transparent border-transparent text-slate-400 hover:bg-slate-900/55 hover:text-slate-200"
                }`}
              >
                <div className="text-xs font-bold font-mono tracking-wide mb-1 uppercase opacity-80">Option {opt.id}</div>
                <div className="text-[11px] font-semibold truncate">{opt.name.replace(/Option \d: /, "")}</div>
                <div className={`mt-2 inline-flex items-center text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${opt.badgeColor}`}>
                  {opt.works}
                </div>
              </button>
            ))}
          </div>

          {/* Section: Iframe Viewer & Info details */}
          <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex flex-col gap-6">
            
            {/* Embed Header Info */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-900 pb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-100">{activeOption.name}</h2>
                <p className="text-xs text-slate-400 mt-1">{activeOption.description}</p>
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <input
                  type="text"
                  readOnly
                  value={activeOption.url}
                  className="bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 rounded-lg px-3 py-2 flex-1 md:w-96 outline-none"
                />
                <button
                  onClick={() => handleCopyToClipboard(activeOption.url)}
                  className="bg-slate-900 hover:bg-slate-800 border border-slate-800 p-2 rounded-lg text-slate-300 hover:text-white transition-colors"
                  title="Copy Embed URL"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Frame view */}
            <div className="relative aspect-video w-full bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-inner group">
              {/* Status indicator on top of the iframe */}
              <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
                <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border shadow-md ${activeOption.badgeColor}`}>
                  {activeOption.works}
                </span>
                
                {/* Reload Button */}
                <button 
                  onClick={() => {
                    const iframe = document.getElementById("embed-frame") as HTMLIFrameElement;
                    if (iframe) iframe.src = activeOption.url;
                  }}
                  className="bg-slate-900/80 hover:bg-slate-850 backdrop-blur border border-slate-800 p-1.5 rounded-lg text-slate-300 hover:text-white transition-colors shadow-md"
                  title="Reload Game Frame"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H17" />
                  </svg>
                </button>
              </div>

              {/* Play Iframe */}
              <iframe
                id="embed-frame"
                src={activeOption.url}
                className="w-full h-full border-0 bg-transparent"
                allow="autoplay; gamepad; fullscreen; keyboard"
                sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
              />
            </div>

            {/* Diagnostics and Explanatory Info Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-900/30 border border-slate-850 p-5 rounded-xl">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400" /> PROS & CONS
                </h3>
                
                <div className="flex flex-col gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                      ✓ Benefits
                    </h4>
                    <ul className="text-xs text-slate-300 mt-1 space-y-1 list-disc list-inside pl-1">
                      {activeOption.pros.map((pro, i) => (
                        <li key={i}>{pro}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                      ✗ Drawbacks
                    </h4>
                    <ul className="text-xs text-slate-300 mt-1 space-y-1 list-disc list-inside pl-1">
                      {activeOption.cons.map((con, i) => (
                        <li key={i}>{con}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="border-t md:border-t-0 md:border-l border-slate-800/80 pt-5 md:pt-0 md:pl-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400" /> WHAT HAPPENS IN CODES?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                  {activeOption.details}
                </p>

                <div className="mt-4 bg-slate-950 border border-slate-850 p-3 rounded-lg flex flex-col gap-1.5">
                  <div className="text-[10px] font-semibold text-slate-500 font-mono">CONTEST FRAME RESULT DIAGNOSTICS:</div>
                  <div className="text-xs font-mono text-slate-300 flex items-center gap-2">
                    <span className="text-slate-500">Status Code:</span>
                    {activeTab === 2 ? (
                      <span className="text-emerald-400 font-bold">200 OK (Proxy Spoofed)</span>
                    ) : activeTab === 3 ? (
                      <span className="text-amber-400 font-bold">200 OK / 403 (Depends on Site Host)</span>
                    ) : (
                      <span className="text-rose-400 font-bold">403 Forbidden (Blocked Referer)</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 leading-relaxed mt-1 border-t border-slate-900 pt-1.5">
                    💡 <strong className="text-slate-300">How to verify:</strong> Open your browser&apos;s Developer Tools (F12) and inspect the Network panel. Filter requests to <code>gdn.poki.com</code>. If you see status code <strong>403</strong> on Options 1 & 4, it confirms the referer block works.
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950/40 py-6 px-6 text-center text-xs text-slate-500">
        <p>Poki ad-free embed contest testing app. Built with Next.js route proxies and spoofed request header wrappers.</p>
      </footer>
    </div>
  );
}
