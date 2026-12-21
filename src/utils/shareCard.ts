function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

export async function generateAndDownloadShareCard(rawText: string): Promise<"shared" | "downloaded"> {
  const cleanText = rawText
    .replace(/```[\s\S]*?```/g, "[Code Snippet]")
    .replace(/\*\*/g, "")
    .replace(/#{1,6}\s+/g, "")
    .trim();

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas unavailable.");
  }

  // Deep RGB dark gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, "#050814");
  bg.addColorStop(0.5, "#0B1024");
  bg.addColorStop(1, "#060412");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle ambient glow blobs
  const glowA = ctx.createRadialGradient(200, 180, 30, 200, 180, 460);
  glowA.addColorStop(0, "rgba(34,211,238,0.22)");
  glowA.addColorStop(1, "rgba(34,211,238,0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, 1080, 1080);

  const glowB = ctx.createRadialGradient(880, 860, 40, 880, 860, 480);
  glowB.addColorStop(0, "rgba(168,85,247,0.24)");
  glowB.addColorStop(1, "rgba(168,85,247,0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, 1080, 1080);

  // Outer RGB border
  const borderGrad = ctx.createLinearGradient(60, 60, 1020, 1020);
  borderGrad.addColorStop(0, "#22d3ee");
  borderGrad.addColorStop(0.33, "#a855f7");
  borderGrad.addColorStop(0.66, "#ec4899");
  borderGrad.addColorStop(1, "#10b981");
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(48, 48, 984, 984, 48);
  ctx.stroke();

  // FV Cosmic Emblem
  const emblemGrad = ctx.createLinearGradient(104, 104, 196, 196);
  emblemGrad.addColorStop(0, "#22d3ee");
  emblemGrad.addColorStop(1, "#a855f7");
  ctx.fillStyle = emblemGrad;
  ctx.beginPath();
  ctx.arc(150, 150, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#040712";
  ctx.beginPath();
  ctx.arc(150, 150, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FV", 150, 151);

  // Header brand
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillText("Future Verse AI", 220, 136);
  ctx.fillStyle = "#67e8f9";
  ctx.font = "500 22px system-ui, sans-serif";
  ctx.fillText("SMART AI COMPANION · v3.0", 220, 174);

  // Inner glass card
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(96, 240, 888, 610, 32);
  ctx.fill();
  ctx.stroke();

  // Quote text
  ctx.fillStyle = "#f1f5f9";
  ctx.font = "500 34px 'Noto Sans Devanagari', system-ui, sans-serif";
  ctx.textBaseline = "top";
  const lines = wrapLines(ctx, cleanText || "Future Verse AI", 790, 10);
  const lineHeight = 52;
  const totalHeight = lines.length * lineHeight;
  let y = 240 + Math.max(56, (610 - totalHeight) / 2);
  for (const l of lines) {
    ctx.fillText(l, 145, y);
    y += lineHeight;
  }

  // Footer attribution
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 24px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Future Verse AI — Developed by Ayan", 104, 932);
  ctx.fillStyle = "#34d399";
  ctx.textAlign = "right";
  ctx.fillText("future-verse.ai", 976, 932);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Could not generate share card image.");
  }

  const file = new File([blob], "future-verse-ai-card.png", { type: "image/png" });
  if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: "Future Verse AI",
        text: cleanText.slice(0, 140),
        files: [file],
      });
      return "shared";
    } catch {
      // User dismissed share sheet -> fall back to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `future-verse-card-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
