import { loadContentCatalog } from "../src/lib/content/loader";

interface LinkCheckEntry {
  kind: "resource" | "problem";
  id: string;
  url: string;
  verifyNote?: string;
}

async function checkUrl(url: string): Promise<{ status: number | string; ok: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "RoadMentor-LinkChecker/1.0" },
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "RoadMentor-LinkChecker/1.0" },
      });
    }
    // Many platforms (e.g. LeetCode/Cloudflare) return 403 to bots even when live for browsers
    const ok = res.status < 400 || res.status === 403 || res.status === 429;
    return { status: res.status, ok };
  } catch (err) {
    return {
      status: err instanceof Error ? err.message : "NetworkError",
      ok: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const catalog = loadContentCatalog(true);
  const entries: LinkCheckEntry[] = [
    ...Object.values(catalog.resourcesById).map((r) => ({
      kind: "resource" as const,
      id: r.id,
      url: r.url,
      verifyNote: r.verifyNote,
    })),
    ...Object.values(catalog.problemsById).map((p) => ({
      kind: "problem" as const,
      id: p.id,
      url: p.url,
      verifyNote: p.verifyNote,
    })),
  ];

  console.log(`Checking ${entries.length} content URLs...`);
  const broken: Array<LinkCheckEntry & { status: number | string }> = [];
  const todoMarked = entries.filter((e) => e.verifyNote?.includes("TODO"));

  const batchSize = 6;
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (entry) => ({ entry, res: await checkUrl(entry.url) }))
    );
    for (const { entry, res } of results) {
      if (!res.ok) {
        broken.push({ ...entry, status: res.status });
      }
    }
  }

  console.log(`Checked ${entries.length} links.`);
  console.log(`Marked TODO: verify: ${todoMarked.length}`);
  if (broken.length > 0) {
    console.warn(`Broken or unreachable (${broken.length}):`);
    for (const b of broken) {
      console.warn(` - [${b.kind}] ${b.id}: ${b.url} -> ${b.status}`);
    }
    if (process.argv.includes("--strict")) {
      process.exit(1);
    }
  } else {
    console.log("All checked URLs responded cleanly.");
  }
}

main();

