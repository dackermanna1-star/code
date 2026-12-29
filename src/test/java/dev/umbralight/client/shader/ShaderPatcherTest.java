package dev.umbralight.client.shader;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;

import dev.umbralight.client.shader.ShaderPatcher.Stage;

/** Runs the patcher on the shaders shipped with this version of the game. */
class ShaderPatcherTest {
	private final ShaderPatcher patcher = new ShaderPatcher(ShaderHooks::loadInclude);

	private static String vanilla(String path) throws IOException {
		try (InputStream stream = ShaderPatcherTest.class.getResourceAsStream("/assets/minecraft/shaders/" + path)) {
			assertNotNull(stream, path);
			return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
		}
	}

	private static int count(String text, String part) {
		return text.split(java.util.regex.Pattern.quote(part), -1).length - 1;
	}

	private static final List<String> WORLD_SHADERS = List.of(
		"core/terrain", "core/block", "core/entity", "core/particle", "core/rendertype_translucent_moving_block",
		"core/rendertype_item_entity_translucent_cull", "core/rendertype_entity_decal", "core/rendertype_leash"
	);

	@Test
	void patchesEveryWorldShader() throws IOException {
		for (String path : WORLD_SHADERS) {
			this.patchesBothStages(path);
		}
	}

	private void patchesBothStages(String path) throws IOException {
		assertTrue(ShaderPatcher.isTarget(path));
		String vertex = this.patcher.patchVanilla(path, Stage.VERTEX, vanilla(path + ".vsh"));
		assertNotNull(vertex, path);
		assertTrue(vertex.startsWith("#version"), "the version directive has to stay first");
		assertEquals(1, count(vertex, "umbra_RelPos = "));
		assertTrue(count(vertex, "umbra_take_light(minecraft_sample_lightmap") + count(vertex, "umbra_take_light(texelFetch") > 0);

		String fragment = this.patcher.patchVanilla(path, Stage.FRAGMENT, vanilla(path + ".fsh"));
		assertNotNull(fragment, path);
		assertEquals(1, count(fragment, "umbra_color = umbra_shade("));
		assertEquals(1, count(fragment, "fragColor = apply_fog(umbra_color,"));
	}

	@Test
	void lightsNewChunksBeforeFadingThemIn() throws IOException {
		String fragment = this.patcher.patchVanilla("core/terrain", Stage.FRAGMENT, vanilla("core/terrain.fsh"));
		assertNotNull(fragment);
		assertTrue(fragment.indexOf("umbra_shade(color") < fragment.indexOf("ChunkVisibility);"));
		assertEquals(1, count(fragment, "ChunkVisibility);"));
	}

	/** The lines of Stratus 1.0.0's terrain shader that the patcher looks at. */
	@Test
	void lightsBelowTheWeatherEffectsOfStratus() {
		String vertex = this.patcher.patchVanilla("core/terrain", Stage.VERTEX, """
			#version 330
			in ivec2 UV2;
			void main() {
			    ivec2 light = UV2 & 0xFF;
			    vec3 pos = Position + (ChunkPosition - CameraBlockPos) + CameraOffset;
			    pos += st_wind_offset(StratusNoise, pos);
			    gl_Position = ProjMat * ModelViewMat * vec4(pos, 1.0);
			    vertexColor = Color * minecraft_sample_lightmap(Sampler2, light);
			}
			""");
		assertNotNull(vertex);
		assertTrue(vertex.contains("umbra_take_light(minecraft_sample_lightmap(Sampler2, light), light)"), "UV2 holds more than light");
		assertTrue(vertex.contains("umbra_RelPos = pos;"));

		String fragment = this.patcher.patchVanilla("core/terrain", Stage.FRAGMENT, """
			#version 330
			in vec4 vertexColor;
			out vec4 fragColor;
			vec3 st_shade_surface(vec3 color, vec3 albedo) {
			    float light = st_luma(vertexColor.rgb);
			    return color + light;
			}
			void main() {
			    vec4 color = texel * vertexColor;
			    color.rgb = st_shade_surface(color.rgb, texel.rgb * stTint);
			    color = mix(FogColor * vec4(1, 1, 1, color.a), color, ChunkVisibility);
			    fragColor = apply_fog(color, sphericalVertexDistance, cylindricalVertexDistance, FogColor);
			}
			""");
		assertNotNull(fragment);
		int lit = fragment.indexOf("vec4 color = umbra_shade(texel * vertexColor, 1.0);");
		assertTrue(lit > 0);
		assertTrue(lit < fragment.indexOf("umbra_litVertexColor = vec4(vertexColor.rgb"));
		assertTrue(fragment.indexOf("umbra_litVertexColor = vec4(vertexColor.rgb") < fragment.indexOf("color.rgb = st_shade_surface("));
		assertTrue(fragment.contains("float light = st_luma(umbra_litVertexColor.rgb);"));
		assertFalse(fragment.contains("umbra_shade(color, 1.0)"), "lit twice");
		assertEquals(1, count(fragment, "fragColor = apply_fog(umbra_color,"));
	}

	@Test
	void replacesTheLightMap() throws IOException {
		String fragment = this.patcher.patchVanilla("core/lightmap", Stage.FRAGMENT, vanilla("core/lightmap.fsh"));
		assertNotNull(fragment);
		assertTrue(fragment.contains("fragColor = umbra_light_map(fragColor, texCoord);"));
	}

	@Test
	void leavesUnknownShadersAlone() {
		assertFalse(ShaderPatcher.isTarget("core/gui"));
		assertNull(this.patcher.patchVanilla("core/gui", Stage.FRAGMENT, "#version 330\nvoid main() {}\n"));
		// A resource pack with a completely different terrain shader
		assertNull(this.patcher.patchVanilla("core/terrain", Stage.FRAGMENT, "#version 330\nout vec4 c;\nvoid main() { c = vec4(1.0); }\n"));
		assertNull(this.patcher.patchVanilla("core/terrain", Stage.VERTEX, "#version 330\nvoid main() { gl_Position = vec4(0.0); }\n"));
	}
}
