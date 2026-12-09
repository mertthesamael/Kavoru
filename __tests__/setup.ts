// Preloaded before every test file (see bunfig.toml).
//
// Envelope assertions compare a response against createResponse(...), and both
// stamp `timestamp` with the current time. When the two calls straddle a
// millisecond boundary the comparison fails at random. Freezing the clock makes
// every timestamp in the run identical. Timers are unaffected.
import { setSystemTime } from "bun:test";

setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
