/// <reference lib="webworker" />
import { checkDesign } from './core/checker';

const workerScope = self as unknown as DedicatedWorkerGlobalScope;
workerScope.onmessage = (event: MessageEvent<{ id: number; source: string }>) => {
  const { id, source } = event.data;
  try { workerScope.postMessage({ id, result: checkDesign(source) }); }
  catch (error) { workerScope.postMessage({ id, error: error instanceof Error ? error.message : 'Could not check this source.' }); }
};
