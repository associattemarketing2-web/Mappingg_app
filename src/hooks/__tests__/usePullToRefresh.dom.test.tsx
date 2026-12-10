import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { usePullToRefresh } from '../usePullToRefresh';

// Runs in the "dom" Jest project (react-dom), which is enough to drive a hook.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Api = ReturnType<typeof usePullToRefresh>;

function mount(refresh: () => unknown) {
  const api: { current: Api | null } = { current: null };
  function Probe() {
    api.current = usePullToRefresh(refresh);
    return null;
  }
  const el = document.createElement('div');
  let root: Root;
  act(() => {
    root = createRoot(el);
    root.render(<Probe />);
  });
  return { api, unmount: () => act(() => root.unmount()) };
}

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('usePullToRefresh (spinner only for a pull, never for background refreshes)', () => {
  it('starts idle: a background refetch alone never shows the spinner', () => {
    const { api, unmount } = mount(() => Promise.resolve());
    expect(api.current!.refreshing).toBe(false);
    unmount();
  });

  it('shows the spinner while the pulled refresh runs, then hides it', async () => {
    const d = deferred();
    const refresh = jest.fn(() => d.promise);
    const { api, unmount } = mount(refresh);
    act(() => api.current!.onRefresh());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(api.current!.refreshing).toBe(true);
    await act(async () => {
      d.resolve();
      await d.promise;
    });
    expect(api.current!.refreshing).toBe(false);
    unmount();
  });

  it('hides the spinner when the refresh fails (no endless spinner offline)', async () => {
    const d = deferred();
    const { api, unmount } = mount(() => d.promise);
    act(() => api.current!.onRefresh());
    expect(api.current!.refreshing).toBe(true);
    await act(async () => {
      d.reject(new Error('offline'));
      await d.promise.catch(() => undefined);
    });
    expect(api.current!.refreshing).toBe(false);
    unmount();
  });

  it('copes with a refresh that throws synchronously or returns nothing', async () => {
    const throwing = mount(() => {
      throw new Error('boom');
    });
    await act(async () => throwing.api.current!.onRefresh());
    expect(throwing.api.current!.refreshing).toBe(false);
    throwing.unmount();

    const sync = mount(() => undefined);
    await act(async () => sync.api.current!.onRefresh());
    expect(sync.api.current!.refreshing).toBe(false);
    sync.unmount();
  });

  it('does not update state after the screen has closed', async () => {
    const d = deferred();
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { api, unmount } = mount(() => d.promise);
    act(() => api.current!.onRefresh());
    unmount();
    await act(async () => {
      d.resolve();
      await d.promise;
    });
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
