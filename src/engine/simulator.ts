import { type CircuitIR } from '../ir/types';
import { simulateSync } from './statevector';
import {
  type SimulationOptions,
  type SimulationResult,
  type SimulatorEngine,
} from './types';

export class LocalSimulatorEngine implements SimulatorEngine {
  readonly name = 'QBridge-TS-Local';

  async simulate(
    circuit: CircuitIR,
    options?: SimulationOptions,
  ): Promise<SimulationResult> {
    return simulateSync(circuit, options);
  }

  dispose(): void {
    // No worker resources to clean up
  }
}

interface PendingJob {
  resolve: (result: SimulationResult) => void;
  reject: (err: Error) => void;
}

export class WorkerSimulatorEngine implements SimulatorEngine {
  readonly name = 'QBridge-TS-WebWorker';
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingJob>();
  private fallback = new LocalSimulatorEngine();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (this.worker) return this.worker;

    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (
        event: MessageEvent<
          | { id: number; ok: true; result: SimulationResult }
          | { id: number; ok: false; error: string }
        >,
      ) => {
        const msg = event.data;
        const job = this.pending.get(msg.id);
        if (!job) return;
        this.pending.delete(msg.id);
        if (msg.ok) {
          job.resolve(msg.result);
        } else {
          job.reject(new Error(msg.error));
        }
      };
      worker.onerror = (event) => {
        const err = new Error(event.message || 'Quantum worker crashed');
        for (const [, job] of this.pending) {
          job.reject(err);
        }
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
      };
      this.worker = worker;
      return worker;
    } catch {
      return null;
    }
  }

  async simulate(
    circuit: CircuitIR,
    options?: SimulationOptions,
  ): Promise<SimulationResult> {
    const worker = this.ensureWorker();
    if (!worker) {
      return this.fallback.simulate(circuit, options);
    }

    const id = this.nextId++;
    return new Promise<SimulationResult>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, circuit, options });
    });
  }

  dispose(): void {
    for (const [, job] of this.pending) {
      job.reject(new Error('Simulator disposed'));
    }
    this.pending.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export function createSimulatorEngine(): SimulatorEngine {
  return new WorkerSimulatorEngine();
}
