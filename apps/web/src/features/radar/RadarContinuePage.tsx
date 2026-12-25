import { ArrowRight, LockKey, ShieldCheck, Sparkle, Trash } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiProblem, acceptRadarInvite, getCurrentRadarInvite, getSession, isAcknowledgedRefusal, type RadarResult } from "../../shared/api/client";
import { AppNav } from "../../shared/ui/AppNav";
import { BrandMark } from "../../shared/ui/BrandMark";
import { ReadingDisclaimer } from "../../shared/ui/ReadingDisclaimer";
import "../matching/matching.css";
import "./radar.css";
import { RadarAsk } from "./RadarAsk";
import { RadarShareCard } from "./RadarShareCard";
import { RadarFlowSteps } from "./RadarFlowSteps";
import { useRadarAcceptOutcome } from "./radarAcceptOutcome";
import { formatRadarExpiry, radarVoiceLabel, RADAR_CONTEXT_OPTIONS, RADAR_PENDING_REQUEST_KEY } from "./radarOptions";
import { NightSky } from "../../shared/ui/NightSky";

type RadarSection = NonNullable<RadarResult["sections"]>[number];

// #800: basis_note and precision_note are server aliases and often carry the same sentence.
// Show basis_note once; show precision_note only when it says something different.
function RadarReadingNotes({ metadata }: { metadata: RadarResult["metadata"] }) {
  const basis = metadata?.basis_note?.trim() ? metadata.basis_note : undefined;
  const precision = metadata?.precision_note?.trim() && metadata.precision_note.trim() !== basis?.trim() ? metadata.precision_note : undefined;
  return <>
    {basis ? <small className="radar-reading-precision"><LockKey /> {basis}</small> : null}
    {precision ? <small className="radar-reading-precision"><LockKey /> {precision}</small> : null}
  </>;
}

function evidenceSourceLabel(source: RadarSection["evidence"][number]["source"]) {
  const labels: Record<string, string> = {
    synastry: "Giữa hai lá số",
    house_overlay: "Vùng tác động",
    composite_midpoint: "Nhịp lá số chung",
  };
  return labels[source] ?? "Nguồn dữ liệu chưa hỗ trợ";
}

function RadarEvidence({ evidence, summary }: { evidence: RadarSection["evidence"]; summary: string }) {
  return <details className="radar-evidence-disclosure">
    <summary>{summary}</summary>
    <div className="radar-evidence-list">{evidence.map((item) => <div className="radar-evidence" key={item.evidence_id}>
      <span>{evidenceSourceLabel(item.source)}</span>
      <p>{item.plain}</p>
    </div>)}</div>
  </details>;
}

function RadarLegacyReading({ sections }: { sections: RadarSection[] }) {
  return <section aria-label="Bản đọc chi tiết" className="radar-reading-sections">{sections.map((section, index) => <article className={`radar-reading-card is-${section.key}`} key={section.key}>
    <span className="radar-reading-card__number">{String(index + 1).padStart(2, "0")}</span>
    <div>
      <small>{section.label}</small>
      <h2>{section.title}</h2>
      <p>{section.body}</p>
      <RadarEvidence evidence={section.evidence} summary="Điểm chạm nào tạo ra điều này?" />
    </div>
  </article>)}</section>;
}

