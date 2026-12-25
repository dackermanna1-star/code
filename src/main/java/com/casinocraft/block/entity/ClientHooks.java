package com.casinocraft.block.entity;

/** Lets the client source set attach looping sounds to machines without the common code referring to client classes. */
@FunctionalInterface
public interface ClientHooks {
	void onTick(MachineBlockEntity machine);

	/** Installed by the client entry point. */
	final class Holder {
		private static ClientHooks hooks = machine -> {
		};

		private Holder() {
		}

		public static void install(ClientHooks hooks) {
			Holder.hooks = hooks;
		}

		static ClientHooks get() {
			return hooks;
		}
	}
}
