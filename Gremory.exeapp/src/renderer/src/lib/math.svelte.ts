import type { JobLogLine, JobState, SdkConnectionStatus, SimulationSettings } from '@shared/math.ts';
import { api, errorMessage, unwrap } from './api.ts';
import { toasts } from './toasts.svelte.ts';

/** Live state for Math Studio: the SDK connection and the currently running job. */
class MathStore {
  connection = $state<SdkConnectionStatus | null>(null);
  checking = $state(false);
  connectionError = $state<string | null>(null);
  job = $state<JobState | null>(null);
  /** Last finished job (kept so the UI can show its summary). */
  lastJob = $state<JobState | null>(null);
  log = $state<JobLogLine[]>([]);
  /** Increments when a job finishes so pages can reload project data. */
  finishedTick = $state(0);
  /** Settings handed from History (“Run again”) to the Simulation Centre. */
  pendingSettings = $state<{ settings: SimulationSettings; from: string } | null>(null);
  private subscribed = false;

  async loadConnection(refresh = false): Promise<void> {
    this.checking = true;
    try {
      this.connection = await unwrap(api.math.connection(refresh));
      this.connectionError = null;
    } catch (err) {
      this.connectionError = errorMessage(err);
    } finally {
      this.checking = false;
    }
  }

  setConnection(c: SdkConnectionStatus | null): void {
    if (c) this.connection = c;
  }

  async init(): Promise<void> {
    if (this.subscribed) return;
    this.subscribed = true;
    api.math.onEvent((e) => {
      if (e.type === 'job') {
        const running = e.state.status === 'running';
        if (!this.job || this.job.id !== e.state.id) this.log = [];
        this.job = running ? e.state : null;
        if (!running) {
          this.lastJob = e.state;
          this.finishedTick++;
          if (e.state.status === 'succeeded') toasts.success(finishedMessage(e.state));
          else if (e.state.status === 'cancelled') toasts.show('Cancelled. No results were saved as successful.');
          else toasts.error(e.state.error ?? 'The task failed.');
        }
      } else {
        this.log.push(...e.lines);
        if (this.log.length > 2500) this.log.splice(0, this.log.length - 2500);
      }
    });
    try {
      const snap = await unwrap(api.math.currentJob());
      if (snap) {
        this.job = snap.state;
        this.log = snap.log;
      }
    } catch {
      /* nothing running */
    }
  }
}

function finishedMessage(s: JobState): string {
  if (s.kind === 'simulation') return 'Simulation finished. Results are ready.';
  if (s.kind === 'validation') return 'Validation finished.';
  return 'Python environment is ready.';
}

export const math = new MathStore();

/** Plain-language definitions shown as tooltips throughout Math Studio. */
export const GLOSSARY: Record<string, string> = {
  rtp: 'Return to player: the long-run share of the stake paid back as wins. 96.5% means 96.5 returned per 100 staked, on average over very many rounds.',
  weightedRtp:
    'RTP calculated from the final, optimised lookup table: every outcome’s payout × its weight, divided by total weight and the mode cost. This is what the RGS uses.',
  rawRtp:
    'The plain average of every simulated outcome before optimisation. The SDK deliberately over-samples features (e.g. forcing bonus outcomes), so this number is not the game’s RTP.',
  hitFrequency: 'Share of rounds that pay anything. Also shown as “1 in N” rounds.',
  stdDev:
    'Standard deviation of the win per round, divided by the mode cost (the SDK’s “std”). Higher means more volatile: bigger but rarer wins. Studio does not convert this into a “high/medium/low” label.',
  maxWin: 'Largest payout that appears with non-zero weight, in multiples of the base bet.',
  wincap: 'The configured maximum win for the mode (from the SDK config). No outcome may pay more.',
  cost: 'How many base bets one round of this mode costs. Bonus buys usually cost more than 1×.',
  weight: 'How often the RGS picks an outcome. Probability = weight ÷ total weight of the mode.',
  optimisation:
    'The SDK’s Rust optimiser re-weights simulated outcomes so each mode hits its target RTP and feature frequencies. Without it, published RTPs are usually far from target.',
  criteria: 'The simulation category an outcome was generated under (from the game’s distributions, e.g. basegame, freegame, wincap, 0).',
  bonusFrequency:
    'How often a round triggers a feature, measured from the recorded books: the weighted share of outcomes containing a trigger event (e.g. freeSpinTrigger). Bonus-buy modes always trigger.',
  seed: 'The SDK seeds every simulation from its index (and criteria assignment from a fixed seed), so the same settings and game code always produce the same books. It has no seed setting to change.',
  rtpDeviation: 'Difference between the measured RTP and the RTP configured in game_config.py (or your target, where shown).',
  riskChecks: 'Stake Studio’s volatility and tail-risk limits from the SDK (utils/rgs_verification.py). Failing them lowers the maximum bet template, but does not block submission.',
  submission: 'Hard limits from the SDK that Stake Studio enforces on upload, e.g. RTP between 96.0% and 96.7% and a 1× base mode.',
};