function RadarDossier({ sections }: { sections: RadarSection[] }) {
  return <section aria-label="Bản đọc chi tiết" className="radar-dossier">
    <nav aria-label="Mục lục bản đọc" className="radar-dossier-index">
      {sections.map((section, index) => <a href={`#radar-chapter-${section.key}`} key={section.key}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        <strong>{section.label}</strong>
      </a>)}
    </nav>

    <div className="radar-dossier-chapters">{sections.map((section, index) => <details className={`radar-dossier-chapter is-${section.key}`} id={`radar-chapter-${section.key}`} key={section.key} open={index === 0}>
      <summary>
        <span className="radar-dossier-chapter__number">{String(index + 1).padStart(2, "0")}</span>
        <span className="radar-dossier-chapter__heading">
          <small>{section.label}</small>
          <span aria-level={2} role="heading">{section.title}</span>
        </span>
        <span aria-hidden="true" className="radar-dossier-chapter__toggle">＋</span>
      </summary>

      <div className="radar-dossier-chapter__body">
        <p className="radar-dossier-lede">{section.body}</p>

        {section.topics?.length ? <ul aria-label="Các chủ đề chính" className="radar-dossier-topics">
          {section.topics.map((topic) => <li key={topic}>{topic}</li>)}
        </ul> : null}

        {section.highlights?.length ? <div className="radar-dossier-highlights">{section.highlights.map((highlight) => <article key={highlight.key}>
          <small>{highlight.label}</small>
          <h3>{highlight.title}</h3>
          <p>{highlight.body}</p>
        </article>)}</div> : null}

        {section.scene ? <aside className="radar-dossier-scene">
          <small>{section.scene.label}</small>
          <h3>{section.scene.title}</h3>
          <p>{section.scene.body}</p>
        </aside> : null}

        {section.perspectives?.length ? <section aria-label="Ba phía của kết nối" className="radar-dossier-perspectives">
          {section.perspectives.map((perspective) => <article className={`is-${perspective.key}`} key={perspective.key}>
            <small>{perspective.label}</small>
            <h3>{perspective.title}</h3>
            <p>{perspective.body}</p>
          </article>)}
        </section> : null}

        {section.observation ? <aside className="radar-dossier-observation">
          <small>{section.observation.label}</small>
          <h3>{section.observation.title}</h3>
          <p>{section.observation.body}</p>
        </aside> : null}

        <RadarEvidence evidence={section.evidence} summary="Vì sao Lá đọc vậy?" />
      </div>
    </details>)}</div>
  </section>;
}

/** radar-readable-v2 (29/10/2026): named tier, plain areas, short sections, one "Xem thêm". */
function RadarReadable({ sections }: { sections: RadarSection[] }) {
  const main = sections.filter((section) => section.layer !== "more");
  const more = sections.filter((section) => section.layer === "more");
  return <>
    <section aria-label="Bản đọc" className="radar-readable">
      {main.map((section) => <article className={`radar-readable__card is-${section.key}`} key={section.key}>
        <h2>{section.label}</h2>
        <p>{section.body}</p>
        {section.question ? <p className="radar-readable__question">Thử hỏi: “{section.question}”</p> : null}
      </article>)}
    </section>
    {more.length ? <details className="radar-more">
      <summary>Xem thêm: vì sao ra kết quả này</summary>
      <div className="radar-more__body">{more.map((section) => <section aria-label={section.label} className={`radar-more__section is-${section.key}`} key={section.key}>
        <h3>{section.label}</h3>
        {section.title ? <p className="radar-more__title">{section.title}</p> : null}
        {section.body ? <p>{section.body}</p> : null}
        {section.factors?.length ? <ul className="radar-factors">{section.factors.map((factor) => <li className={`is-${factor.level}`} key={factor.key}>
          <strong>{factor.label}</strong> <span>{factor.level_label}</span>
          <small>{factor.technical_note}</small>
        </li>)}</ul> : null}
        {section.perspectives?.length ? <ul className="radar-more__list">{section.perspectives.map((item) => <li key={item.key}><strong>{item.title}</strong> {item.body}</li>)}</ul> : null}
        {section.highlights?.length ? <ul className="radar-more__list">{section.highlights.map((item) => <li key={item.key}><strong>{item.title}</strong> {item.body}</li>)}</ul> : null}
        {section.evidence.length ? <RadarEvidence evidence={section.evidence} summary="Dữ kiện kỹ thuật" /> : null}
      </section>)}</div>
    </details> : null}
  </>;
}

function RadarTarotBridge() {
  return <section aria-labelledby="radar-tarot-title" className="radar-tarot-bridge">
    <p className="eyebrow">Muốn nhìn phần của mình?</p>
    <h2 id="radar-tarot-title">Radar đọc tương tác. Lá Hỏi giúp bạn chọn cách đi tiếp.</h2>
    <p>Không bốc hộ người kia đang nghĩ gì. Chọn một câu gần đúng rồi tự rút lá.</p>
    <div>
      <Link to="/tarot?origin=radar&context=relationships&prompt=radar-ask-directly">Điều gì đáng hỏi thẳng?</Link>
      <Link to="/tarot?origin=radar&context=relationships&prompt=radar-expectation">Mình đang kỳ vọng điều gì?</Link>
      <Link to="/tarot?origin=radar&context=relationships&prompt=radar-boundary">Ranh giới nào nên nói rõ?</Link>
    </div>
  </section>;
}

