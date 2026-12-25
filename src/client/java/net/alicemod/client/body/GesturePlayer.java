package net.alicemod.client.body;

import net.alicemod.character.Gesture;
import net.alicemod.client.rig.PoseBuffer;
import org.jspecify.annotations.Nullable;

/** Plays gestures, cross-fading when a new one interrupts the last. */
public final class GesturePlayer {
	private static final float FADE = 0.28f;

	private @Nullable Playing current;
	private @Nullable Playing previous;

	public void play(Gesture gesture) {
		GestureLibrary.Clip clip = GestureLibrary.INSTANCE.get(gesture);
		if (clip == null) {
			return;
		}
		if (this.current != null) {
			this.previous = this.current;
			this.previous.fade = FADE;
		}
		this.current = new Playing(gesture, clip);
	}

	public void update(float dt) {
		if (this.current != null) {
			this.current.time += dt;
			if (this.current.time >= this.current.clip.length()) {
				this.current = null;
			}
		}
		if (this.previous != null) {
			this.previous.time += dt;
			this.previous.fade -= dt;
			if (this.previous.fade <= 0.0f || this.previous.time >= this.previous.clip.length()) {
				this.previous = null;
			}
		}
	}

	public void apply(PoseBuffer pose) {
		if (this.previous != null) {
			this.previous.clip.apply(pose, this.previous.time, this.previous.fade / FADE);
		}
		if (this.current != null) {
			this.current.clip.apply(pose, this.current.time, 1.0f);
		}
	}

	public Gesture active() {
		return this.current == null ? Gesture.NONE : this.current.gesture;
	}

	private static final class Playing {
		private final Gesture gesture;
		private final GestureLibrary.Clip clip;
		private float time;
		private float fade;

		private Playing(Gesture gesture, GestureLibrary.Clip clip) {
			this.gesture = gesture;
			this.clip = clip;
		}
	}
}
