package dev.criticality.client.gui;

import dev.criticality.block.DeviceSettings;
import dev.criticality.network.ConfigureDevicePayload;
import dev.criticality.network.OpenDeviceScreenPayload;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.profile.DetonationProfile.ResolvedScale;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModRegistries;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSliderButton;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.CycleButton;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.Registry;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.util.Mth;

/** Control panel of a placed device: profile, size, fuse, a preview of the consequences and a guarded arming switch. */
public final class DeviceScreen extends Screen {
	private static final int WIDTH = 248;
	private static final int HEIGHT = 214;
	private static final int LABEL = 0xFF9AA39A;
	private static final int VALUE = 0xFFE8E4D4;

	private final BlockPos pos;
	private final boolean editable;
	private final boolean anyProfile;
	private final List<ResourceKey<DetonationProfile>> profiles;
	private final Registry<DetonationProfile> registry;
	private ResourceKey<DetonationProfile> profile;
	private float scale;
	private int fuseSeconds;
	private boolean safety = true;
	private Button armButton;
	private int left;
	private int top;

	private DeviceScreen(OpenDeviceScreenPayload payload, Registry<DetonationProfile> registry, boolean anyProfile) {
		super(Component.translatable("screen.criticality.device"));
		pos = payload.pos();
		editable = payload.editable();
		profile = payload.settings().profile();
		scale = payload.settings().scale();
		fuseSeconds = payload.settings().fuseTicks() / 20;
		this.registry = registry;
		this.anyProfile = anyProfile;
		profiles = registry.listElements().map(Holder.Reference::key)
				.sorted(Comparator.comparingDouble(k -> registry.getValueOrThrow(k).yieldKilotons())).toList();
	}

	public static void open(Minecraft minecraft, OpenDeviceScreenPayload payload) {
		if (minecraft.level != null) {
			boolean any = minecraft.level.getBlockState(payload.pos()).is(ModBlocks.EXPERIMENTAL);
			minecraft.setScreen(new DeviceScreen(payload, minecraft.level.registryAccess().lookupOrThrow(ModRegistries.DEVICE), any));
		}
	}

	@Override
	protected void init() {
		left = (width - WIDTH) / 2;
		top = (height - HEIGHT) / 2;
		int x = left + 12;
		int w = WIDTH - 24;
		int y = top + 26;
		if (anyProfile && profiles.contains(profile)) {
			CycleButton<ResourceKey<DetonationProfile>> choose = CycleButton.<ResourceKey<DetonationProfile>>builder(k -> registry.getValueOrThrow(k).name(), profile)
					.withValues(profiles).create(x, y, w, 20, Component.translatable("screen.criticality.device.profile"), (b, v) -> profile = v);
			choose.active = editable;
			addRenderableWidget(choose);
			y += 24;
		}
		addSlider(x, y, w, Mth.inverseLerp((float) Math.log(scale), (float) Math.log(DeviceSettings.MIN_SCALE), (float) Math.log(DeviceSettings.MAX_SCALE)), v -> {
			// Logarithmic, and snapping to whole percents, so that 100 % is easy to hit again.
			double exact = Math.exp(Mth.lerp(v, Math.log(DeviceSettings.MIN_SCALE), Math.log(DeviceSettings.MAX_SCALE)));
			scale = Math.abs(exact - 1.0) < 0.04 ? 1.0F : Math.round(exact * 100.0) / 100.0F;
			return Component.translatable("screen.criticality.device.scale", Math.round(scale * 100.0F));
		});
		y += 24;
		addSlider(x, y, w, Math.sqrt(fuseSeconds / 600.0), v -> {
			fuseSeconds = (int) Math.round(v * v * 600.0);
			return Component.translatable("screen.criticality.device.fuse", String.format(Locale.ROOT, "%d:%02d", fuseSeconds / 60, fuseSeconds % 60));
		});

		int bottom = top + HEIGHT - 28;
		addRenderableWidget(CycleButton.onOffBuilder(safety).create(x, bottom - 24, w / 2 - 2, 20, Component.translatable("screen.criticality.device.safety"), (b, on) -> {
			safety = on;
			armButton.active = !on;
		}));
		armButton = addRenderableWidget(Button.builder(Component.translatable("screen.criticality.device.arm").withStyle(ChatFormatting.RED), b -> {
			send(true);
			minecraft.setScreen(null);
		}).bounds(x + w / 2 + 2, bottom - 24, w / 2 - 2, 20).build());
		armButton.active = !safety;
		Button save = addRenderableWidget(Button.builder(Component.translatable("screen.criticality.device.save"), b -> {
			send(false);
			onClose();
		}).bounds(x, bottom, w / 2 - 2, 20).build());
		save.active = editable;
		addRenderableWidget(Button.builder(CommonComponents.GUI_CANCEL, b -> onClose()).bounds(x + w / 2 + 2, bottom, w / 2 - 2, 20).build());
	}

