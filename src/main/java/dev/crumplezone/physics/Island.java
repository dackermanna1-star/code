package dev.crumplezone.physics;

import java.util.ArrayList;
import java.util.List;

/** A group of cars close enough to touch, with everything they can touch, simulated together on one thread. */
public final class Island {
	/** Receives the state of a car part-way through a tick. */
	public interface Sampler {
		void sample(CarSim car, int index);
	}

	public final List<CarSim> cars = new ArrayList<>();
	/** One grid per car. */
	public final List<VoxelGrid> grids = new ArrayList<>();
	public final List<Collider> colliders = new ArrayList<>();
	public final List<Obstacle> obstacles = new ArrayList<>();

	/** Advances everything by a number of solver steps, sampling the cars evenly along the way. */
	public void run(int steps, int samples, Sampler sampler) {
		double dt = SoftBody.DT;
		double span = steps * dt;
		int n = this.cars.size();
		CarSim[] cars = this.cars.toArray(new CarSim[0]);
		VoxelGrid[] grids = this.grids.toArray(new VoxelGrid[0]);
		Collider[] colliders = this.colliders.toArray(new Collider[0]);
		Obstacle[] obstacles = this.obstacles.toArray(new Obstacle[0]);

		for (CarSim c : cars) {
			c.beginTick(span);
		}

		for (int step = 1, sampled = 0; step <= steps; step++) {
			for (int i = 0; i < n; i++) {
				cars[i].stepVelocity(grids[i], dt);

				if (step % 4 == 0) {
					cars[i].buoyancy(grids[i], dt * 4);
				}

				cars[i].body.collideWorld(grids[i], dt);
			}

			for (Collider c : colliders) {
				c.step(dt);
			}

			for (Obstacle o : obstacles) {
				for (CarSim c : cars) {
					o.collide(c);
				}

				o.move(dt);
			}

			for (CarSim c : cars) {
				c.body.integratePosition(dt);

				if (step % 20 == 0) {
					c.updateFrame();
				}
			}

			while (sampled < samples && step * samples >= (sampled + 1) * steps) {
				for (CarSim c : cars) {
					sampler.sample(c, sampled);
				}

				sampled++;
			}
		}

		for (CarSim c : cars) {
			c.endTick(span);
		}
	}
}
