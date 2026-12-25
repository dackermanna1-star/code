package dev.crumplezone.client.mesh;

import dev.crumplezone.vehicle.VehicleSpec;

/** Cosmetic details of the front and rear ends. Lateral values are fractions of the half width, heights are band fractions. */
final class Style {
	double lampIn = 0.52;
	double lampLo = 0.62;
	double lampHi = 0.88;
	/** How far the lamp wraps around the corner, in metres behind the nose. */
	double lampWrap = 0.42;
	double grille = 0.40;
	double grilleLo = 0.52;
	double grilleHi = 0.88;
	double intake = 0.62;
	double intakeLo = 0.10;
	double intakeHi = 0.32;
	double tailIn = 0.48;
	double tailLo = 0.62;
	double tailHi = 0.86;
	double tailWrap = 0.36;
	double bumperTop = 0.48;
	double rearBumperTop = 0.48;
	boolean darkBumpers;
	boolean chromeBumpers;
	double flare = 0.035;
	double flareOut = 0.008;
	boolean darkFlares;
	boolean spoiler;
	boolean splitter;
	boolean bullBar;
	boolean lightBar;
	boolean stacks;
	boolean stripes;
	boolean roofRails;
	int exhausts = 1;
	double exhaustX = 0.6;
	double sill = 0.10;

	static Style of(VehicleSpec s) {
		Style t = new Style();
		switch (s.id) {
			case "stiletto" -> {
				t.lampIn = 0.60;
				t.lampLo = 0.66;
				t.lampHi = 0.90;
				t.lampWrap = 0.72;
				t.grille = 0.46;
				t.grilleLo = 0.20;
				t.grilleHi = 0.44;
				t.intake = 0.88;
				t.intakeLo = 0.10;
				t.intakeHi = 0.34;
				t.bumperTop = 0.60;
				t.rearBumperTop = 0.55;
				t.tailIn = 0.30;
				t.tailLo = 0.74;
				t.tailHi = 0.88;
				t.tailWrap = 0.25;
				t.spoiler = true;
				t.splitter = true;
				t.stripes = true;
				t.exhausts = 4;
				t.exhaustX = 0.45;
				t.flare = 0.045;
				t.flareOut = 0.016;
			}
			case "pip" -> {
				t.lampIn = 0.50;
				t.lampLo = 0.56;
				t.lampHi = 0.90;
				t.lampWrap = 0.46;
				t.grille = 0.34;
				t.grilleLo = 0.62;
				t.grilleHi = 0.78;
				t.intake = 0.50;
				t.intakeHi = 0.36;
				t.tailIn = 0.70;
				t.tailLo = 0.58;
				t.tailHi = 0.96;
				t.tailWrap = 0.28;
			}
			case "packmule", "goliath" -> {
				t.lampIn = 0.60;
				t.lampLo = 0.56;
				t.lampHi = 0.90;
				t.lampWrap = 0.22;
				t.grille = 0.56;
				t.grilleLo = 0.48;
				t.grilleHi = 0.92;
				t.intake = 0.45;
				t.intakeLo = 0.08;
				t.intakeHi = 0.24;
				t.tailIn = 0.84;
				t.tailLo = 0.42;
				t.tailHi = 0.88;
				t.tailWrap = 0.10;
				t.bumperTop = 0.40;
				t.rearBumperTop = 0.34;
				t.chromeBumpers = !s.id.equals("goliath");
				t.darkBumpers = s.id.equals("goliath");
				t.darkFlares = true;
				t.flare = 0.085;
				t.flareOut = 0.035;
				t.bullBar = true;
				t.lightBar = true;
				t.stacks = s.id.equals("goliath");
				t.stripes = s.id.equals("goliath");
			}
			case "breadbox" -> {
				t.lampIn = 0.56;
				t.lampLo = 0.50;
				t.lampHi = 0.80;
				t.lampWrap = 0.34;
				t.grille = 0.48;
				t.grilleLo = 0.50;
				t.grilleHi = 0.74;
				t.intake = 0.50;
				t.tailIn = 0.86;
				t.tailLo = 0.52;
				t.tailHi = 0.98;
				t.tailWrap = 0.10;
				t.darkBumpers = true;
				t.bumperTop = 0.38;
				t.rearBumperTop = 0.33;
				t.sill = 0.14;
			}
			default -> {
				t.exhausts = 2;
			}
		}
		return t;
	}
}
