package dev.crumplezone.world;

import dev.crumplezone.net.CarStatus;

/** What the client keeps for a vehicle. Lives here so that the shared entity class can ask it questions. */
public interface CarView {
	/** Once per client tick, before riders are positioned. */
	void tick();

	/** Pose at the moment currently shown: origin, left, up, forward. */
	double[] pose();

	CarStatus status();

	Shell shell();

	void removed();
}
