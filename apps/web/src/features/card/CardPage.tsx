import { ArrowLeft, DownloadSimple, LinkBreak, LinkSimple, ShareNetwork } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  createShareArtifact,
  getContextualReading,
  revokeShareArtifact,
  type DailyNote,
  type ShareArtifact,
  type ShareFormat,
} from "../../shared/api/client";
import { dailyAngleHandoff } from "../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey, getDailyNoteForContext } from "../../shared/astro/dailyContext";
import { noteSpecFromNote, shareCopy } from "./noteCardSvg";
import { shareArtAlt } from "./shareArt";
import { ShareArtPreview } from "./ShareArtPreview";
import { useSaveGuard } from "./useSaveGuard";
import { useShareArt } from "./useShareArt";

function shareUrl(artifact: ShareArtifact): string | null {
  if (!artifact.public_path) return null;
  return new URL(artifact.public_path, window.location.origin).toString();
}

export function CardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const noteQuery = useQuery({ queryKey: dailyContextQueryKey("auto"), queryFn: ({ signal }) => getDailyNoteForContext("auto", signal) });
  // The angle comes from memory, never from the address (US-03 AC23, #1367); an old `?context=` is ignored.
  // This page always shows the plain wording. When Trang chủ was in another wording, only the angle is
  // taken from memory and the plain reading for it is fetched here, kept in this page's state only.
  // Old data that is still being checked, or whose check failed (yesterday's note from the cache), is not a
  // reason to forget the angle, and not something to share in its place: wait, or say so and offer a retry.
  const revalidating = dailyAngleHandoff.unverified(noteQuery);
  const noteIdentity = dailyAngleHandoff.noteIdentityOf(noteQuery);
  const heldAngle = dailyAngleHandoff.readAngle(queryClient, noteIdentity);
  const heldPlain = heldAngle?.vibe === "direct" ? heldAngle : null;
  const wantedAngle = heldAngle && !heldPlain ? heldAngle.context : null;
  const wantedKey = wantedAngle && noteIdentity ? `${noteIdentity}:${wantedAngle}` : null;
  const [attempt, setAttempt] = useState(0);
  const [fetchedAngle, setFetchedAngle] = useState<{ key: string; attempt: number; projection: DailyNote["reading_projection"] | null } | null>(null);
  useEffect(() => {
    if (!wantedAngle || !wantedKey) return undefined;
    const controller = new AbortController();
    getContextualReading(wantedAngle, controller.signal)
      .then((projection) => setFetchedAngle({ key: wantedKey, attempt, projection }))
      .catch(() => { if (!controller.signal.aborted) setFetchedAngle({ key: wantedKey, attempt, projection: null }); });
    return () => controller.abort();
  }, [wantedAngle, wantedKey, attempt]);
  const fetched = wantedKey && fetchedAngle?.key === wantedKey && fetchedAngle.attempt === attempt ? fetchedAngle : null;
  // The chosen angle could not be fetched: say so and offer a retry. The card never silently becomes
  // another reading than the one the person chose (US-05 AC-GWT-08).
  const angleFailed = Boolean(fetched && !fetched.projection);
  const shownNote = revalidating || (wantedKey && !fetched) || angleFailed
    ? undefined
    : heldPlain?.note
      ?? (wantedAngle && fetched?.projection && noteQuery.data ? { ...noteQuery.data, reading_projection: fetched.projection } : noteQuery.data);
  const [format, setFormat] = useState<ShareFormat>("story_9_16");
  const [artifact, setArtifact] = useState<ShareArtifact | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const createMutation = useMutation({
    mutationFn: () => {
      if (!shownNote) throw new Error("Missing daily note");
      return createShareArtifact(shownNote.id, format, shownNote.reading_projection?.active.revision_id ?? null);
    },
    onSuccess: (payload) => {
      setArtifact(payload);
      setMessage("Link chia sẻ đã được tạo. Không kèm ngày/giờ/nơi sinh.");
    },
    onError: () => setMessage("Chưa tạo được link chia sẻ. Thử lại sau một nhịp nhé."),
  });
  const revokeMutation = useMutation({
    mutationFn: () => {
      if (!artifact) throw new Error("Missing share artifact");
      return revokeShareArtifact(artifact.id);
    },
    onSuccess: () => {
      setArtifact(null);
      setMessage("Link đã được thu hồi. Người có link cũ không thể mở lại.");
    },
    onError: () => setMessage("Chưa thu hồi được link. Thử lại khi có kết nối nhé."),
  });

  useEffect(() => setArtifact(null), [format]);

  const note = shownNote;
  const copy = note ? shareCopy(note) : null;
  const spec = useMemo(() => (note ? noteSpecFromNote(note) : null), [note]);
  const art = useShareArt(spec, format);
  const startSave = useSaveGuard(art.svg);
  const fileName = `la-lanh-note-${format}.png`;

  const download = async () => {
    if (!art.ready) return;
    const stale = startSave();
    try {
      const file = await art.pngFile(fileName);
      if (stale()) return;
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage("Card PNG đã được tải về.");
    } catch {
      if (stale()) return;
      setMessage("Chưa dựng được ảnh. Preview vẫn được giữ để bạn thử lại.");
    }
  };

  const share = async () => {
    if (!note || !art.ready) return;
    const stale = startSave();
    let drawn = false;
    try {
      const file = await art.pngFile(fileName);
      if (stale()) return;
      drawn = true;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Lá Lành · ${shareCopy(note).title}` });
        setMessage("Card đã sẵn sàng bay đi.");
      } else {
        await download();
      }
    } catch (error) {
      if (!drawn && stale()) return;
      if (error instanceof DOMException && error.name === "AbortError") setMessage("Bạn đã đóng bảng chia sẻ. Card vẫn còn nguyên.");
      else setMessage("Chưa chia sẻ được. Hãy tải card và gửi thủ công nhé.");
    }
  };

  const copyLink = async () => {
    if (!artifact) {
      createMutation.mutate();
      return;
    }
    const url = shareUrl(artifact);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Đã copy link chia sẻ.");
    } catch {
      setMessage("Trình duyệt chưa cho copy. Bạn có thể chọn và sao chép link thủ công.");
    }
  };

  return (
    <main className="flow-page card-page">
      <header className="flow-header uv-topbar">
        <button aria-label="Quay lại" className="icon-button uv-topbar__icon" onClick={() => void navigate(-1)} type="button"><ArrowLeft /></button>
        <span className="uv-topbar__title">Chia sẻ thẻ</span>
        <span aria-hidden="true" className="uv-topbar__spacer" />
      </header>
      <section className="format-toggle" aria-label="Khung thẻ">
        <button aria-pressed={format === "story_9_16"} className={format === "story_9_16" ? "is-active" : ""} onClick={() => setFormat("story_9_16")} type="button">Khung dọc</button>
        <button aria-pressed={format === "square_1_1"} className={format === "square_1_1" ? "is-active" : ""} onClick={() => setFormat("square_1_1")} type="button">Khung vuông</button>
      </section>
      {note && copy && spec ? (
        <>
          <ShareArtPreview alt={shareArtAlt(spec, format)} format={format} heading={copy.title} svg={art.svg} />
          <p className="share-art-privacy">Đúng bản đang mở · không kèm ngày / giờ / nơi sinh hay căn cứ riêng</p>
        </>
      ) : noteQuery.isError || angleFailed ? (
        <section className="empty-state">
          <p role="alert">Chưa tải được note để tạo thẻ.</p>
          <button className="outline-button" disabled={noteQuery.isFetching} onClick={() => (noteQuery.isError ? void noteQuery.refetch() : setAttempt((n) => n + 1))} type="button">Thử lại</button>
        </section>
      ) : (
        <ShareArtPreview alt="" format={format} svg={null} />
      )}
      {message ? <p className="success-message" role="status">{message}</p> : null}
      <footer className="flow-actions">
        <button className="electric-button" disabled={!art.ready} onClick={() => void share()} type="button"><ShareNetwork /> Chia sẻ thẻ</button>
        <button className="outline-button" disabled={!note} onClick={() => createMutation.mutate()} type="button"><LinkSimple /> Tạo link riêng</button>
        {artifact ? <button className="outline-button" onClick={() => void copyLink()} type="button"><LinkSimple /> Chép link</button> : null}
        {artifact && shareUrl(artifact) ? <label>
          <span>Link chia sẻ</span>
          <input aria-label="Link chia sẻ" onFocus={(event) => event.currentTarget.select()} readOnly value={shareUrl(artifact) ?? ""} />
        </label> : null}
        {artifact ? <button className="outline-button" disabled={revokeMutation.isPending} onClick={() => revokeMutation.mutate()} type="button"><LinkBreak /> Thu hồi link</button> : null}
        <button className="outline-button" disabled={!art.ready} onClick={() => void download()} type="button"><DownloadSimple /> Tải ảnh PNG</button>
      </footer>
    </main>
  );
}
