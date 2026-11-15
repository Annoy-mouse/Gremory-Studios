/**
 * When the bonus train starts: the third Scatter to LAND in a reveal (independent of the Scatter sound counter, which
 * can reset as soon as the reels settle). A fourth or later Scatter does not restart it, and Scatters sliding down in
 * a tumble are not new landings.
 */
export class TrainTrigger {
	private count = 0;
	private started = false;

	reset() {
		this.count = 0;
		this.started = false;
	}

	land(isScatter: boolean, tumble = false): boolean {
		if (!isScatter || tumble) return false;
		this.count += 1;
		if (this.count < 3 || this.started) return false;
		this.started = true;
		return true;
	}
}
