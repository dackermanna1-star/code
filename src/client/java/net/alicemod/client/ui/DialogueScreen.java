package net.alicemod.client.ui;

import java.util.ArrayList;
import java.util.List;
import net.alicemod.character.Emotion;
import net.alicemod.client.AliceAnimator;
import net.alicemod.client.ClientConfig;
import net.alicemod.client.camera.ConversationCamera;
import net.alicemod.client.speech.SpeechPlayback;
import net.alicemod.entity.AliceEntity;
import net.alicemod.memory.RelationshipLevel;
import net.alicemod.network.DialogueActionPayload;
import net.alicemod.network.DialogueActionPayload.Action;
import net.alicemod.network.DialoguePayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.Component;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import org.jspecify.annotations.Nullable;

/**
 * The conversation window: who is talking and how she feels, what she says, and what to answer. It sits
 * at the lower edge so that she herself stays the centre of attention. The game keeps running.
 */
public final class DialogueScreen extends Screen {
	private static final int MARGIN = 8;
	private static final int PADDING = 8;
	private static final int GAP = 3;
	private static final int MAX_WIDTH = 304;
	private static final int PORTRAIT_WIDTH = 44;
	private static final int HEADER = 12;
	private static final int INPUT_HEIGHT = 14;

	private final AliceEntity alice;
	private DialoguePayload turn;
	private final List<Chip> answers = new ArrayList<>();
	private @Nullable Chip changeTopic;
	private @Nullable Chip goodbye;
	private @Nullable EditBox input;
	private String draft = "";
	private @Nullable SpeechText text;

	private long lastFrame = Util.getMillis();
	private float shown;
	private float height0;
	private float inputGlow;
	private float moodRed = -1.0f;
	private float moodGreen;
	private float moodBlue;
	private float dots;
	/** Set once something was answered, until she replies. */
	private boolean waiting;
	private long answeredAt;
	private boolean closing;

	public DialogueScreen(AliceEntity alice, DialoguePayload turn) {
		super(Component.translatable("alice.ui.title"));
		this.alice = alice;
		this.turn = turn;
	}

	public AliceEntity alice() {
		return this.alice;
	}

	/** She said something new. */
	public void show(DialoguePayload turn) {
		this.turn = turn;
		this.waiting = false;
		this.closing = false;
		this.text = null;
		if (this.input != null && this.answeredAt > 0L) {
			this.draft = this.input.getValue();
		}
		this.rebuildWidgets();
	}

	/** The conversation is over: fades out, unless something urgent needs the player's attention. */
	public void fadeOut() {
		this.closing = true;
	}

	// --- layout -----------------------------------------------------------------------------

	private int panelWidth() {
		return Math.min(MAX_WIDTH, this.width - MARGIN * 2);
	}

	private int left() {
		return (this.width - this.panelWidth()) / 2;
	}

	private boolean hasPortrait() {
		return ClientConfig.get().portrait && this.panelWidth() >= 230;
	}

	private int textLeft() {
		return this.left() + PADDING + (this.hasPortrait() ? PORTRAIT_WIDTH + 5 : 0);
	}

	private int textWidth() {
		return this.left() + this.panelWidth() - PADDING - this.textLeft();
	}

	private SpeechText text() {
		Font font = UiFont.text();
		if (this.text == null || !this.text.fits(font, this.turn.script().text(), this.textWidth())) {
			this.text = new SpeechText(font, this.turn.script().text(), this.textWidth());
		}
		return this.text;
	}

	private int speechHeight() {
		return HEADER + Math.max(2, this.text().rows()) * SpeechText.LINE_HEIGHT;
	}

	private int answersHeight() {
		int bottom = 0;
		for (Chip answer : this.answers) {
			bottom = Math.max(bottom, answer.getY() + Chip.HEIGHT - this.answersTop);
		}
		return bottom == 0 ? 0 : bottom + GAP + 2;
	}

	private int answersTop;

	private int targetHeight() {
		return PADDING + this.speechHeight() + 6 + this.answersHeight() + INPUT_HEIGHT + PADDING - 2;
	}