export function RadarContinuePage() {
  const navigate = useNavigate();
  const [consented, setConsented] = useState(false);
  const expectedRequestId = sessionStorage.getItem(RADAR_PENDING_REQUEST_KEY);
  const invite = useQuery({ queryKey: ["current-radar", expectedRequestId], queryFn: ({ signal }) => getCurrentRadarInvite(signal), enabled: Boolean(expectedRequestId), retry: false });
  const session = useQuery({ queryKey: ["session", "radar-recipient"], queryFn: ({ signal }) => getSession(signal), enabled: Boolean(invite.data), retry: false });
  const requestId = invite.data?.request_id;
  useEffect(() => { setConsented(false); }, [requestId]);
  const outcome = useRadarAcceptOutcome(requestId);
  const accept = useMutation({
    mutationFn: () => outcome.send(() => acceptRadarInvite(requestId ?? "")),
    onSuccess: () => {
      sessionStorage.removeItem(RADAR_PENDING_REQUEST_KEY);
      void navigate("/radar/receipt", { replace: true });
    },
  });
  if (!expectedRequestId) return <main className="matching-page radar-public"><BrandMark /><section className="radar-public__card uv-empty"><div aria-hidden="true" className="uv-empty-art"><img alt="" src="/assets/ultraviolet/moon.webp" /></div><h1>Mở lại đúng link mời nhé.</h1><p>Radar không tự đoán bạn đang đồng ý cho kết nối nào.</p><Link className="matching-primary" to="/radar">Về Radar</Link></section></main>;
  if (invite.isLoading) return <main className="matching-page matching-page--loading"><Sparkle className="matching-pulse" /><p>Đang kiểm tra đúng lời mời…</p></main>;
  if (!invite.data) return <main className="matching-page radar-public"><BrandMark /><section className="radar-public__card uv-empty"><div aria-hidden="true" className="uv-empty-art"><img alt="" src="/assets/ultraviolet/moon.webp" /></div><h1>Không tìm thấy lời mời đang chờ.</h1><p>Link có thể đã hết hạn, bị thu hồi hoặc được mở ở tab khác.</p><Link className="matching-primary" to="/radar">Về Radar</Link></section></main>;
  if (invite.data.request_id !== expectedRequestId) return <main className="matching-page radar-public"><BrandMark /><section className="radar-public__card uv-empty"><div aria-hidden="true" className="uv-empty-art"><img alt="" src="/assets/ultraviolet/moon.webp" /></div><h1>Đây là một lời mời khác.</h1><p>Đóng tab này và mở lại đúng link để tránh đồng ý nhầm người.</p><Link className="matching-primary" to="/radar">Về Radar</Link></section></main>;
  const missingSession = session.error instanceof ApiProblem && session.error.status === 401;
  // Only a 4xx the server itself answered proves nothing was recorded. Once one attempt ended without
  // such an answer, a later refusal cannot clear it: the way to the received results stays on screen.
  const acceptRefused = !outcome.unknown && isAcknowledgedRefusal(accept.error);
  const chartMissing = isAcknowledgedRefusal(accept.error) && accept.error.status === 409;
  const acceptMismatch = isAcknowledgedRefusal(accept.error) && accept.error.status === 422;
  const contextLabel = RADAR_CONTEXT_OPTIONS.find(([value]) => value === invite.data.context)?.[1] ?? "Một người";
  return <main className="matching-page radar-public radar-continue"><header className="matching-header"><BrandMark /><span className="matching-signal"><LockKey /> đồng ý riêng</span></header><RadarFlowSteps current={2} /><section className="radar-public__signal"><p className="eyebrow">Lời mời: {contextLabel.toLowerCase()}</p><h1>Đây đúng là lời mời bạn vừa mở?</h1><p>Radar chỉ dùng cho đúng lời mời này, với giọng “{radarVoiceLabel(invite.data.voice)}”. Ngày, giờ và nơi sinh của bạn không hiện trong kết quả và không gửi cho người mời.</p></section>
    {session.isLoading ? <section aria-live="polite" className="radar-owner-refresh"><Sparkle className="matching-pulse" /><p>Đang kiểm tra chart trên thiết bị này…</p></section> : missingSession ? <section className="radar-public__card"><Sparkle /><h2>Tạo chart riêng trước</h2><p>Chưa cần tài khoản. Phiên khách tự hết hạn sau 30 ngày không hoạt động.</p><Link className="matching-primary" to="/consent">Tạo chart của mình <ArrowRight /></Link></section> : session.isError ? <section className="radar-public__card"><h2>Chưa kiểm tra được chart.</h2><p>Dữ liệu chưa được gửi. Kiểm tra mạng rồi thử lại.</p><button className="matching-primary" onClick={() => void session.refetch()} type="button">Thử lại</button></section> : <section className="radar-public__card"><ShieldCheck /><h2>Bạn chỉ đồng ý cho Lá đọc lá số của hai người</h2><ul><li>Lá so lá số của bạn với lá số người mời để viết phần đọc.</li><li>Không chia sẻ ngày, giờ, nơi sinh với người kia.</li><li>Không dùng Radar để xếp hạng, quảng cáo hoặc tìm người lạ.</li></ul><label className="consent-check"><input checked={consented} onChange={(event) => setConsented(event.target.checked)} type="checkbox" /><span>Tôi đồng ý dùng lá số của mình cho đúng lần Radar này. Tôi hiểu đây là nội dung để tự ngẫm, không phải lời khuyên để ra quyết định.</span></label>{chartMissing ? <p className="matching-message">Chart chưa đủ giờ và nơi sinh.</p> : null}{acceptMismatch && !outcome.unknown ? <p className="matching-message">Lời mời đã thay đổi hoặc hết hạn. Mở lại link gốc để tiếp tục an toàn.</p> : null}{acceptRefused && !chartMissing && !acceptMismatch ? <p className="matching-message" role="alert">Radar chưa tính được. Lời đồng ý của bạn chưa được ghi lại. Bạn có thể thử lại.</p> : null}{outcome.unknown ? <><p className="matching-message" role="alert">Chưa rõ Radar đã tính xong hay chưa. Có thể lời đồng ý của bạn đã được ghi lại. Mở “Kết quả bạn đã nhận” để xem; nếu có, bạn rút lại được ngay ở đó.</p><Link className="matching-secondary" to="/radar/received">Kết quả bạn đã nhận</Link></> : null}{chartMissing ? <Link className="matching-secondary" to="/birth-time">Hoàn thiện chart của mình</Link> : null}<button className="matching-primary" disabled={!consented || accept.isPending || acceptMismatch} onClick={() => accept.mutate()} type="button">{accept.isPending ? "Đang đọc lá số của hai bạn…" : accept.isError && !acceptMismatch ? "Thử bật Radar lại" : "Đồng ý & bật Radar"}<ArrowRight /></button></section>}
  </main>;
}

