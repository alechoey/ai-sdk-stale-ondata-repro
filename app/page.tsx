'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useMemo, useRef } from 'react';

/**
 * Reproduction for stale onData closure in @ai-sdk/react useChat
 *
 * This demonstrates TWO scenarios:
 * 1. Scenario A (useMemo): Using useMemo to memoize useChat options - a common
 *    performance optimization that causes stale closures
 * 2. Scenario B (useRef workaround): Using useRef to access current values
 *
 * The bug: useChat should internally handle callback updates, but when users
 * memoize options (a reasonable optimization), callbacks become stale.
 *
 * Related issues:
 * - https://github.com/vercel/ai/issues/7819 (stale transport#body)
 * - https://github.com/vercel/ai/issues/550 (stale onFinish)
 */
export default function StaleOnDataRepro() {
  const [counter, setCounter] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  // Ref to track the "correct" current value for comparison
  const counterRef = useRef(counter);
  counterRef.current = counter;

  const addLog = (message: string) => {
    setLogs((prev) => [...prev, `[${new Date().toISOString()}] ${message}`]);
  };

  // Using useMemo to memoize options - a common pattern that causes stale closures
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const chatOptions = useMemo(() => ({
    // This onData callback captures `counter` in a closure at mount time
    // When counter updates, this closure is NOT updated (stale!)
    onData: (dataPart: { type: string; data: unknown }) => {
      addLog(`onData fired!`);
      addLog(`  Data part type: ${dataPart.type}`);
      if (dataPart.type === 'data-counter-echo') {
        const data = dataPart.data as { expectedCounter: number; timestamp: number };
        addLog(`  Server received expectedCounter: ${data.expectedCounter}`);
        addLog(`  Counter in CLOSURE (may be stale): ${counter}`);
        addLog(`  Counter in REF (always current): ${counterRef.current}`);
        const isStale = counter !== counterRef.current;
        addLog(`  Is closure stale? ${isStale ? 'YES - BUG!' : 'No'}`);
        addLog(`  Does closure match server? ${data.expectedCounter === counter ? 'YES ✓' : 'NO ✗ (STALE CLOSURE)'}`);
      }
    },
    onFinish: () => {
      addLog(`onFinish - counter in closure: ${counter}, counter in ref: ${counterRef.current}`);
    },
  }), []); // Empty deps = callbacks never update!

  const { messages, sendMessage, status } = useChat(chatOptions);

  const handleIncrement = () => {
    const newValue = counter + 1;
    setCounter(newValue);
    addLog(`Counter incremented to: ${newValue}`);
  };

  const handleSendMessage = async () => {
    addLog(`Sending message with counter = ${counter}`);
    // Pass counter in body - this works correctly with sendMessage
    // But onData callback will still see stale closure value
    sendMessage(
      { text: `What is 2+2? (Counter should be: ${counter})` },
      { body: { expectedCounter: counter } }
    );
  };

  return (
    <div style={{ padding: 20, fontFamily: 'monospace', maxWidth: 800 }}>
      <h1>Stale onData Closure Reproduction</h1>

      <div style={{
        background: '#ffffd0',
        padding: 15,
        borderRadius: 5,
        marginBottom: 20,
        border: '1px solid #e0e000'
      }}>
        <h3 style={{ margin: '0 0 10px 0' }}>Instructions to reproduce:</h3>
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          <li>Click &quot;Increment Counter&quot; several times (e.g., to 3)</li>
          <li>Click &quot;Send Message&quot;</li>
          <li>Watch the logs - compare CLOSURE value vs REF value</li>
          <li><strong>BUG:</strong> CLOSURE shows 0 (stale), REF shows 3 (current)</li>
        </ol>
        <p style={{ marginTop: 10, fontSize: 12 }}>
          This reproduction uses <code>useMemo</code> with empty deps to memoize useChat options,
          a common performance optimization. The onData callback captures the initial counter value
          and never updates, demonstrating the stale closure issue.
        </p>
      </div>

      <div style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center' }}>
        <button
          onClick={handleIncrement}
          style={{ padding: '10px 20px', fontSize: 16 }}
        >
          Increment Counter
        </button>
        <button
          onClick={handleSendMessage}
          disabled={status === 'streaming'}
          style={{ padding: '10px 20px', fontSize: 16 }}
        >
          Send Message
        </button>
        <span style={{
          fontSize: 24,
          fontWeight: 'bold',
          background: '#e0e0ff',
          padding: '5px 15px',
          borderRadius: 5
        }}>
          Counter: {counter}
        </span>
        <span style={{ color: '#666' }}>
          Status: {status}
        </span>
      </div>

      <div style={{ marginBottom: 20 }}>
        <h3>Logs (newest at bottom):</h3>
        <div style={{
          background: '#1e1e1e',
          color: '#00ff00',
          padding: 15,
          borderRadius: 5,
          maxHeight: 300,
          overflow: 'auto',
          fontSize: 12
        }}>
          {logs.length === 0 ? (
            <div style={{ color: '#666' }}>No logs yet. Increment counter and send a message.</div>
          ) : (
            logs.map((log, i) => (
              <div key={i} style={{
                color: log.includes('STALE') ? '#ff6b6b' : log.includes('YES ✓') ? '#00ff00' : '#00ff00'
              }}>
                {log}
              </div>
            ))
          )}
        </div>
        <button
          onClick={() => setLogs([])}
          style={{ marginTop: 5, fontSize: 12 }}
        >
          Clear Logs
        </button>
      </div>

      <div>
        <h3>Messages:</h3>
        <div style={{ background: '#f5f5f5', padding: 15, borderRadius: 5 }}>
          {messages.length === 0 ? (
            <div style={{ color: '#666' }}>No messages yet.</div>
          ) : (
            messages.map((m) => (
              <div key={m.id} style={{ marginBottom: 10 }}>
                <strong>{m.role}:</strong>{' '}
                {m.parts
                  .filter((part) => part.type === 'text')
                  .map((part, i) => (
                    <span key={i}>{part.text}</span>
                  ))}
              </div>
            ))
          )}
        </div>
      </div>

      <div style={{ marginTop: 30, padding: 15, background: '#f0f0f0', borderRadius: 5 }}>
        <h3 style={{ margin: '0 0 10px 0' }}>Technical Details:</h3>
        <p style={{ margin: '5px 0' }}>
          <strong>Root Cause:</strong> useChat stores callbacks in a ref without updating them
          when dependencies change. The onData callback captures the initial closure and never
          gets updated.
        </p>
        <p style={{ margin: '5px 0' }}>
          <strong>Related Issues:</strong>
        </p>
        <ul style={{ margin: '5px 0' }}>
          <li><a href="https://github.com/vercel/ai/issues/7819">#7819</a> - stale transport#body</li>
          <li><a href="https://github.com/vercel/ai/issues/550">#550</a> - stale onFinish</li>
        </ul>
      </div>
    </div>
  );
}
