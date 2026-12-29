package dev.ashlar.draw;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.Locale;

import org.junit.jupiter.api.Test;

class UiFontTest {
	@Test
	void glyphsMatchTheScreenPixels() {
		assertEquals(1, UiFont.bestScale(0.4F));
		assertEquals(3, UiFont.bestScale(3.0F));
		assertEquals(10, UiFont.bestScale(10.0F));
		assertEquals(7, UiFont.bestScale(14.0F), "an even fraction stays sharp");
		assertEquals(10, UiFont.bestScale(13.0F));
	}

	@Test
	void everySizeExists() {
		for (UiFont.Role role : UiFont.Role.values()) {
			for (int scale = 1; scale <= 10; scale++) {
				String path = "/assets/ashlar/font/" + role.name().toLowerCase(Locale.ROOT) + "_" + scale + ".json";
				assertNotNull(UiFontTest.class.getResource(path), path);
			}
		}
	}
}
