'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, MousePointer2, RefreshCw, Sofa, Users } from 'lucide-react';
import { analyticsActions, analyticsSources } from '@/lib/analytics';
import type { AnalyticsReport } from '@/lib/analytics';
import type { Project } from '@/lib/types';
import styles from './analytics-panel.module.css';

const number = new Intl.NumberFormat('ko-KR');
const dateTime = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul',
});
const percent = (part: number, total: number) => total > 0 ? `${(part / total * 100).toFixed(1)}%` : '—';

type Result = { data: AnalyticsReport } | { error: string };

export default function AnalyticsPanel({ projects }: { projects: Project[] }) {
  const [days, setDays] = useState<7 | 30>(7);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const names = useMemo(() => ({
    projects: new Map(projects.map(project => [project.id, project.title])),
    products: new Map(projects.flatMap(project => project.images.flatMap(image =>
      image.hotspots.map(product => [product.id, product.name] as const)))),
  }), [projects]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/analytics?days=${days}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 401) throw new Error('관리자 로그인이 만료됐습니다. 다시 로그인해 주세요.');
          if (response.status === 503) {
            throw new Error('집계 저장소에 연결할 수 없습니다. Supabase 연결과 전환 집계 마이그레이션을 확인해 주세요.');
          }
          throw new Error('통계를 불러오지 못했습니다.');
        }
        if (!controller.signal.aborted) setResult({ data: data as AnalyticsReport });
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setResult({ error: error instanceof Error ? error.message : '통계를 불러오지 못했습니다.' });
        }
      });
    return () => controller.abort();
  }, [days, refresh]);

  const report = result && 'data' in result ? result.data : null;
  const totals = report?.totals;
  const scale = Math.max(1, ...report?.daily.map(day => day.visits) ?? []);
  const metrics = totals ? [
    { label: '방문 세션', value: totals.visits, caption: '선택 기간에 활동한 방문 세션', icon: Users },
    { label: '공간 열기', value: totals.rooms, caption: '공간을 한 번 이상 연 세션', icon: Sofa },
    { label: '상품 정보 열기', value: totals.products, caption: '상품 팝업을 한 번 이상 연 세션', icon: MousePointer2 },
    { label: '구매 링크 클릭', value: totals.purchaseClicks, caption: `${number.format(totals.purchaseSessions)}개 세션 · 방문 대비 ${percent(totals.purchaseSessions, totals.visits)}`, icon: ArrowUpRight },
  ] : [];

  return <section className={styles.analytics} aria-label="전환 통계">
    <div className={styles.toolbar}>
      <p>룸뷰 방문과 상품 행동을 집계합니다. 실제 주문·매출은 스마트스토어에서 확인하세요.</p>
      <div className={styles.controls}>
        <div className={styles.period} aria-label="집계 기간">
          {([7, 30] as const).map(value => <button type="button" key={value} aria-pressed={days === value} onClick={() => {
            if (days !== value) { setResult(null); setDays(value); }
          }}>최근 {value}일</button>)}
        </div>
        <button className={styles.refresh} type="button" onClick={() => {
          setResult(null);
          setRefresh(value => value + 1);
        }} aria-label="통계 새로고침" title="통계 새로고침"><RefreshCw size={17}/></button>
      </div>
    </div>

    {!result && <div className="panel" role="status">전환 통계를 불러오는 중입니다.</div>}
    {result && 'error' in result && <div className="panel" role="alert">{result.error}</div>}
    {report && totals && <>
      <div className={styles.metrics}>
        {metrics.map(({ label, value, caption, icon: Icon }) => <article key={label} className={styles.metric}>
          <div>{label}<Icon size={19}/></div><b>{number.format(value)}</b><small>{caption}</small>
        </article>)}
      </div>
      {report.limitReachedDays > 0 && <p className={styles.warning} role="status">
        선택한 기간 중 {report.limitReachedDays}일은 일일 수집 한도에 도달해 일부 이벤트가 집계되지 않았습니다.
      </p>}
      {totals.visits === 0 && <div className="panel">
        아직 집계된 방문이 없습니다. 공개 페이지에서 공간과 상품을 열어보고 새로고침해 보세요.
      </div>}
      {totals.visits > 0 && <>
        <section className="panel">
          <div className="panel-head"><h3>일별 흐름</h3><span className={styles.hint}>한국 시간 기준</span></div>
          <div className={styles.legend}><span>방문 세션</span><span>구매 링크를 누른 세션</span></div>
          <div className={styles.chart} aria-hidden="true">
            {report.daily.map(day => <div key={day.day} className={styles.day}
              title={`${day.day} 방문 ${day.visits} · 구매 링크를 누른 세션 ${day.purchaseSessions}`}>
              <div className={styles.bar}>
                <i style={{ height: `${day.visits / scale * 100}%` }} />
                <i style={{ height: `${day.purchaseSessions / scale * 100}%` }} />
              </div>
            </div>)}
          </div>
          <div className={styles.chartDates} aria-hidden="true">
            <span>{report.daily[0]?.day}</span><span>{report.daily.at(-1)?.day}</span>
          </div>
          <details className={styles.details}><summary>일별 수치 보기</summary>
            <div className={styles.tableWrap}><table>
              <thead><tr><th>날짜</th><th>방문 세션</th><th>공간 열기</th><th>상품 정보 열기</th><th>구매 링크 클릭</th></tr></thead>
              <tbody>{[...report.daily].reverse().map(day => <tr key={day.day}>
                <th scope="row">{day.day}</th><td>{number.format(day.visits)}</td><td>{number.format(day.rooms)}</td>
                <td>{number.format(day.products)}</td><td>{number.format(day.purchaseClicks)}</td>
              </tr>)}</tbody>
            </table></div>
          </details>
        </section>

        <section className="panel">
          <div className="panel-head"><h3>유입 경로별 성과</h3><span className={styles.hint}>최대 20개</span></div>
          <div className={styles.tableWrap}><table>
            <thead><tr><th>유입 경로</th><th>캠페인</th><th>방문 세션</th><th>구매 링크 클릭</th><th>클릭 세션 비율</th></tr></thead>
            <tbody>{report.channels.map(channel => <tr key={`${channel.source}:${channel.campaign}`}>
              <th scope="row">{analyticsSources[channel.source]}</th><td>{channel.campaign || '—'}</td>
              <td>{number.format(channel.visits)}</td><td>{number.format(channel.purchaseClicks)}</td>
              <td>{percent(channel.purchaseSessions, channel.visits)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>

        <section className="panel">
          <div className="panel-head"><h3>상품별 반응</h3><span className={styles.hint}>최대 20개</span></div>
          {report.products.length === 0 ? <p className={styles.hint}>아직 상품 클릭이 없습니다.</p> :
            <div className={styles.tableWrap}><table>
              <thead><tr><th>상품 / 공간</th><th>정보 열기</th><th>팝업 구매 클릭</th><th>목록 구매 클릭</th></tr></thead>
              <tbody>{report.products.map(product => <tr key={`${product.projectId}:${product.productId}`}>
                <th scope="row">{names.products.get(product.productId) ?? product.productId}
                  <small>{names.projects.get(product.projectId) ?? product.projectId}</small></th>
                <td>{number.format(product.views)}</td><td>{number.format(product.popupClicks)}</td>
                <td>{number.format(product.listClicks)}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>

        <section className="panel">
          <div className="panel-head"><h3>최근 방문 흐름</h3><span className={styles.hint}>최근 15세션 · 세션당 최대 8개 행동</span></div>
          <div className={styles.sessions}>{report.recent.map(session => <details key={session.sessionId}>
            <summary><span>{dateTime.format(new Date(session.lastAt))} · {analyticsSources[session.source]}
              {session.campaign ? ` · ${session.campaign}` : ''}</span><small>세션 {session.sessionId.slice(0, 8)}</small></summary>
            <ol>{session.actions.map(action => {
              const target = action.productId ? names.products.get(action.productId) ?? action.productId :
                action.projectId ? names.projects.get(action.projectId) ?? action.projectId : '';
              return <li key={action.number}>{analyticsActions[action.action]}{target ? ` · ${target}` : ''}</li>;
            })}</ol>
          </details>)}</div>
        </section>
      </>}
    </>}
  </section>;
}
