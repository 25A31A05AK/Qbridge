import { type CircuitIR } from '../ir/types';
import { simulateSync } from './statevector';
import { type SimulationOptions } from './types';

interface WorkerRequest {
  id: number;
  circuit: CircuitIR;
  options?: SimulationOptions;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, circuit, options } = event.data;
  try {
    const result = simulateSync(circuit, options);
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Simulation failed inside worker.';
    self.postMessage({ id, ok: false, error: message });
  }
};
