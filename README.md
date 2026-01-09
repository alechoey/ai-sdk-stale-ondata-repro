# Vercel AI SDK - Stale `onData` Closure Reproduction

This repository demonstrates a stale closure bug in `@ai-sdk/react`'s `useChat` hook where the `onData` callback captures a stale closure and does not see updated React state values.

## The Bug

When using `useChat` with an `onData` callback that references React state, the callback always sees the **initial** state value, even after the state has been updated.

### Expected Behavior

When `onData` fires, it should see the **current** value of any React state it references.

### Actual Behavior

`onData` sees a **stale** value of React state (the value from when the component first rendered or when `useChat` was first called).

## Reproduction Steps

1. Clone this repository
2. Install dependencies: `npm install`
3. Copy `.env.local.example` to `.env.local` and add your Anthropic API key
4. Run the development server: `npm run dev`
5. Open http://localhost:3000
6. Click "Increment Counter" several times (e.g., to 3)
7. Click "Send Message"
8. Watch the logs - `onData` should show `counter = 3`
9. **BUG:** `onData` shows `counter = 0` (stale value from initial render)

## Technical Details

The root cause is that `useChat` stores callbacks in a `useRef` without updating them when dependencies change. The `onData` callback captures the initial closure and never gets updated when React state changes.

This is similar to documented issues:
- [#7819](https://github.com/vercel/ai/issues/7819) - stale `transport#body`
- [#550](https://github.com/vercel/ai/issues/550) - stale `onFinish`

## Environment

- `@ai-sdk/react`: `^3.0.26`
- `ai`: `^6.0.25`
- `next`: `^15.0.0`
- `react`: `^19.0.0`

## Example Code

```tsx
const [counter, setCounter] = useState(0);

const { messages, append } = useChat({
  onData: (data) => {
    // BUG: `counter` is always 0 here, even after calling setCounter(3)
    console.log('Counter in onData:', counter);
  },
});
```

## Workaround

Use a `useRef` to track the current value:

```tsx
const [counter, setCounter] = useState(0);
const counterRef = useRef(counter);
counterRef.current = counter;

const { messages, append } = useChat({
  onData: (data) => {
    // WORKAROUND: Use ref to get current value
    console.log('Counter in onData:', counterRef.current);
  },
});
```

However, this is a workaround and the hook should handle this correctly.
