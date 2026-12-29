package dev.umbralight.client.shader;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.jspecify.annotations.Nullable;

/**
 * Adds Umbralight's per-pixel lighting to existing world shaders by editing their source.
 *
 * <p>Every lit world shader, in vanilla and in Sodium, follows the same pattern: the vertex stage multiplies the light
 * map into the vertex colour and the fragment stage ends by applying fog. The patcher hooks exactly those two places, so
 * it keeps working on top of resource packs that change other parts of the shaders. A shader that does not match the
 * pattern is returned unchanged and simply keeps vanilla lighting.
 *
 * <p>This class has no Minecraft dependencies, which keeps it unit-testable against the real shader sources.
 */
public final class ShaderPatcher {
	public enum Stage {
		VERTEX,
		FRAGMENT
	}

	/** World shaders whose vertex and fragment stages are both patched. */
	private static final Set<String> WORLD_SHADERS = Set.of(
		"core/terrain",
		"core/block",
		"core/entity",
		"core/particle",
		"core/rendertype_translucent_moving_block",
		"core/rendertype_item_entity_translucent_cull",
		"core/rendertype_entity_decal",
		"core/rendertype_leash"
	);
	private static final Set<String> CHUNK_SHADERS = Set.of("core/terrain", "core/block", "core/rendertype_translucent_moving_block");
	private static final String LIGHT_MAP = "core/lightmap";

	private static final Pattern VERSION = Pattern.compile("(?m)^\\s*#version[^\\n]*\\n");
	private static final Pattern MAIN = Pattern.compile("void\\s+main\\s*\\(\\s*(?:void)?\\s*\\)\\s*\\{");
	private static final Pattern VANILLA_LIGHT = Pattern.compile(
		"minecraft_sample_lightmap\\(Sampler2, (?<light>UV2|light)\\)|texelFetch\\(Sampler2, UV2 / 16, 0\\)"
	);
	private static final Pattern VANILLA_POSITION = Pattern.compile("gl_Position\\s*=\\s*ProjMat \\* ModelViewMat \\* vec4\\((\\w+), 1\\.0\\);");
	private static final Pattern VANILLA_FOG = Pattern.compile("fragColor\\s*=\\s*apply_fog\\((\\w+),([^;]*?)\\bFogColor\\);");
	private static final Pattern CHUNK_FADE = Pattern.compile("(\\w+) = mix\\(FogColor \\* vec4\\(1, 1, 1, \\1\\.a\\), \\1, ChunkVisibility\\);");

	/**
	 * The mod Stratus draws wetness, puddles, snow and lightning on top of lit terrain. These have to stay on top, or
	 * puddles would not reflect the sky at night and snow would glow.
	 */
	private static final Pattern STRATUS_COLOR = Pattern.compile("vec4 color = texel \\* vertexColor;");
	private static final Pattern STRATUS_SURFACE = Pattern.compile("\\bst_shade_surface\\(");
	private static final Pattern STRATUS_VERTEX_COLOR = Pattern.compile("(?<!in vec4 )\\bvertexColor\\b");

	private static final Pattern SODIUM_LIGHT = Pattern.compile("texture\\(u_LightTex, _vert_tex_light_coord\\)");
	private static final Pattern SODIUM_POSITION = Pattern.compile("gl_Position\\s*=\\s*u_ProjectionMatrix \\* u_ModelViewMatrix \\* vec4\\((\\w+), 1\\.0\\);");
	private static final Pattern SODIUM_FOG = Pattern.compile("fragColor\\s*=\\s*_linearFog\\((\\w+), v_FragDistance, u_FogColor,([^;]*)\\);");

	private final String common;
	private final String tone;
	private final String vertex;
	private final String fragment;
	private final String lightMap;

	public ShaderPatcher(IncludeSource includes) {
		this.common = includes.load("umbra_common.glsl");
		this.tone = includes.load("umbra_tone.glsl");
		this.vertex = includes.load("umbra_vertex.glsl");
		this.fragment = includes.load("umbra_fragment.glsl");
		this.lightMap = includes.load("umbra_lightmap.glsl");
	}

	/** Loads the text of a file in {@code assets/umbralight/shaders/include}. */
	@FunctionalInterface
	public interface IncludeSource {
		String load(String name);
	}

	public static boolean isTarget(String path) {
		return WORLD_SHADERS.contains(path) || LIGHT_MAP.equals(path);
	}