	@Override
	protected void init() {
		Font font = UiFont.text();
		this.answers.clear();
		int right = this.left() + this.panelWidth() - PADDING;
		int start = this.left() + PADDING;

		// Answers flow like words in a paragraph, so short ones share a row.
		int x = start;
		int y = 0;
		for (int i = 0; i < this.turn.options().size(); i++) {
			int index = i;
			Chip chip = new Chip(font, shorten(font, this.turn.options().get(i), right - start - 26), Integer.toString(i + 1), false, 0.05f + i * 0.055f, () -> this.choose(index));
			if (x > start && x + chip.getWidth() > right) {
				x = start;
				y += Chip.HEIGHT + GAP;
			}
			chip.setPosition(x, y);
			x += chip.getWidth() + GAP;
			this.answers.add(chip);
		}
		this.answersTop = 0;
		int inputTop = this.height - MARGIN - PADDING + 2 - INPUT_HEIGHT;
		int shift = inputTop - this.answersHeight();
		this.answersTop = shift;
		for (Chip chip : this.answers) {
			chip.setY(chip.getY() + shift);
			this.addWidget(chip);
		}

		this.goodbye = new Chip(font, I18n.get("alice.ui.goodbye"), null, true, 0.0f, this::sayGoodbye);
		this.changeTopic = new Chip(font, I18n.get("alice.ui.change_topic"), null, true, 0.0f, this::changeSubject);
		this.goodbye.setPosition(right - this.goodbye.getWidth() + 3, inputTop);
		this.changeTopic.setPosition(this.goodbye.getX() - this.changeTopic.getWidth(), inputTop);

		boolean focused = this.input != null && this.input.isFocused();
		this.input = new EditBox(font, start + 8, inputTop + 3, this.changeTopic.getX() - start - 18, 9, Component.translatable("alice.ui.say_something"));
		this.input.setBordered(false);
		this.input.setTextShadow(false);
		this.input.setTextColor(Ui.color(Ui.CREAM, 1.0f));
		this.input.setMaxLength(DialogueActionPayload.MAX_TEXT);
		this.input.setValue(this.draft);
		this.input.setResponder(value -> this.draft = value);
		this.addWidget(this.input);
		this.addWidget(this.changeTopic);
		this.addWidget(this.goodbye);
		if (focused) {
			this.setFocused(this.input);
		}
		if (this.height0 == 0.0f) {
			this.height0 = this.targetHeight();
		}
	}

	private static String shorten(Font font, String label, int width) {
		return Ui.width(font, label) <= width ? label : font.plainSubstrByWidth(label, width - 8) + "…";
	}

	@Override
	protected void setInitialFocus() {
		// Nothing is focused at first, so that number keys pick answers and letters start a message.
	}

	// --- drawing ----------------------------------------------------------------------------

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		long now = Util.getMillis();
		float seconds = Math.min(0.1f, (now - this.lastFrame) / 1000.0f);
		this.lastFrame = now;
		float partial = this.minecraft.getDeltaTracker().getGameTimeDeltaPartialTick(true);
		AliceAnimator animator = AliceAnimator.of(this.alice);
		animator.update(this.alice, partial);
		if (!this.closing) {
			ConversationCamera.INSTANCE.frame(partial);
		}

		this.shown = Mth.clamp(this.shown + (this.closing ? -seconds / 0.16f : seconds / 0.28f), 0.0f, 1.0f);
		if (this.closing && this.shown <= 0.0f) {
			this.minecraft.setScreen(null);
			return;
		}
		float alpha = Ui.easeOut(this.shown);
		int rise = Math.round((1.0f - alpha) * 12.0f);
		this.height0 = Ui.approach(this.height0, this.targetHeight(), 16.0f, seconds);

		int x = this.left();
		int width = this.panelWidth();
		int height = Math.round(this.height0);
		int y = this.height - MARGIN - height + rise;

		graphics.fillGradient(0, this.height / 2, this.width, this.height, 0x00000000, Ui.color(0x0A070D, alpha * 0.5f));
		Ui.shadow(graphics, x, y, width, height, 16, Ui.color(0x000000, alpha * 0.45f));
		Ui.panel(graphics, x, y, width, height, 9, Ui.color(Ui.INK, alpha * ClientConfig.get().backgroundOpacity));
		Ui.border(graphics, x, y, width, height, 9, Ui.color(Ui.EDGE, alpha * 0.17f));

		SpeechPlayback speech = animator.speech();
		boolean speaking = speech != null && !speech.isFinished();
		Emotion emotion = animator.displayedEmotion(this.alice);
		int mood = this.mood(emotion, seconds);
		int textTop = y + PADDING + HEADER;

		if (this.hasPortrait()) {
			int bottom = this.answersTop - 5 + rise;
			int top = bottom - 56;
			Ui.glow(graphics, x + 1, top + 4, PORTRAIT_WIDTH + 10, bottom - top - 4, Ui.color(mood, alpha * 0.2f));
			Portrait.draw(graphics, this.alice, partial, x + 2, top, PORTRAIT_WIDTH + 8, bottom - top, alpha);
			// Her shoulders sink into the panel instead of being cut off.
			graphics.fillGradient(x + 2, bottom - 13, x + PORTRAIT_WIDTH + 10, bottom, Ui.color(Ui.INK, 0.0f), Ui.color(Ui.INK, alpha));
		}
		this.header(graphics, y + PADDING, mood, emotion, speaking, alpha, seconds);

