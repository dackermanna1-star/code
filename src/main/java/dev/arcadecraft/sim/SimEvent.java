package dev.arcadecraft.sim;

/** A feedback cue at a position in the simulation's own coordinate space. */
public record SimEvent(Cue cue, float x, float y, float z, int value) {
}