	/**
	 * Patches a vanilla core shader.
	 *
	 * @param path shader id path, for example {@code core/terrain}
	 * @return the patched source, or null if this shader is not handled or does not have the expected structure
	 */
	public @Nullable String patchVanilla(String path, Stage stage, String source) {
		if (LIGHT_MAP.equals(path)) {
			return stage == Stage.FRAGMENT ? this.patchLightMap(source) : null;
		}
		if (!WORLD_SHADERS.contains(path)) {
			return null;
		}
		if (stage == Stage.VERTEX) {
			return this.patchVertex(source, VANILLA_LIGHT, "UV2", VANILLA_POSITION);
		}

		Matcher fog = VANILLA_FOG.matcher(source);
		if (!fog.find()) {
			return null;
		}
		String kind = CHUNK_SHADERS.contains(path) ? "1.0" : path.equals("core/particle") ? "-1.0" : "0.0";
		// The chunk fade-in blends towards the fog colour. It has to happen after lighting or new chunks would fade in black.
		Matcher fade = CHUNK_FADE.matcher(source);
		String fadeStatement = "";
		String body = source;
		if (fade.find()) {
			fadeStatement = "umbra_color = mix(FogColor * vec4(1, 1, 1, umbra_color.a), umbra_color, ChunkVisibility);\n    ";
			body = source.substring(0, fade.start()) + source.substring(fade.end());
			fog = VANILLA_FOG.matcher(body);
			if (!fog.find()) {
				return null;
			}
		}
		boolean litEarlier = STRATUS_SURFACE.matcher(body).find();
		if (litEarlier) {
			body = lightBeforeSurfaceEffects(body);
			if (body == null) {
				return null;
			}
			fog = VANILLA_FOG.matcher(body);
			if (!fog.find()) {
				return null;
			}
		}
		String lit = litEarlier ? fog.group(1) : "umbra_shade(" + fog.group(1) + ", " + kind + ")";
		String replacement = "vec4 umbra_color = " + lit + ";\n    " + fadeStatement
			+ "fragColor = apply_fog(umbra_color," + fog.group(2)
			+ "umbra_fog(FogColor, cylindricalVertexDistance, FogRenderDistanceStart, FogRenderDistanceEnd));";
		return this.insertLibrary(splice(body, fog, replacement), this.common + this.tone + this.fragment);
	}

	/** Lights the plain block colour, and makes the light that Stratus finds in the vertex colour include ours. */
	private static @Nullable String lightBeforeSurfaceEffects(String source) {
		if (!STRATUS_COLOR.matcher(source).find() || !source.contains("in vec4 vertexColor;")) {
			return null;
		}
		String marker = "UMBRA_COLOR_HERE";
		String body = STRATUS_COLOR.matcher(source).replaceFirst(marker);
		body = STRATUS_VERTEX_COLOR.matcher(body).replaceAll("umbra_litVertexColor");
		body = body.replace("in vec4 vertexColor;", "in vec4 vertexColor;\nvec4 umbra_litVertexColor = vec4(1.0);");
		return body.replace(marker, "vec4 color = umbra_shade(texel * vertexColor, 1.0);\n"
			+ "    umbra_litVertexColor = vec4(vertexColor.rgb * umbra_LightFactor, vertexColor.a);");
	}

	/** Patches Sodium's chunk shader. The source still contains Sodium's own import directives. */
	public @Nullable String patchSodium(Stage stage, String source) {
		if (stage == Stage.VERTEX) {
			return this.patchVertex(source, SODIUM_LIGHT, "_vert_tex_light_coord", SODIUM_POSITION);
		}
		Matcher fog = SODIUM_FOG.matcher(source);
		if (!fog.find()) {
			return null;
		}
		String replacement = "vec4 umbra_color = umbra_shade(" + fog.group(1) + ", 1.0);\n"
			+ "    fragColor = _linearFog(umbra_color, v_FragDistance, umbra_fog(u_FogColor, v_FragDistance.x, u_RenderFog.x, u_RenderFog.y),"
			+ fog.group(2) + ");";
		return this.insertLibrary(splice(source, fog, replacement), this.common + this.tone + this.fragment);
	}

	private @Nullable String patchVertex(String source, Pattern lightPattern, String lightInput, Pattern positionPattern) {
		Matcher main = MAIN.matcher(source);
		Matcher position = positionPattern.matcher(source);
		if (!main.find() || !position.find(main.end())) {
			return null;
		}
		Matcher light = lightPattern.matcher(source);
		if (!light.find(main.end())) {
			return null;
		}
		String body = source.substring(main.end());
		body = lightPattern.matcher(body).replaceAll(match -> {
			// Stratus stores more than light in UV2 and passes the light on in a variable.
			String input = lightPattern == VANILLA_LIGHT && match.group("light") != null ? match.group("light") : lightInput;
			return Matcher.quoteReplacement("umbra_take_light(" + match.group() + ", " + input + ")");
		});
		body = positionPattern.matcher(body).replaceFirst(match -> Matcher.quoteReplacement(match.group() + "\n    umbra_RelPos = " + match.group(1) + ";"));
		// Variants compiled without a light map never call umbra_take_light, which leaves the marker value in place.
		String patched = source.substring(0, main.end()) + "\n    umbra_Light = vec2(-1.0);" + body;
		return this.insertLibrary(patched, this.common + this.vertex);
	}

	private @Nullable String patchLightMap(String source) {
		Matcher main = MAIN.matcher(source);
		if (!main.find() || !source.contains("texCoord") || !source.contains("fragColor")) {
			return null;
		}
		int end = source.lastIndexOf('}');
		String patched = source.substring(0, end) + "    fragColor = umbra_light_map(fragColor, texCoord);\n" + source.substring(end);
		return this.insertLibrary(patched, this.common + this.tone + this.lightMap);
	}

	private @Nullable String insertLibrary(String source, String library) {
		Matcher version = VERSION.matcher(source);
		if (!version.find()) {
			return null;
		}
		return source.substring(0, version.end()) + "\n" + library + "\n" + source.substring(version.end());
	}

	private static String splice(String source, Matcher match, String replacement) {
		return source.substring(0, match.start()) + replacement + source.substring(match.end());
	}
}