	private interface SliderTarget {
		Component accept(double value);
	}

	private void addSlider(int x, int y, int w, double value, SliderTarget target) {
		AbstractSliderButton slider = new AbstractSliderButton(x, y, w, 20, target.accept(value), Math.clamp(value, 0.0, 1.0)) {
			@Override
			protected void updateMessage() {
				setMessage(target.accept(this.value));
			}

			@Override
			protected void applyValue() {
				// updateMessage already stored the value.
			}
		};
		slider.active = editable;
		addRenderableWidget(slider);
	}

	private void send(boolean arm) {
		ClientPlayNetworking.send(new ConfigureDevicePayload(pos, new DeviceSettings(profile, scale, fuseSeconds * 20), arm));
	}

	@Override
	public void tick() {
		// The device was armed, broken or left behind by the player.
		if (minecraft.player == null || minecraft.level.getBlockEntity(pos) == null || !minecraft.player.isWithinBlockInteractionRange(pos, 3.0)) {
			onClose();
		}
	}

	@Override
	public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float partialTick) {
		super.renderBackground(g, mouseX, mouseY, partialTick);
		g.fill(left - 1, top - 1, left + WIDTH + 1, top + HEIGHT + 1, 0xFF0C0D0B);
		g.fill(left, top, left + WIDTH, top + HEIGHT, 0xF02A2E27);
		g.fill(left, top, left + WIDTH, top + 20, 0xFF3B4136);
		// Hazard stripe below the header.
		for (int x = 0; x < WIDTH; x++) {
			for (int y = 0; y < 3; y++) {
				g.fill(left + x, top + 20 + y, left + x + 1, top + 21 + y, (x + y) % 12 < 6 ? 0xFFD6A81C : 0xFF16160F);
			}
		}
	}

	@Override
	public void render(GuiGraphics g, int mouseX, int mouseY, float partialTick) {
		super.render(g, mouseX, mouseY, partialTick);
		DetonationProfile p = registry.getValue(profile);
		Component name = p == null ? Component.literal(profile.identifier().toString()) : p.name();
		g.drawString(font, name, left + 12, top + 6, VALUE);
		if (p == null) {
			return;
		}
		String yield = formatYield(p.yieldKilotons());
		g.drawString(font, yield, left + WIDTH - 12 - font.width(yield), top + 6, 0xFFD6A81C);
		ResolvedScale size = p.resolve(scale);
		int y = top + (anyProfile ? 102 : 80);
		y = row(g, y, "fireball", Math.round(size.fireballRadius()));
		y = row(g, y, "blast", Math.round(size.blastRadius()));
		y = row(g, y, "cloud", Math.round(size.cloudHeight()));
		row(g, y, "burst", Math.round(size.burstHeight()));
	}

	private int row(GuiGraphics g, int y, String key, int blocks) {
		g.drawString(font, Component.translatable("screen.criticality.device." + key), left + 12, y, LABEL);
		Component value = Component.translatable("options.criticality.unit.blocks", blocks);
		g.drawString(font, value, left + WIDTH - 12 - font.width(value), y, VALUE);
		return y + 12;
	}

	private static String formatYield(float kilotons) {
		if (kilotons >= 1000.0F) {
			return trim(kilotons / 1000.0F) + " Mt";
		}
		return kilotons >= 1.0F ? trim(kilotons) + " kt" : trim(kilotons * 1000.0F) + " t";
	}

	private static String trim(float value) {
		return value == Math.rint(value) ? Integer.toString((int) value) : String.format(Locale.ROOT, "%.1f", value);
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}
}
