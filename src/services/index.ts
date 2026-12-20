import { createLiveStubServices } from './liveStubs';
import { createMockServices } from './mockServices';
import { type QBridgeServices, type ServiceMode } from './types';

let cachedServices: QBridgeServices | null = null;

export function resolveServiceMode(override?: ServiceMode): ServiceMode {
  if (override) return override;
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_SERVICE_MODE
      : undefined;
  return raw === 'live' ? 'live' : 'mock';
}

export function getServices(modeOverride?: ServiceMode): QBridgeServices {
  const mode = resolveServiceMode(modeOverride);
  if (cachedServices && cachedServices.mode === mode && !modeOverride) {
    return cachedServices;
  }
  const instance =
    mode === 'live' ? createLiveStubServices() : createMockServices();
  if (!modeOverride) {
    cachedServices = instance;
  }
  return instance;
}

export type * from './types';