		float textAlpha = alpha * (this.waiting ? 0.55f : 0.96f);
		this.text().draw(graphics, speech != null && !speech.isAmbient() ? speech : null, this.textLeft(), textTop, Ui.CREAM, textAlpha);

		int line = this.answersTop - 5 + rise;
		graphics.fill(x + PADDING, line, x + width - PADDING, line + 1, Ui.color(Ui.EDGE, alpha * 0.08f));

		boolean usable = !this.waiting && !this.closing;
		for (Chip answer : this.answers) {
			answer.active = usable;
			if (!this.waiting) {
				answer.setPresence(speaking ? 0.5f : 1.0f);
			}
			answer.draw(graphics, mouseX, mouseY, seconds, alpha, rise);
		}
		this.input(graphics, mouseX, mouseY, partialTick, rise, alpha, seconds);
		for (Chip quiet : List.of(this.changeTopic, this.goodbye)) {
			quiet.active = quiet == this.goodbye || usable;
			quiet.draw(graphics, mouseX, mouseY, seconds, alpha * (quiet.active ? 1.0f : 0.4f), rise);
		}
	}

	private void header(GuiGraphics graphics, int y, int mood, Emotion emotion, boolean speaking, float alpha, float seconds) {
		Font bold = UiFont.bold();
		Font font = UiFont.text();
		float x = this.textLeft();
		String name = this.alice.getDisplayName().getString();
		Ui.text(graphics, bold, name, x, y, Ui.color(Ui.GINGER, alpha));
		x += Ui.width(bold, name) + 6.0f;

		float pulse = speaking ? 0.75f + 0.25f * Mth.sin(Util.getMillis() / 170.0f) : 1.0f;
		Ui.glow(graphics, Math.round(x) - 4, y - 2, 13, 13, Ui.color(mood, alpha * 0.5f * pulse));
		Ui.dot(graphics, Math.round(x), y + 2, 5, Ui.color(mood, alpha * pulse));
		x += 9.0f;
		String feeling = I18n.get(emotion.translationKey());
		Ui.text(graphics, font, feeling, x, y, Ui.color(mood, alpha * 0.75f));
		x += Ui.width(font, feeling) + 5.0f;

		this.dots = this.waiting ? this.dots + seconds : 0.0f;
		if (this.dots > 0.12f) {
			for (int i = 0; i < 3; i++) {
				float wave = 0.5f + 0.5f * Mth.sin(this.dots * 7.0f - i * 0.9f);
				Ui.dot(graphics, Math.round(x) + i * 5, y + 4, 3, Ui.color(Ui.CREAM, alpha * (0.2f + 0.6f * wave)));
			}
		}

		String bond = I18n.get(RelationshipLevel.byIndex(this.turn.relationship()).translationKey());
		float end = this.left() + this.panelWidth() - PADDING;
		Ui.text(graphics, font, bond, end - Ui.width(font, bond), y, Ui.color(Ui.CREAM, alpha * 0.36f));
	}

	private void input(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, int rise, float alpha, float seconds) {
		EditBox box = this.input;
		int x = box.getX() - 8;
		int y = box.getY() - 3;
		int width = box.getWidth() + 14;
		boolean asked = this.turn.expectsText() && !this.waiting && !box.isFocused() && box.getValue().isEmpty();
		float target = box.isFocused() ? 1.0f : asked ? 0.45f + 0.35f * Mth.sin(Util.getMillis() / 420.0f) : box.isMouseOver(mouseX, mouseY) ? 0.35f : 0.0f;
		this.inputGlow = Ui.approach(this.inputGlow, target, 12.0f, seconds);
		graphics.pose().pushMatrix();
		graphics.pose().translate(0.0f, rise);
		Ui.panel(graphics, x, y, width, INPUT_HEIGHT, 6, Ui.color(0x000000, alpha * (0.22f + 0.1f * this.inputGlow)));
		Ui.border(graphics, x, y, width, INPUT_HEIGHT, 6, Ui.color(this.inputGlow > 0.05f ? Ui.GINGER : Ui.EDGE, alpha * (0.13f + 0.5f * this.inputGlow)));
		if (box.getValue().isEmpty() && !box.isFocused()) {
			String hint = I18n.get(this.turn.expectsText() ? "alice.ui.tell_her" : "alice.ui.say_something");
			Ui.text(graphics, UiFont.text(), hint, box.getX(), box.getY(), Ui.color(Ui.CREAM, alpha * (0.34f + 0.3f * this.inputGlow)));
		}
		box.setTextColor(Ui.color(Ui.CREAM, alpha));
		box.render(graphics, mouseX, mouseY, partialTick);
		graphics.pose().popMatrix();
	}

	/** Fades the status light from one mood's colour to the next. */
	private int mood(Emotion emotion, float seconds) {
		int target = emotion.color();
		if (this.moodRed < 0.0f) {
			this.moodRed = ARGB.red(target);
			this.moodGreen = ARGB.green(target);
			this.moodBlue = ARGB.blue(target);
		}
		this.moodRed = Ui.approach(this.moodRed, ARGB.red(target), 5.0f, seconds);
		this.moodGreen = Ui.approach(this.moodGreen, ARGB.green(target), 5.0f, seconds);
		this.moodBlue = Ui.approach(this.moodBlue, ARGB.blue(target), 5.0f, seconds);
		return ARGB.color(0, Math.round(this.moodRed), Math.round(this.moodGreen), Math.round(this.moodBlue));
	}

	@Override
	public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		// The world is the background.
	}

	// --- answering --------------------------------------------------------------------------

	private void send(Action action, int option, String message) {
		ClientPlayNetworking.send(new DialogueActionPayload(action, this.turn.sequence(), option, message));
		this.waiting = true;
		this.answeredAt = Util.getMillis();
	}

	public void choose(int index) {
		if (this.waiting || this.closing || index >= this.answers.size()) {
			return;
		}
		for (int i = 0; i < this.answers.size(); i++) {
			this.answers.get(i).setPresence(i == index ? 1.0f : 0.0f);
		}
		this.answers.get(index).markChosen();
		this.send(Action.CHOOSE, index, "");
	}

	private void sayInput() {
		String message = this.input.getValue().strip();
		if (message.isEmpty() || this.waiting || this.closing) {
			return;
		}
		this.answers.forEach(a -> a.setPresence(0.0f));
		this.draft = "";
		this.input.setValue("");
		this.send(Action.SAY, 0, message);
	}

	private void changeSubject() {
		if (!this.waiting && !this.closing) {
			this.answers.forEach(a -> a.setPresence(0.0f));
			this.send(Action.CHANGE_TOPIC, 0, "");
		}
	}

	private void sayGoodbye() {
		if (!this.closing) {
			this.send(Action.END, 0, "");
			this.fadeOut();
		}
	}

	/** Lets her finish at once, for players who read faster than she talks. */
	private boolean skip() {
		SpeechPlayback speech = AliceAnimator.of(this.alice).speech();
		if (speech == null || speech.isFinished()) {
			return false;
		}
		speech.skip();
		return true;
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		boolean typing = this.input != null && this.input.isFocused();
		if (event.isEscape()) {
			if (typing) {
				this.setFocused(null);
			} else {
				this.sayGoodbye();
			}
			return true;
		}
		if (typing) {
			if (event.isConfirmation()) {
				this.sayInput();
				return true;
			}
			return super.keyPressed(event);
		}
		int digit = event.getDigit();
		if (digit >= 1 && digit <= this.answers.size() && !event.hasControlDown() && !event.hasAltDown()) {
			this.choose(digit - 1);
			return true;
		}
		if (event.isSelection() && !(this.getFocused() instanceof Chip)) {
			if (!this.skip() && event.isConfirmation()) {
				this.setFocused(this.input);
			}
			return true;
		}
		return super.keyPressed(event);
	}

	@Override
	public boolean charTyped(CharacterEvent event) {
		boolean picksAnswer = event.codepoint() >= '1' && event.codepoint() < '1' + this.answers.size();
		if (this.input != null && !this.input.isFocused() && !this.closing && !picksAnswer && !Character.isWhitespace(event.codepoint())) {
			// Just start typing.
			this.setFocused(this.input);
		}
		return super.charTyped(event);
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
		if (super.mouseClicked(event, doubled)) {
			return true;
		}
		this.setFocused(null);
		return this.skip();
	}

	@Override
	public void tick() {
		if (this.alice.isRemoved() || this.minecraft.player == null || !this.minecraft.player.isAlive()) {
			this.minecraft.setScreen(null);
		}
	}

	@Override
	public void added() {
		ConversationCamera.INSTANCE.begin(this.alice);
	}

	@Override
	public void removed() {
		ConversationCamera.INSTANCE.end();
		AliceAnimator animator = AliceAnimator.of(this.alice);
		SpeechPlayback speech = animator.speech();
		if (speech != null && !speech.isAmbient()) {
			animator.stopSpeaking();
		}
		if (!this.closing && this.minecraft.getConnection() != null && !this.alice.isRemoved()) {
			// Replaced by some other screen: she should not keep waiting for an answer.
			ClientPlayNetworking.send(new DialogueActionPayload(Action.END, this.turn.sequence(), 0, ""));
		}
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	/** The buttons as they are now, for tests. */
	public List<String> labels() {
		return this.turn.options();
	}

	public DialoguePayload turn() {
		return this.turn;
	}

	public boolean isWaiting() {
		return this.waiting;
	}

	public @Nullable AbstractWidget inputField() {
		return this.input;
	}
}