// States this result's own expiry: results created before the 24-hour rule keep their 30 days.
function RadarPrivateRetentionNote({ expiresAt }: { expiresAt?: string | null }) {
  return <section className="radar-consent-note radar-retention-note" role="note"><LockKey /><p><strong>{expiresAt ? `Bản đọc này tự xoá lúc ${formatRadarExpiry(expiresAt)}.` : "Bản đọc này tự xoá khi hết hạn."}</strong><br />Tới lúc đó, rời trang vẫn mở lại được trong “Những lần check gần đây”. Sau giờ đó bản đọc không mở lại được nữa và được xoá hẳn khỏi máy chủ trong đợt dọn dữ liệu định kỳ. Muốn xoá ngay, bấm nút bên dưới.</p></section>;
}

function RadarResultFooter({ ownerView, mode }: { ownerView: boolean; mode?: RadarResult["mode"] }) {
  if (!ownerView) return <section className="radar-next-step"><p className="eyebrow">Quyền của bạn</p><h2>Bạn có thể xem lại bản đọc trên thiết bị này trong tối đa 30 ngày.</h2><p>Bạn có thể rút chart bất cứ lúc nào; khi rút, cả hai phía đều không thể mở lại kết quả.</p><Link className="matching-secondary" to="/radar">Về Radar Hợp Gu</Link></section>;
  const historyUrl = mode === "consented_invite" ? "/radar/invite#radar-history" : "/radar/start#radar-history";
  return <>
    <section className="radar-next-step">
      <p className="eyebrow">Tiếp theo</p>
      <h2>Muốn xem thêm một người?</h2>
      <p>Mỗi bản đọc là riêng cho đúng hai chart. {mode === "private_check" ? "Bản check kín nằm trong lịch sử tới giờ tự xoá ghi ở trên." : "Kết quả cũ vẫn nằm trong lịch sử cho tới khi bạn xóa hoặc hết hạn."}</p>
      <div>
        <Link className="matching-primary" to="/radar/start">Xem thêm một người <ArrowRight /></Link>
        <Link className="matching-secondary" to={historyUrl}>Xem lại kết quả cũ</Link>
      </div>
    </section>
    <AppNav />
  </>;
}

