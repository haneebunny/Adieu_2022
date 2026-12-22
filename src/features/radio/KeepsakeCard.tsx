import { MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { PHOTO_CHAPTER } from "../journal/questions";
import type { SkyPoint } from "../journal/sky/skyStore";
import type { ReflectionRecord } from "../record/types";
import { fitText, keepsakeData, KeepsakeData, Measure, skyToCard, wrapLines } from "./keepsake";
import styles from "./keepsake.module.css";
import { createRng } from "./rng";

/**
 * 기념 카드 「오늘의 방송표」. 1080×1350 캔버스에 그려 <img>로 보여 주고, "카드 저장하기"로 공유·다운로드한다.
 * 배경은 같은 출처의 밤 그림만 쓴다. 사용자 사진(Cloudinary)은 캔버스를 오염시키므로 넣지 않는다.
 */

const W = 1080;
const H = 1350;
const CREAM = "#f3e6c8";
const GOLD = "#f2c46b";
const BG = "#070605";
const MYEONG = '"Nanum Myeongjo", serif';
const BATANG = '"Gowun Batang", serif';
const FILE_NAME = "adieu-2026.png";
const SHARE_TITLE = "Adieu FM 20.26";
const SITE = "adieu-2026-hani.vercel.app";

const SKY_TOP = 240;
const SKY_HEIGHT = 380;

type Props = { record: ReflectionRecord; skyPoints?: SkyPoint[] };
type SaveState = "idle" | "shared" | "downloaded" | "hint";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 한글 웹폰트는 글자 범위별로 쪼개져 있어서, 카드에 쓸 글자를 직접 불러 둔 뒤 그린다 */
async function loadFonts(text: string): Promise<void> {
  const fonts = typeof document !== "undefined" ? document.fonts : null;
  if (!fonts) return;
  const specs = [`800 60px ${MYEONG}`, `700 40px ${MYEONG}`, `700 26px ${BATANG}`, `400 26px ${BATANG}`];
  const all = Promise.all(specs.map((s) => fonts.load(s, text).catch(() => [] as FontFace[]))).then(() => fonts.ready);
  await Promise.race([all, wait(5000)]);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function measureWith(ctx: CanvasRenderingContext2D, font: string): Measure {
  return (t: string) => {
    ctx.font = font;
    return ctx.measureText(t).width;
  };
}

/** 자간을 둔 글자(라벨·킥커·바닥글). canvas letterSpacing은 Safari에서 늦게 들어와 글자마다 그린다 */
function spacedWidth(ctx: CanvasRenderingContext2D, text: string, spacing: number): number {
  const chars = Array.from(text);
  return chars.reduce((s, ch) => s + ctx.measureText(ch).width, 0) + spacing * Math.max(0, chars.length - 1);
}
function drawSpaced(ctx: CanvasRenderingContext2D, text: string, left: number, y: number, spacing: number) {
  let x = left;
  ctx.textAlign = "left";
  Array.from(text).forEach((ch) => {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + spacing;
  });
}
function drawSpacedCenter(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number): number {
  const w = spacedWidth(ctx, text, spacing);
  drawSpaced(ctx, text, cx - w / 2, y, spacing);
  return w;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (img && img.naturalWidth) {
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  // 어둡게: filter 대신 덮개(Safari 캔버스는 filter를 늦게 지원했다)
  ctx.fillStyle = "rgba(7, 6, 5, 0.64)";
  ctx.fillRect(0, 0, W, H);
  const top = ctx.createLinearGradient(0, 0, 0, 280);
  top.addColorStop(0, "rgba(7, 6, 5, 0.55)");
  top.addColorStop(1, "rgba(7, 6, 5, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 280);
  const low = ctx.createLinearGradient(0, 560, 0, H);
  low.addColorStop(0, "rgba(7, 6, 5, 0)");
  low.addColorStop(0.3, "rgba(7, 6, 5, 0.5)");
  low.addColorStop(1, "rgba(7, 6, 5, 0.86)");
  ctx.fillStyle = low;
  ctx.fillRect(0, 560, W, H - 560);
  // 비네트
  const v = ctx.createRadialGradient(W / 2, H * 0.47, 360, W / 2, H * 0.47, 940);
  v.addColorStop(0, "rgba(0, 0, 0, 0)");
  v.addColorStop(1, "rgba(0, 0, 0, 0.72)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

function drawFireflies(ctx: CanvasRenderingContext2D, sky: SkyPoint[]) {
  const rng = createRng("keepsake-sky");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  sky.forEach((p) => {
    const { x, y } = skyToCard(p, W, SKY_TOP, SKY_HEIGHT);
    const k = rng();
    const halo = 34 + k * 26;
    const core = 4.5 + k * 3.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
    g.addColorStop(0, "rgba(255, 214, 130, 0.55)");
    g.addColorStop(0.25, "rgba(242, 176, 80, 0.22)");
    g.addColorStop(1, "rgba(242, 160, 60, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, halo, 0, Math.PI * 2);
    ctx.fill();
    const c = ctx.createRadialGradient(x, y, 0, x, y, core);
    c.addColorStop(0, "rgba(255, 248, 225, 1)");
    c.addColorStop(0.6, "rgba(255, 220, 150, 0.95)");
    c.addColorStop(1, "rgba(242, 196, 107, 0)");
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, core, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawKicker(ctx: CanvasRenderingContext2D, y: number) {
  ctx.textBaseline = "middle";
  ctx.font = `700 34px ${BATANG}`;
  const label = "Adieu FM 20.26";
  const spacing = 4;
  const tw = spacedWidth(ctx, label, spacing);
  ctx.font = `700 19px ${BATANG}`;
  const pillText = "ON AIR";
  const pw = spacedWidth(ctx, pillText, 3) + 30;
  const ph = 36;
  const gap = 20;
  const left = (W - (tw + gap + pw)) / 2;
  ctx.font = `700 34px ${BATANG}`;
  ctx.fillStyle = GOLD;
  drawSpaced(ctx, label, left, y, spacing);
  const px = left + tw + gap;
  ctx.save();
  ctx.shadowColor = "rgba(230, 60, 45, 0.7)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#c9372c";
  roundRect(ctx, px, y - ph / 2, pw, ph, ph / 2);
  ctx.fill();
  ctx.restore();
  ctx.font = `700 19px ${BATANG}`;
  ctx.fillStyle = "#fff3e2";
  drawSpaced(ctx, pillText, px + 15, y + 1, 3);
}

function drawDivider(ctx: CanvasRenderingContext2D, y: number) {
  const g = ctx.createLinearGradient(260, 0, W - 260, 0);
  g.addColorStop(0, "rgba(242, 196, 107, 0)");
  g.addColorStop(0.5, "rgba(242, 196, 107, 0.7)");
  g.addColorStop(1, "rgba(242, 196, 107, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(260, y - 1, W - 520, 2);
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
}

type Section = { label: string; font: (size: number) => string; color: string; glow: boolean; size: number; lines: string[]; lh: number };

const LABEL_H = 30;
const LABEL_GAP = 20;

function buildSections(ctx: CanvasRenderingContext2D, d: KeepsakeData): Section[] {
  const out: Section[] = [];
  const at = (font: (s: number) => string) => (s: number) => measureWith(ctx, font(s));
  if (d.title) {
    const font = (s: number) => `800 ${s}px ${MYEONG}`;
    // 한 줄에 들어가면 크게, 아니면 두 줄로 조금 작게
    let fit = fitText(at(font), d.title, 880, 1, [100, 88, 76, 66]);
    if (fit.lines.length !== 1 || fit.lines[0] !== d.title.replace(/\s+/g, " ").trim()) {
      fit = fitText(at(font), d.title, 880, 2, [62, 54, 46]);
    }
    out.push({ label: "올해의 한 마디", font, color: GOLD, glow: true, size: fit.size, lines: fit.lines, lh: 1.24 });
  }
  if (d.song) {
    const font = (s: number) => `700 ${s}px ${MYEONG}`;
    const fit = fitText(at(font), d.song, 860, 2, [46, 40, 34]);
    out.push({ label: "신청곡", font, color: CREAM, glow: false, size: fit.size, lines: fit.lines, lh: 1.3 });
  }
  if (d.thanksTop) {
    const font = (s: number) => `700 ${s}px ${MYEONG}`;
    const fit = fitText(at(font), d.thanksTop, 860, 1, [52, 44, 36]);
    out.push({ label: "고마운 사람 1위", font, color: CREAM, glow: false, size: fit.size, lines: fit.lines, lh: 1.25 });
  }
  return out;
}

function drawSections(ctx: CanvasRenderingContext2D, sections: Section[], top: number, bottom: number) {
  if (!sections.length) return;
  const heights = sections.map((s) => LABEL_H + LABEL_GAP + s.lines.length * s.size * s.lh);
  const content = heights.reduce((a, b) => a + b, 0);
  const avail = bottom - top;
  const gap = sections.length > 1 ? Math.max(26, Math.min(64, (avail - content) / (sections.length - 1))) : 0;
  const total = content + gap * (sections.length - 1);
  let y = top + Math.max(0, (avail - total) / 2);
  ctx.textBaseline = "top";
  sections.forEach((s, i) => {
    // 라벨: 고운바탕, 자간, 양옆 짧은 선
    ctx.font = `700 26px ${BATANG}`;
    ctx.fillStyle = "rgba(243, 230, 200, 0.62)";
    const lw = drawSpacedCenter(ctx, s.label, W / 2, y, 4);
    ctx.fillStyle = "rgba(242, 196, 107, 0.45)";
    ctx.fillRect(W / 2 - lw / 2 - 52, y + 14, 34, 1.5);
    ctx.fillRect(W / 2 + lw / 2 + 18, y + 14, 34, 1.5);
    let ly = y + LABEL_H + LABEL_GAP;
    ctx.save();
    if (s.glow) {
      ctx.shadowColor = "rgba(242, 196, 107, 0.45)";
      ctx.shadowBlur = 26;
    }
    ctx.font = s.font(s.size);
    ctx.fillStyle = s.color;
    ctx.textAlign = "center";
    s.lines.forEach((line) => {
      ctx.fillText(line, W / 2, ly);
      ly += s.size * s.lh;
    });
    ctx.restore();
    y += heights[i] + gap;
  });
}

function drawCard(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, d: KeepsakeData) {
  drawBackground(ctx, img);
  drawFireflies(ctx, d.sky);

  // 안쪽 금색 테두리
  ctx.strokeStyle = "rgba(242, 196, 107, 0.22)";
  ctx.lineWidth = 2;
  roundRect(ctx, 30, 30, W - 60, H - 60, 22);
  ctx.stroke();

  drawKicker(ctx, 112);

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const headFont = (s: number) => `800 ${s}px ${MYEONG}`;
  const head = d.name ? `${d.name} 님 편` : "오늘의 방송표";
  const headFit = fitText((s) => measureWith(ctx, headFont(s)), head, 900, 1, [62, 54, 46, 40]);
  ctx.font = headFont(headFit.size);
  ctx.fillStyle = CREAM;
  ctx.fillText(headFit.lines[0] || "", W / 2, 198);

  const sections = buildSections(ctx, d);
  if (sections.length) drawDivider(ctx, 652); // 비어 있는 카드에 선만 남지 않게
  drawSections(ctx, sections, 700, 1200);

  ctx.textBaseline = "middle";
  ctx.font = `400 28px ${BATANG}`;
  ctx.fillStyle = "rgba(243, 230, 200, 0.74)";
  drawSpacedCenter(ctx, d.date, W / 2, 1252, 2);
  ctx.font = `400 22px ${BATANG}`;
  ctx.fillStyle = "rgba(243, 230, 200, 0.46)";
  drawSpacedCenter(ctx, SITE, W / 2, 1290, 1.5);
}

function isIOSInApp(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/i.test(ua);
  return ios && /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps|everytimeApp|; wv\)/i.test(ua);
}

type ShareNavigator = Navigator & {
  canShare?: (data: { files?: File[] }) => boolean;
  share?: (data: { files?: File[]; title?: string }) => Promise<void>;
};

export default function KeepsakeCard({ record, skyPoints }: Props) {
  const data = useMemo(() => keepsakeData(record, skyPoints || []), [record, skyPoints]);
  const dataKey = JSON.stringify(data);
  const [src, setSrc] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [save, setSave] = useState<SaveState>("idle");
  const fileRef = useRef<File | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const d: KeepsakeData = JSON.parse(dataKey);
    (async () => {
      const text = ["Adieu FM 20.26 ON AIR 오늘의 방송표 님 편 올해의 한 마디 신청곡 고마운 사람 1위 …", SITE, d.date, d.name, d.title, d.song, d.thanksTop]
        .filter(Boolean)
        .join(" ");
      const [img] = await Promise.all([loadImage(PHOTO_CHAPTER.image), loadFonts(text)]);
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawCard(ctx, img, d);
      let url: string;
      try {
        url = canvas.toDataURL("image/png");
      } catch {
        return; // 오염된 캔버스(일어나면 안 된다)
      }
      if (cancelled) return;
      setSrc(url);
      // 공유는 클릭 안에서 바로 불러야 하므로 파일을 미리 만들어 둔다
      canvas.toBlob((blob) => {
        if (cancelled || !blob) return;
        try {
          fileRef.current = new File([blob], FILE_NAME, { type: "image/png" });
        } catch {
          fileRef.current = null;
        }
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = URL.createObjectURL(blob);
      }, "image/png");
    })();
    return () => {
      cancelled = true;
    };
  }, [dataKey]);

  useEffect(
    () => () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    },
    []
  );

  const download = (): boolean => {
    const href = blobUrlRef.current || src;
    if (!href) return false;
    try {
      if (!("download" in HTMLAnchorElement.prototype)) return false;
      const a = document.createElement("a");
      a.href = href;
      a.download = FILE_NAME;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    } catch {
      return false;
    }
  };

  const fallback = () => {
    // iOS 인앱 브라우저(카카오톡 등)는 다운로드를 조용히 막는다 → 길게 눌러 저장 안내
    if (!isIOSInApp() && download()) setSave("downloaded");
    else setSave("hint");
  };

  const onSave = (e: MouseEvent) => {
    e.stopPropagation();
    if (!src) return;
    const nav = navigator as ShareNavigator;
    const file = fileRef.current;
    let canShareFiles = false;
    try {
      canShareFiles = !!(file && nav.canShare && nav.share && nav.canShare({ files: [file] }));
    } catch {
      canShareFiles = false;
    }
    if (canShareFiles) {
      nav
        .share({ files: [file], title: SHARE_TITLE })
        .then(() => setSave("shared"))
        .catch((err: { name?: string }) => {
          if (err && err.name === "AbortError") return; // 사용자가 공유 시트를 닫았다
          fallback();
        });
      return;
    }
    fallback();
  };

  return (
    <div className={styles.wrap} onClick={(e) => e.stopPropagation()} data-save={save}>
      <div className={styles.frame}>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={`${styles.image} ${shown ? styles.shown : ""}`}
            src={src}
            alt={`오늘의 방송표 카드${data.name ? ` — ${data.name} 님 편` : ""}`}
            width={W}
            height={H}
            onLoad={() => setShown(true)}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>
      <button type="button" className={styles.button} onClick={onSave} disabled={!src}>
        카드 저장하기
      </button>
      {save === "hint" && (
        <p className={styles.hint} role="status">
          이미지를 길게 눌러 저장하세요
        </p>
      )}
    </div>
  );
}
