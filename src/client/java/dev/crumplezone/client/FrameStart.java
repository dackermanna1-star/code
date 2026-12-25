package dev.crumplezone.client;

/** Lets the camera mixin announce a new frame. */
public final class FrameStart {
	private FrameStart() {
	}

	public static void run() {
		RenderClock.beginFrame();
	}
}
