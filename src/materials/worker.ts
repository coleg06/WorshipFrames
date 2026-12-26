// SPDX-License-Identifier: Apache-2.0
import { decodePlate } from './decode.js';

// This entry runs in a dedicated worker. Only the host supplies image
// data from its installed catalog. No user input, URL or fetch path.
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  self.onmessage = ({ data }: MessageEvent<string>) => {
    try {
      const decoded = decodePlate(data);
      self.postMessage(decoded, { transfer: [decoded.data.buffer] });
    } catch {
      // Fallback to the local decoder, which reports a normal load error
      // if the original encoded data itself is invalid.
      self.postMessage(null);
    }
  };
}