export function RadarResultView({ result, onWithdraw, withdrawing = false, actionLabel = "Rút chart của tôi khỏi kết quả này", ownerView = false }: { result: RadarResult; onWithdraw?: () => void; withdrawing?: boolean; actionLabel?: string; ownerView?: boolean }) {
  const signature = result.pair_signature;
  const compatibilityMap = result.compatibility_map ?? [];
  const sections = result.sections ?? [];
  const hasDossier = sections.some((section) => section.depth !== undefined);
  const tier = signature?.tier;

  if (result.version === "radar-result-v2" && signature && tier && sections.length) {
    return <main className={`matching-page radar-result radar-result--v2 radar-result--readable${ownerView ? " radar-result--owner" : ""}`}>
      <header className="matching-header"><BrandMark /><span className="matching-signal"><Sparkle /> Hợp gu</span></header>
      <RadarFlowSteps current={3} />
      <section className="radar-result__hero radar-signature">
        <NightSky moon planet stars={4} />
        <p className="eyebrow">{result.recipient_label ? `Bạn × ${result.recipient_label}` : "Bản đọc hai người"}</p>
        <p className="radar-tier"><strong>{tier.label}</strong>{typeof tier.score === "number" ? <span> · {tier.score}</span> : null}</p>
        <p className="radar-tier__reason">{signature.summary}</p>
        <h1>{signature.headline}</h1>
        {result.metadata?.voice_label ? <small className="radar-reading-voice">Giọng đọc bạn chọn · {result.metadata.voice_label}</small> : null}
        <RadarReadingNotes metadata={result.metadata} />
      </section>
      {signature.areas?.length ? <ul aria-label="Từng mảng" className="radar-areas">{signature.areas.map((area) => <li className={`is-${area.level}`} key={area.key}>
        <span>{area.label}</span><strong>{area.level_label}</strong>
        <p>{area.note}</p>
      </li>)}</ul> : null}
      <RadarReadable sections={sections} />
      {ownerView && result.request_id ? <RadarAsk requestId={result.request_id} /> : null}
      {ownerView && result.request_id ? <RadarShareCard result={result} /> : null}
      {ownerView ? <RadarTarotBridge /> : null}
      <ReadingDisclaimer>{result.disclaimer}</ReadingDisclaimer>
      {ownerView && result.mode === "private_check" ? <RadarPrivateRetentionNote expiresAt={result.expires_at} /> : null}
      {onWithdraw ? <button className="radar-withdraw" disabled={withdrawing} onClick={onWithdraw} type="button"><Trash /> {actionLabel}</button> : null}
      <RadarResultFooter mode={result.mode} ownerView={ownerView} />
    </main>;
  }

  if (result.version !== "radar-result-v2" || !signature || !compatibilityMap.length || !sections.length) {
    return <main className={`matching-page radar-result${ownerView ? " radar-result--owner" : ""}`}><header className="matching-header"><BrandMark /><span className="matching-signal"><Sparkle /> Radar đã bắt sóng</span></header><RadarFlowSteps current={3} /><section className="radar-result__hero"><p className="eyebrow">{result.recipient_label ? `Bạn × ${result.recipient_label}` : "Bản đọc hai người"}</p><h1>{result.headline}</h1><p>{result.summary}</p></section><section className="radar-dimensions">{result.dimensions.map((item, index) => <article key={item.key}><span>{String(index + 1).padStart(2, "0")}</span><div><small>{item.signal}</small><h2>{item.label}</h2><p>{item.body}</p><details><summary>Vì sao Radar đọc như vậy?</summary><p>{item.evidence_ids.length ? `Dựa trên ${item.evidence_ids.length} điểm chạm giữa hai lá số. Mở dữ liệu kỹ thuật chỉ để kiểm chứng, không dùng để phán người.` : "Lớp này chưa có đủ điểm chạm mạnh để kết luận."}</p></details></div></article>)}</section>{ownerView ? <RadarTarotBridge /> : null}<ReadingDisclaimer>{result.disclaimer}</ReadingDisclaimer>{ownerView && result.mode === "private_check" ? <RadarPrivateRetentionNote expiresAt={result.expires_at} /> : null}{onWithdraw ? <button className="radar-withdraw" disabled={withdrawing} onClick={onWithdraw} type="button"><Trash /> {actionLabel}</button> : null}<RadarResultFooter mode={result.mode} ownerView={ownerView} /></main>;
  }

  return <main className={`matching-page radar-result radar-result--v2${ownerView ? " radar-result--owner" : ""}`}>
    <header className="matching-header"><BrandMark /><span className="matching-signal"><Sparkle /> Radar đã bắt sóng</span></header>
    <RadarFlowSteps current={3} />
    <section className="radar-result__hero radar-signature">
      <NightSky moon planet stars={4} />
      <p className="eyebrow">{result.recipient_label ? `Bạn × ${result.recipient_label}` : "Bản đọc hai người"}</p>
      <span className="radar-signature__kicker">{signature.kicker}</span>
      <h1>{signature.headline}</h1>
      <p>{signature.summary}</p>
      {result.metadata?.voice_label ? <small className="radar-reading-voice">Giọng đọc bạn chọn · {result.metadata.voice_label}</small> : null}
      <RadarReadingNotes metadata={result.metadata} />
    </section>

    <section aria-labelledby="radar-map-title" className="radar-compatibility-map">
      <div className="radar-section-heading"><div><p className="eyebrow">Bản đồ để hiểu nhau</p><h2 id="radar-map-title">Ba tín hiệu, đọc riêng từng cái.</h2></div><Sparkle /></div>
      <p className="radar-map-note">Không cộng thành 100. Cao ở “Bắt sóng” vẫn có thể cao ở “Lực cấn”.</p>
      <div className="radar-map-grid">{compatibilityMap.map((item) => <article className={`is-${item.key}`} key={item.key}>
        <div className="radar-map-index"><strong>{item.value}</strong><span>/100</span></div>
        <h3>{item.label}</h3>
        <div aria-label={`${item.label}: ${item.value} trên 100`} className="radar-meter" role="img"><i style={{ width: `${item.value}%` }} /></div>
        <p>{item.meaning}</p>
        {item.evidence?.length ? <RadarEvidence evidence={item.evidence} summary="Vì sao có con số này?" /> : null}
      </article>)}</div>
    </section>

    {hasDossier ? <RadarDossier sections={sections} /> : <RadarLegacyReading sections={sections} />}

    {ownerView ? <RadarTarotBridge /> : null}
    <ReadingDisclaimer>{result.disclaimer}</ReadingDisclaimer>
    {ownerView && result.mode === "private_check" ? <RadarPrivateRetentionNote expiresAt={result.expires_at} /> : null}
    {onWithdraw ? <button className="radar-withdraw" disabled={withdrawing} onClick={onWithdraw} type="button"><Trash /> {actionLabel}</button> : null}
    <RadarResultFooter mode={result.mode} ownerView={ownerView} />
  </main>;
}
