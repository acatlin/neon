'use client';

import { useRef, useState, type FormEvent } from 'react';

type Totals = { totalYards: number; totalSwims: number };
type Panel = { today: string; dayTotal: number; weekToDate: Totals; monthToDate: Totals; yearToDate: Totals };
type Line = { who: string; text: string };

export function SwimClient() {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  // A message that failed keeps its id. Sending the same words again reuses
  // it, so a swim that did reach the database is not logged a second time.
  const unsent = useRef<{ text: string; id: string } | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;
    const id = unsent.current?.text === text ? unsent.current.id : crypto.randomUUID();
    setBusy(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, message: text, messageId: id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
      unsent.current = null;
      setLines((old) => [...old, { who: data.swimmer, text }, { who: 'swimbot', text: data.reply }]);
      setPanel(data.panel);
      setMessage('');
    } catch (error) {
      unsent.current = { text, id };
      const reason = error instanceof Error ? error.message : 'Something went wrong.';
      setLines((old) => [...old, { who: 'error', text: `${reason} Send it again to retry safely.` }]);
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    const response = await fetch('/api/export', { headers: { 'x-swimmer-code': code } });
    if (!response.ok) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = 'swims.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <form onSubmit={send}>
        <label>
          Code
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            maxLength={4}
            placeholder="1111"
            required
          />
        </label>
        <label className="grow">
          Message
          <input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={500}
            placeholder="I swam 2,000 yards today"
            required
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? 'Sending' : 'Send'}
        </button>
      </form>

      <ol className="chat" aria-live="polite">
        {lines.map((line, index) => (
          <li key={index} className={line.who === 'error' ? 'error' : undefined}>
            <b>{line.who}</b> {line.text}
          </li>
        ))}
      </ol>

      {panel && (
        <section aria-label="Totals">
          <table>
            <caption>Totals on {panel.today}</caption>
            <tbody>
              <tr>
                <th scope="row">Day total</th>
                <td>{panel.dayTotal.toLocaleString('en-US')} yards</td>
                <td />
              </tr>
              {(
                [
                  ['Week to date', panel.weekToDate],
                  ['Month to date', panel.monthToDate],
                  ['Year to date', panel.yearToDate],
                ] as const
              ).map(([label, totals]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{totals.totalYards.toLocaleString('en-US')} yards</td>
                  <td>
                    {totals.totalSwims} swim {totals.totalSwims === 1 ? 'day' : 'days'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={exportCsv}>
            Export CSV
          </button>
        </section>
      )}
    </>
  );
}
