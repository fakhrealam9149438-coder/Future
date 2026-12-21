export async function processYouTubeRequest(body, env = process.env) {
  const safeEnv = env && typeof env === "object" ? env : {};
  const ytKey = String(safeEnv.YOUTUBE_API_KEY || (typeof process !== "undefined" ? process.env?.YOUTUBE_API_KEY : "") || "").trim();

  if (!ytKey || ytKey === "MY_YOUTUBE_API_KEY") {
    return {
      status: 503,
      payload: {
        error: "YOUTUBE_API_KEY is not configured yet.",
        setupGuide:
          "Google Cloud Console mein 'YouTube Data API v3' enable karein, API key banayein, aur hosting Environment Variables (Netlify / AI Studio Secrets) mein YOUTUBE_API_KEY add karein.",
        missingKey: true,
      },
    };
  }

  const mode = body?.mode === "trending" ? "trending" : body?.mode === "search" ? "search" : "channel";
  const query = typeof body?.query === "string" ? body.query.trim().slice(0, 120) : "";
  const regionCode = typeof body?.regionCode === "string" && /^[A-Z]{2}$/i.test(body.regionCode.trim())
    ? body.regionCode.trim().toUpperCase()
    : "IN";

  try {
    if (mode === "trending") {
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&regionCode=${encodeURIComponent(regionCode)}&maxResults=8&key=${encodeURIComponent(ytKey)}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (!resp.ok) {
        return {
          status: resp.status || 502,
          payload: { error: data?.error?.message || `YouTube API HTTP ${resp.status}` },
        };
      }
      const videos = Array.isArray(data?.items)
        ? data.items.map((item) => ({
            id: item.id,
            title: item.snippet?.title || "",
            channelTitle: item.snippet?.channelTitle || "",
            thumbnail:
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url ||
              "",
            viewCount: item.statistics?.viewCount || "0",
            likeCount: item.statistics?.likeCount || "0",
            publishedAt: item.snippet?.publishedAt || "",
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id)}`,
          }))
        : [];
      return { status: 200, payload: { mode: "trending", regionCode, videos } };
    }

    if (mode === "search") {
      if (!query) {
        return { status: 400, payload: { error: "Please enter a search topic for YouTube videos." } };
      }
      const sUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=viewCount&maxResults=8&q=${encodeURIComponent(query)}&key=${encodeURIComponent(ytKey)}`;
      const sResp = await fetch(sUrl);
      const sData = await sResp.json();
      if (!sResp.ok) {
        return {
          status: sResp.status || 502,
          payload: { error: sData?.error?.message || `YouTube Search HTTP ${sResp.status}` },
        };
      }
      const ids = (sData?.items || []).map((i) => i.id?.videoId).filter(Boolean);
      let statsMap = {};
      if (ids.length > 0) {
        const stResp = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(ids.join(","))}&key=${encodeURIComponent(ytKey)}`
        );
        const stData = await stResp.json();
        if (stResp.ok && Array.isArray(stData?.items)) {
          for (const it of stData.items) {
            statsMap[it.id] = it.statistics || {};
          }
        }
      }
      const videos = (sData?.items || []).map((item) => {
        const vid = item.id?.videoId || "";
        return {
          id: vid,
          title: item.snippet?.title || "",
          channelTitle: item.snippet?.channelTitle || "",
          thumbnail:
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.default?.url ||
            "",
          viewCount: statsMap[vid]?.viewCount || "0",
          likeCount: statsMap[vid]?.likeCount || "0",
          publishedAt: item.snippet?.publishedAt || "",
          url: `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`,
        };
      });
      return { status: 200, payload: { mode: "search", query, videos } };
    }

    // Channel stats mode (supports @handle, UC... channel ID, or channel name)
    if (!query) {
      return { status: 400, payload: { error: "Please enter a YouTube channel name, @handle, or ID." } };
    }

    let channelId = "";
    if (/^UC[A-Za-z0-9_-]{20,}$/.test(query)) {
      channelId = query;
    } else if (query.startsWith("@")) {
      const hResp = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=${encodeURIComponent(query.slice(1))}&key=${encodeURIComponent(ytKey)}`
      );
      const hData = await hResp.json();
      if (hResp.ok && hData?.items?.[0]?.id) {
        channelId = hData.items[0].id;
      }
    }

    if (!channelId) {
      const sResp = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=1&q=${encodeURIComponent(query)}&key=${encodeURIComponent(ytKey)}`
      );
      const sData = await sResp.json();
      if (!sResp.ok) {
        return {
          status: sResp.status || 502,
          payload: { error: sData?.error?.message || `YouTube Channel Search HTTP ${sResp.status}` },
        };
      }
      channelId = sData?.items?.[0]?.id?.channelId || sData?.items?.[0]?.snippet?.channelId || "";
    }

    if (!channelId) {
      return { status: 404, payload: { error: `"${query}" ke liye koi public YouTube channel nahi mila.` } };
    }

    const cResp = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(channelId)}&key=${encodeURIComponent(ytKey)}`
    );
    const cData = await cResp.json();
    if (!cResp.ok) {
      return {
        status: cResp.status || 502,
        payload: { error: cData?.error?.message || `YouTube Channel HTTP ${cResp.status}` },
      };
    }
    const ch = cData?.items?.[0];
    if (!ch) {
      return { status: 404, payload: { error: "Channel details not found." } };
    }

    return {
      status: 200,
      payload: {
        mode: "channel",
        channel: {
          id: ch.id,
          title: ch.snippet?.title || "",
          description: (ch.snippet?.description || "").slice(0, 320),
          customUrl: ch.snippet?.customUrl || "",
          thumbnail:
            ch.snippet?.thumbnails?.medium?.url ||
            ch.snippet?.thumbnails?.default?.url ||
            "",
          publishedAt: ch.snippet?.publishedAt || "",
          subscriberCount: ch.statistics?.subscriberCount || "0",
          hiddenSubscriberCount: Boolean(ch.statistics?.hiddenSubscriberCount),
          viewCount: ch.statistics?.viewCount || "0",
          videoCount: ch.statistics?.videoCount || "0",
          url: `https://www.youtube.com/channel/${encodeURIComponent(ch.id)}`,
        },
      },
    };
  } catch (err) {
    return {
      status: 502,
      payload: {
        error: err instanceof Error ? err.message : "YouTube API request failed.",
      },
    };
  }
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Only POST allowed." });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const out = await processYouTubeRequest(body, process.env);
  return res.status(out.status).json(out.payload);
}
