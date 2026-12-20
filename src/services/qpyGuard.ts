/**
 * Rejects binary / QPY payloads so untrusted QPY data is never deserialized.
 */
export function assertSafeOpenQasmInput(source: string): void {
  if (source.startsWith('QISKIT')) {
    throw new Error('Untrusted binary or QPY payloads are rejected. Submit OpenQASM 3 text only.');
  }
  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    if ((code >= 0 && code <= 8) || (code >= 14 && code <= 31)) {
      throw new Error('Untrusted binary or QPY payloads are rejected. Submit OpenQASM 3 text only.');
    }
  }
}
