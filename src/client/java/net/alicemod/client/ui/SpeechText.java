package net.alicemod.client.ui;

import java.util.ArrayList;
import java.util.List;
import net.alicemod.client.speech.SpeechPlayback;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Style;

/**
 * Lays out what she is saying and lets it appear letter by letter, in step with her mouth. Lines are
 * broken for the whole text up front, so no word jumps to the next line while it is being said.
 */
final class SpeechText {
	static final int LINE_HEIGHT = 11;
	private static final float FADE = 0.16f;

	private record Row(int start, int end) {
	}

	private final Font font;
	private final String text;
	private final int width;
	private final List<Row> rows = new ArrayList<>();

	SpeechText(Font font, String text, int width) {
		this.font = font;
		this.text = text;
		this.width = width;
		font.getSplitter().splitLines(text, width, Style.EMPTY, false, (style, start, end) -> this.rows.add(new Row(start, end)));
	}

	boolean fits(Font font, String text, int width) {
		return this.font == font && this.width == width && this.text.equals(text);
	}

	int rows() {
		return Math.max(1, this.rows.size());
	}

	float widestRow() {
		float widest = 0.0f;
		for (Row row : this.rows) {
			widest = Math.max(widest, Ui.width(this.font, this.text.substring(row.start, row.end)));
		}
		return widest;
	}

	/** @param speech how far she has got, or null to show everything */
	void draw(GuiGraphics graphics, SpeechPlayback speech, float x, float y, int rgb, float alpha) {
		for (int i = 0; i < this.rows.size(); i++) {
			Row row = this.rows.get(i);
			float top = y + i * LINE_HEIGHT;
			int settled = row.end;
			if (speech != null) {
				settled = row.start;
				while (settled < row.end && speech.ageOf(settled) >= FADE) {
					settled++;
				}
			}
			String done = this.text.substring(row.start, settled);
			Ui.text(graphics, this.font, done, x, top, Ui.color(rgb, alpha));
			if (settled == row.end) {
				continue;
			}
			float cursor = x + Ui.width(this.font, done);
			for (int c = settled; c < row.end; c++) {
				float age = speech.ageOf(c);
				if (age < 0.0f) {
					return;
				}
				String letter = this.text.substring(c, c + 1);
				float appeared = age / FADE;
				Ui.text(graphics, this.font, letter, cursor, top + (1.0f - Ui.easeOut(appeared)) * 2.0f, Ui.color(rgb, alpha * appeared));
				cursor += Ui.width(this.font, letter);
			}
		}
	}
}
